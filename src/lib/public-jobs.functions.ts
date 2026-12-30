/**
 * Leitura pública de vagas para o portal /vagas e sitemap (SSR/SEO).
 * Usa a chave publicável (anon): a policy jobs_public_read só expõe vagas
 * ativas. Demo/seed nunca é servido aqui — portal vazio é estado honesto.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import type { PublicJob } from "./public-portal";
import { filterPublicJobs } from "./public-portal";
import type { Seniority, WorkModel } from "./types";

const COLUMNS =
  "id, source, title, company_name, company_website, area, description, responsibilities, requirements, desirable, keywords, location, work_model, seniority, min_years, salary_min, salary_max, salary_currency, salary_period, country, employment_type, expires_at, last_verified_at, geo_restrictions, availability_status, duplicate_sources, source_reliability, scam_risk_level, scam_signals, url, published_at";

type Row = Record<string, unknown>;
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown) => (typeof v === "number" ? v : undefined);
const list = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

function mapRow(row: Row): PublicJob {
  const companyName = str(row["company_name"], "Empresa não informada");
  return {
    id: str(row["id"]),
    companyId: `co-${companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    companyName,
    companyWebsite: str(row["company_website"]) || undefined,
    sourceUrl: str(row["url"]) || undefined,
    title: str(row["title"]),
    area: str(row["area"]),
    description: str(row["description"]),
    responsibilities: list(row["responsibilities"]),
    requirements: list(row["requirements"]),
    desirableRequirements: list(row["desirable"]),
    keywords: list(row["keywords"]),
    location: str(row["location"]),
    workModel: (["Presencial", "Híbrido", "Remoto"].includes(str(row["work_model"]))
      ? str(row["work_model"])
      : "Presencial") as WorkModel,
    seniority: (["Estágio", "Júnior", "Pleno", "Sênior", "Especialista", "Liderança"].includes(
      str(row["seniority"]),
    )
      ? str(row["seniority"])
      : "Pleno") as Seniority,
    minYears: num(row["min_years"]) ?? 0,
    salaryMin: num(row["salary_min"]),
    salaryMax: num(row["salary_max"]),
    salaryCurrency: str(row["salary_currency"], "BRL"),
    salaryPeriod: (["month", "year", "hour"].includes(str(row["salary_period"]))
      ? str(row["salary_period"])
      : "month") as "month" | "year" | "hour",
    country: str(row["country"], "BR"),
    employmentType: str(row["employment_type"]) || undefined,
    source: str(row["source"]) || undefined,
    sourceReliability: num(row["source_reliability"]),
    expiresAt: str(row["expires_at"]) || undefined,
    lastVerifiedAt: str(row["last_verified_at"]) || undefined,
    geoRestrictions: list(row["geo_restrictions"]),
    availabilityStatus:
      (str(row["availability_status"], "active") as PublicJob["availabilityStatus"]) ?? "active",
    scamRiskLevel: (["low", "medium", "high"].includes(str(row["scam_risk_level"]))
      ? str(row["scam_risk_level"])
      : "low") as PublicJob["scamRiskLevel"],
    isDemo: str(row["source"]) === "seed" || str(row["availability_status"]) === "demo",
    publishedAt: str(row["published_at"], new Date().toISOString().slice(0, 10)),
  };
}

async function fetchPublicJobs(
  limit: number,
): Promise<{ jobs: PublicJob[]; source: "live" | "unavailable" }> {
  const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??
    process.env["SUPABASE_ANON_KEY"] ??
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return { jobs: [], source: "unavailable" };
  try {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client
      .from("jobs")
      .select(COLUMNS)
      .eq("is_active", true)
      .neq("source", "seed")
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) return { jobs: [], source: "unavailable" };
    return {
      jobs: filterPublicJobs(((data ?? []) as unknown as Row[]).map(mapRow), {}),
      source: "live",
    };
  } catch {
    return { jobs: [], source: "unavailable" };
  }
}

export const listPublicJobs = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) =>
    z.object({ limit: z.number().int().min(1).max(500).default(200) }).parse(data ?? {}),
  )
  .handler(async ({ data }) => fetchPublicJobs(data.limit));

export const getPublicJob = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ id: z.string().min(1).max(120) }).parse(data))
  .handler(async ({ data }) => {
    const { jobs, source } = await fetchPublicJobs(500);
    return { job: jobs.find((j) => j.id === data.id) ?? null, source };
  });
