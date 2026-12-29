/**
 * Job Intelligence — Matchfy Etapa 8.
 * - Preserva moeda e periodicidade salarial originais (nunca trata USD/EUR como BRL).
 * - Gera assinatura canônica para deduplicação entre fontes.
 * - Detecta vagas expiradas.
 * - Centraliza confiabilidade e viabilidade das fontes de vagas.
 */
import type { Job } from "@/lib/types";
import { normalizeText } from "@/services/skill-intelligence";

export interface ProviderStatus {
  id: string;
  name: string;
  status: "active" | "requires_key" | "manual_only";
  reliability: number;
  note: string;
}

export const JOB_PROVIDER_REGISTRY: ProviderStatus[] = [
  { id: "adzuna", name: "Adzuna Brasil", status: "active", reliability: 0.9, note: "API oficial de vagas no Brasil." },
  { id: "jsearch", name: "JSearch (Google for Jobs)", status: "active", reliability: 0.88, note: "Agrega resultados públicos do Google for Jobs (inclui LinkedIn e Gupy)." },
  { id: "jooble", name: "Jooble Brasil", status: "requires_key", reliability: 0.82, note: "API oficial; ativa quando JOOBLE_API_KEY está configurada." },
  { id: "remoteok", name: "RemoteOK", status: "active", reliability: 0.85, note: "Feed público oficial de vagas remotas globais (salários geralmente em USD/ano)." },
  { id: "remotive", name: "Remotive", status: "active", reliability: 0.85, note: "API pública oficial de vagas remotas." },
  { id: "arbeitnow", name: "Arbeitnow", status: "active", reliability: 0.8, note: "API pública oficial de vagas na Europa e remotas (EUR)." },
  { id: "theirstack", name: "TheirStack", status: "requires_key", reliability: 0.86, note: "API oficial; ativa quando THEIRSTACK_API_KEY está configurada." },
  { id: "gupy", name: "Gupy", status: "manual_only", reliability: 0.9, note: "Sem API pública aberta para agregadores; disponível via JSearch e importação manual por link/texto." },
  { id: "linkedin", name: "LinkedIn", status: "manual_only", reliability: 0.9, note: "API restrita a parceiros; disponível via JSearch e importação manual por link/texto." },
  { id: "indeed", name: "Indeed", status: "manual_only", reliability: 0.88, note: "API restrita; disponível via agregadores autorizados e importação manual." },
  { id: "infojobs", name: "InfoJobs / Catho / Vagas.com / Glassdoor", status: "manual_only", reliability: 0.85, note: "Sem feed público aberto; utilize importação manual por link ou texto colado." },
  { id: "greenhouse_lever_workable", name: "Greenhouse / Lever / Workable", status: "manual_only", reliability: 0.92, note: "Feeds públicos por empresa suportados via importação direta do link oficial da vaga." },
];

export function getSourceReliability(source?: string): number {
  if (!source) return 0.75;
  const hit = JOB_PROVIDER_REGISTRY.find((p) => p.id === source.toLowerCase());
  return hit?.reliability ?? 0.75;
}

export function formatJobSalary(job: {
  salaryMin?: number | undefined;
  salaryMax?: number | undefined;
  salaryCurrency?: string | undefined;
  salaryPeriod?: "month" | "year" | "hour" | undefined;
}): string {
  if (!job.salaryMin && !job.salaryMax) return "A combinar";
  const currency = (job.salaryCurrency || "BRL").toUpperCase();
  const locale = currency === "BRL" ? "pt-BR" : "en-US";
  const fmt = (value: number) => {
    try {
      return value.toLocaleString(locale, {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      });
    } catch {
      return `${currency} ${value.toLocaleString("pt-BR")}`;
    }
  };
  const periodLabel =
    job.salaryPeriod === "year" ? "/ano" : job.salaryPeriod === "hour" ? "/hora" : "/mês";
  if (job.salaryMin && job.salaryMax && job.salaryMin !== job.salaryMax) {
    return `${fmt(job.salaryMin)} – ${fmt(job.salaryMax)}${periodLabel}`;
  }
  const single = job.salaryMin ?? job.salaryMax ?? 0;
  return `${fmt(single)}${periodLabel}`;
}

export function normalizeJobUrl(rawUrl?: string): string {
  if (!rawUrl) return "";
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const path = u.pathname.replace(/\/+$/, "").toLowerCase();
    return `${host}${path}`;
  } catch {
    return normalizeText(rawUrl);
  }
}

