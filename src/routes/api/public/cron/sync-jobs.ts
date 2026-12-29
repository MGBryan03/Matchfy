/**
 * Sincronização de vagas — chamada pelo agendador (a cada 2h).
 * Busca vagas nas fontes configuradas (Adzuna BR, JSearch/Google for Jobs,
 * Jooble, RemoteOK, Remotive, Arbeitnow e TheirStack), classifica com o parser local
 * e grava no banco. Proteções: trava única (lease), limite por execução,
 * estado pausado respeitado e re-run idempotente (upsert por id).
 */
import { createFileRoute } from "@tanstack/react-router";
import { JOB_SOURCES, type FetchedJob } from "../../../../services/job-sources";
import { parseJobPosting } from "../../../../services/job-parser";
import {
  deduplicateJobBatch,
  getSourceReliability,
} from "../../../../services/job-intelligence";
import { assessJobScamRisk } from "../../../../services/scam-detector";
import type { Json } from "../../../../integrations/supabase/types";

const MAX_JOBS_PER_RUN = 250;
const PER_SOURCE_LIMIT = 50;
const LEASE_MINUTES = 10;
const STATE_ID = 1;

function slugId(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function inferCurrency(job: FetchedJob): { currency: string; period: "month" | "year" | "hour" } {
  if (job.salaryCurrency) {
    return { currency: job.salaryCurrency, period: job.salaryPeriod ?? "month" };
  }
  if (job.source === "remoteok" || job.source === "remotive") {
    return { currency: "USD", period: "year" };
  }
  if (job.source === "arbeitnow") {
    return { currency: "EUR", period: "year" };
  }
  return { currency: "BRL", period: "month" };
}

function toRow(
  job: FetchedJob & {
    canonicalFingerprint: string;
    duplicateSources: { source: string; url: string }[];
  },
) {
  const parsed = parseJobPosting({
    text: `${job.title}\n${job.companyName}\n${job.location}\n${job.description}`.slice(0, 12000),
    url: job.url,
    titleOverride: job.title,
    companyOverride: job.companyName,
  });
  const id = `${job.source}-${slugId(job.externalId)}`;
  const published = job.publishedAt ? job.publishedAt.slice(0, 10) : null;
  const { currency, period } = inferCurrency(job);
  const reliability = getSourceReliability(job.source);
  const scam = assessJobScamRisk({
    title: parsed.job.title,
    companyName: job.companyName,
    description: parsed.job.description || job.description,
    url: job.url,
    companyWebsite: job.companyWebsite,
    salaryMin: job.salaryMin ?? parsed.job.salaryMin,
    salaryMax: job.salaryMax ?? parsed.job.salaryMax,
    salaryCurrency: currency,
    sourceReliability: reliability,
  });
  const nowIso = new Date().toISOString();
  return {
    id,
    source: job.source,
    external_id: String(job.externalId).slice(0, 200),
    title: parsed.job.title.slice(0, 180),
    company_name: job.companyName.slice(0, 120),
    company_website: (job.companyWebsite ?? "").slice(0, 200),
    area: parsed.job.area,
    description: (parsed.job.description || job.description).slice(0, 3000),
    responsibilities: parsed.job.responsibilities as unknown as NonNullable<Json>,
    requirements: parsed.job.requirements as unknown as NonNullable<Json>,
    desirable: parsed.job.desirableRequirements as unknown as NonNullable<Json>,
    keywords: parsed.job.keywords as unknown as NonNullable<Json>,
    location: (job.remote === true ? "Remoto" : parsed.job.location).slice(0, 120),
    work_model: job.remote === true ? "Remoto" : parsed.job.workModel,
    seniority: parsed.job.seniority,
    min_years: parsed.job.minYears,
    salary_min: job.salaryMin ?? parsed.job.salaryMin ?? null,
    salary_max: job.salaryMax ?? parsed.job.salaryMax ?? null,
    salary_currency: currency,
    salary_period: period,
    country: job.country ?? (job.source === "adzuna" || job.source === "jooble" ? "BR" : "GLOBAL"),
    employment_type: job.employmentType ?? null,
    canonical_fingerprint: job.canonicalFingerprint,
    duplicate_sources: job.duplicateSources as unknown as NonNullable<Json>,
    source_reliability: reliability,
    scam_risk_level: scam.riskLevel,
    scam_signals: scam.signals as unknown as NonNullable<Json>,
    availability_status: "active",
    last_verified_at: nowIso,
    url: job.url.slice(0, 500),
    published_at:
      published && !Number.isNaN(Date.parse(published))
        ? published
        : nowIso.slice(0, 10),
    is_active: true,
    synced_at: nowIso,
  };
}

export const Route = createFileRoute("/api/public/cron/sync-jobs")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expectedSecret = process.env["CRON_SYNC_SECRET"];
        if (!expectedSecret) {
          return Response.json({ error: "cron_secret_not_configured" }, { status: 503 });
        }
        const provided =
          request.headers.get("x-cron-secret") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        // Comparação em tempo constante contra timing attacks
        let diff = provided.length ^ expectedSecret.length;
        const len = Math.min(provided.length, expectedSecret.length);
        for (let i = 0; i < len; i++) {
          diff |= provided.charCodeAt(i) ^ expectedSecret.charCodeAt(i);
        }
        if (!provided || diff !== 0) {
          return Response.json({ error: "unauthorized" }, { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Aquisição atômica da trava no PostgreSQL (sem corrida e preservando estado paused)
        const { data: leaseStatus, error: leaseError } = await supabaseAdmin.rpc(
          "acquire_job_sync_lease",
          { _owner: "cron", _lease_minutes: LEASE_MINUTES },
        );
        if (leaseError) {
          return Response.json({ ok: false, error: "lease_error" }, { status: 500 });
        }
        if (leaseStatus === "paused") {
          return Response.json({ skipped: "paused" });
        }
        if (leaseStatus !== "acquired") {
          return Response.json({ skipped: "locked" });
        }

        const finish = async (result: Record<string, unknown>) => {
          await supabaseAdmin
            .from("job_sync_state")
            .update({
              lease_owner: null,
              lease_expires_at: null,
              last_run_at: new Date().toISOString(),
              last_result: result as unknown as Json,
            })
            .eq("id", STATE_ID);
        };

        try {
          const settled = await Promise.allSettled(
            JOB_SOURCES.map((source) => source.fetch(PER_SOURCE_LIMIT)),
          );
          const fetched: FetchedJob[] = [];
          const report: Record<string, number | string> = {};
          settled.forEach((result, i) => {
            const name = JOB_SOURCES[i]!.name;
            if (result.status === "fulfilled") {
              report[name] = result.value.length;
              fetched.push(...result.value);
            } else {
              report[name] = `erro: ${String(result.reason).slice(0, 200)}`;
            }
          });

          const deduplicated = deduplicateJobBatch(fetched);
          const deduplicatedCount = Math.max(0, fetched.length - deduplicated.length);
          const rows = deduplicated.slice(0, MAX_JOBS_PER_RUN).map((job) => toRow(job));

          let upserted = 0;
          for (let i = 0; i < rows.length; i += 50) {
            const { error } = await supabaseAdmin
              .from("jobs")
              .upsert(rows.slice(i, i + 50), { onConflict: "id" });
            if (error) throw new Error(error.message);
            upserted += Math.min(50, rows.length - i);
          }

          // Desativa vagas de fontes externas paradas há mais de 21 dias
          const cutoff = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString();
          const { count: expiredCount } = await supabaseAdmin
            .from("jobs")
            .update({ is_active: false, availability_status: "expired" }, { count: "exact" })
            .neq("source", "seed")
            .eq("is_active", true)
            .lt("synced_at", cutoff);

          const summary = {
            ok: true,
            fetched: fetched.length,
            deduplicated: deduplicatedCount,
            upserted,
            expired: expiredCount ?? 0,
            fontes: report,
          };
          await supabaseAdmin.from("job_sync_history").insert({
            finished_at: new Date().toISOString(),
            status: "completed",
            fetched_count: fetched.length,
            deduplicated_count: deduplicatedCount,
            upserted_count: upserted,
            expired_count: expiredCount ?? 0,
            source_report: report as unknown as Json,
          });
          await finish(summary);
          return Response.json(summary);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          await supabaseAdmin.from("job_sync_history").insert({
            finished_at: new Date().toISOString(),
            status: "failed",
            error_message: message.slice(0, 300),
          });
          await finish({ ok: false, error: message.slice(0, 300) });
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
