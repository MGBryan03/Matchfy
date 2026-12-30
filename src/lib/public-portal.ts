/**
 * Portal público de vagas (/vagas) — helpers puros e determinísticos.
 * Só vagas reais, ativas e publicáveis entram: demo/seed, expiradas,
 * pausadas e de alto risco de golpe ficam fora do portal e do sitemap.
 */
import type { Job } from "./types";

export interface PublicJob extends Job {
  companyName: string;
  companyWebsite?: string | undefined;
  sourceUrl?: string | undefined;
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "") || "vaga"
  );
}

/** Slug público estável: titulo-empresa--<id>. O id é a fonte da verdade. */
export function publicJobSlug(job: Pick<PublicJob, "id" | "title" | "companyName">): string {
  return `${slugify(job.title)}-${slugify(job.companyName)}--${job.id}`;
}

export function jobIdFromSlug(slug: string): string {
  const idx = slug.lastIndexOf("--");
  return idx >= 0 ? slug.slice(idx + 2) : slug;
}

export function isPubliclyListable(job: PublicJob, now: Date = new Date()): boolean {
  if (job.isDemo || job.availabilityStatus === "demo") return false;
  if (job.availabilityStatus === "expired" || job.availabilityStatus === "paused") return false;
  if (job.scamRiskLevel === "high") return false;
  if (job.expiresAt && new Date(job.expiresAt).getTime() <= now.getTime()) return false;
  return Boolean(job.id && job.title.trim() && job.companyName.trim());
}

export interface PublicJobFilters {
  query?: string | undefined;
  workModel?: string | undefined;
  seniority?: string | undefined;
  area?: string | undefined;
  location?: string | undefined;
  sort?: "recent" | "salary" | undefined;
}

function norm(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function filterPublicJobs(
  jobs: PublicJob[],
  filters: PublicJobFilters,
  now = new Date(),
): PublicJob[] {
  const q = norm((filters.query ?? "").trim());
  const out = jobs.filter((job) => {
    if (!isPubliclyListable(job, now)) return false;
    if (filters.workModel && filters.workModel !== "all" && job.workModel !== filters.workModel)
      return false;
    if (filters.seniority && filters.seniority !== "all" && job.seniority !== filters.seniority)
      return false;
    if (filters.area && filters.area !== "all" && job.area !== filters.area) return false;
    if (filters.location && !norm(job.location).includes(norm(filters.location))) return false;
    if (q) {
      const hay = norm(
        [job.title, job.companyName, job.area, job.location, ...job.keywords].join(" "),
      );
      if (!q.split(/\s+/).every((term) => hay.includes(term))) return false;
    }
    return true;
  });
  out.sort((a, b) => {
    if (filters.sort === "salary") {
      const diff = (b.salaryMax ?? b.salaryMin ?? -1) - (a.salaryMax ?? a.salaryMin ?? -1);
      if (diff !== 0) return diff;
    }
    return b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id);
  });
  return out;
}

export function truncateDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export function publicJobMeta(job: PublicJob, origin: string) {
  const url = `${origin.replace(/\/$/, "")}/vagas/${publicJobSlug(job)}`;
  const title = `${job.title} na ${job.companyName} — Vaga ${job.workModel} | Matchfy`;
  const description = truncateDescription(
    job.description ||
      `${job.title} · ${job.location} · ${job.seniority}. Veja requisitos e calcule seu Match no Matchfy.`,
  );
  return { title, description, url };
}

/**
 * JSON-LD JobPosting somente com campos reais da vaga.
 * Salário só entra se informado na fonte; validThrough só se houver expiração.
 */
export function jobPostingJsonLd(job: PublicJob, origin: string): Record<string, unknown> {
  const { url } = publicJobMeta(job, origin);
  const remote = job.workModel === "Remoto";
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description || job.title,
    datePosted: job.publishedAt,
    hiringOrganization: {
      "@type": "Organization",
      name: job.companyName,
      ...(job.companyWebsite ? { sameAs: job.companyWebsite } : {}),
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location,
        addressCountry: job.country ?? "BR",
      },
    },
    url,
    identifier: { "@type": "PropertyValue", name: "Matchfy", value: job.id },
  };
  if (job.employmentType) ld["employmentType"] = job.employmentType;
  if (remote) ld["jobLocationType"] = "TELECOMMUTE";
  if (job.expiresAt) ld["validThrough"] = job.expiresAt;
  if (job.salaryMin != null || job.salaryMax != null) {
    const unit =
      job.salaryPeriod === "hour" ? "HOUR" : job.salaryPeriod === "year" ? "YEAR" : "MONTH";
    ld["baseSalary"] = {
      "@type": "MonetaryAmount",
      currency: job.salaryCurrency ?? "BRL",
      value: {
        "@type": "QuantitativeValue",
        ...(job.salaryMin != null ? { minValue: job.salaryMin } : {}),
        ...(job.salaryMax != null ? { maxValue: job.salaryMax } : {}),
        unitText: unit,
      },
    };
  }
  return ld;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const PUBLIC_STATIC_PATHS = [
  "/",
  "/vagas",
  "/planos",
  "/privacidade",
  "/termos",
  "/login",
  "/signup",
] as const;

export function buildSitemapXml(origin: string, jobs: PublicJob[], now = new Date()): string {
  const base = origin.replace(/\/$/, "");
  const urls: { loc: string; lastmod?: string; priority: string }[] = PUBLIC_STATIC_PATHS.map(
    (p) => ({
      loc: `${base}${p}`,
      priority: p === "/" || p === "/vagas" ? "1.0" : "0.6",
    }),
  );
  for (const job of filterPublicJobs(jobs, {}, now).slice(0, 5000)) {
    urls.push({
      loc: `${base}/vagas/${publicJobSlug(job)}`,
      lastmod: job.publishedAt.slice(0, 10),
      priority: "0.8",
    });
  }
  const body = urls
    .map(
      (u) =>
        `  <url><loc>${xmlEscape(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<priority>${u.priority}</priority></url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/** Rotas privadas nunca são indexadas nem entram em sitemap/cache público. */
export const PRIVATE_PATH_PREFIXES = [
  "/dashboard",
  "/jobs",
  "/matches",
  "/resume",
  "/resumes",
  "/candidaturas",
  "/applications",
  "/profile",
  "/settings",
  "/admin",
  "/copilot",
  "/onboarding",
  "/api/",
  "/empresas",
  "/notificacoes",
  "/job-hunter",
  "/job-alerts",
  "/interview-simulator",
  "/smart-application",
  "/company-intelligence",
  "/salary-intelligence",
  "/career-score",
  "/roadmap",
  "/ats-score",
  "/curriculo-inteligente",
  "/import-curriculo",
  "/support",
  "/em-breve",
] as const;

export function buildRobotsTxt(origin: string): string {
  const base = origin.replace(/\/$/, "");
  return [
    "User-agent: *",
    "Allow: /",
    "Allow: /vagas",
    ...PRIVATE_PATH_PREFIXES.map((p) => `Disallow: ${p}`),
    "",
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");
}