/**
 * Assinatura canônica para deduplicação entre múltiplas fontes
 * combinando empresa normalizada + cargo normalizado + modalidade/local.
 */
export function buildCanonicalFingerprint(input: {
  companyName: string;
  title: string;
  location?: string | undefined;
  workModel?: string | undefined;
}): string {
  const company = normalizeText(input.companyName)
    .replace(/\b(ltda|s\.?a\.?|inc|llc|corp|eireli|me|epp)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const title = normalizeText(input.title)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const loc =
    input.workModel === "Remoto"
      ? "remoto"
      : normalizeText(input.location || "").split(/[,-]/)[0]?.trim() || "geral";
  return `${company}::${title}::${loc}`;
}

export function isJobExpired(job: {
  expiresAt?: string | undefined;
  publishedAt?: string | undefined;
  availabilityStatus?: string | undefined;
}, now = new Date()): boolean {
  if (job.availabilityStatus === "expired") return true;
  if (job.expiresAt) {
    const exp = Date.parse(job.expiresAt);
    if (!Number.isNaN(exp) && exp < now.getTime()) return true;
  }
  if (job.publishedAt) {
    const pub = Date.parse(job.publishedAt);
    if (!Number.isNaN(pub)) {
      const ageDays = (now.getTime() - pub) / (1000 * 60 * 60 * 24);
      if (ageDays > 60) return true;
    }
  }
  return false;
}

/**
 * Deduplica uma lista de vagas mantendo a fonte mais confiável como principal
 * e preservando as demais fontes em `duplicateSources`.
 */
export function deduplicateJobBatch<
  T extends {
    source: string;
    externalId: string;
    companyName: string;
    title: string;
    location: string;
    url: string;
    remote?: boolean | null | undefined;
  },
>(items: T[]): Array<T & { canonicalFingerprint: string; duplicateSources: { source: string; url: string }[] }> {
  const byFingerprint = new Map<
    string,
    T & { canonicalFingerprint: string; duplicateSources: { source: string; url: string }[] }
  >();
  const seenUrls = new Map<string, string>();

  for (const item of items) {
    const fp = buildCanonicalFingerprint({
      companyName: item.companyName,
      title: item.title,
      location: item.location,
      workModel: item.remote === true ? "Remoto" : undefined,
    });
    const normUrl = normalizeJobUrl(item.url);
    const existingKey = (normUrl && seenUrls.get(normUrl)) || (byFingerprint.has(fp) ? fp : null);

    if (existingKey) {
      const existing = byFingerprint.get(existingKey);
      if (existing) {
        const alreadyListed = existing.duplicateSources.some(
          (d) => d.source === item.source && d.url === item.url,
        );
        if (!alreadyListed && (item.source !== existing.source || item.url !== existing.url)) {
          existing.duplicateSources.push({ source: item.source, url: item.url });
        }
        // Se a nova fonte for mais confiável, promove-a preservando o histórico
        if (getSourceReliability(item.source) > getSourceReliability(existing.source)) {
          const prevSources = [
            { source: existing.source, url: existing.url },
            ...existing.duplicateSources.filter((d) => d.url !== item.url),
          ];
          byFingerprint.set(existingKey, {
            ...item,
            canonicalFingerprint: fp,
            duplicateSources: prevSources,
          });
        }
      }
      continue;
    }

    byFingerprint.set(fp, {
      ...item,
      canonicalFingerprint: fp,
      duplicateSources: [],
    });
    if (normUrl) seenUrls.set(normUrl, fp);
  }

  return Array.from(byFingerprint.values());
}

export function findSimilarJobs(target: Job, catalog: Job[], limit = 4): Job[] {
  const targetTokens = new Set(
    normalizeText(`${target.title} ${target.area} ${target.keywords.join(" ")}`)
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
  return catalog
    .filter((j) => j.id !== target.id)
    .map((j) => {
      let score = 0;
      if (j.area === target.area) score += 3;
      if (j.seniority === target.seniority) score += 2;
      if (j.workModel === target.workModel) score += 1;
      const tokens = normalizeText(`${j.title} ${j.keywords.join(" ")}`).split(/\s+/);
      for (const t of tokens) {
        if (targetTokens.has(t)) score += 1;
      }
      return { job: j, score };
    })
    .filter((x) => x.score > 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.job);
}