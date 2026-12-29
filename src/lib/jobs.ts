/**
 * Vagas do banco de dados (sincronizadas de fontes públicas a cada 2h).
 * Se o banco estiver vazio ou indisponível, cai no catálogo local embutido.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { jobs as seedJobs, companies as seedCompanies } from "./mock-data";
import type { Company, Job, Seniority, WorkModel } from "./types";

const SENIORITIES: Seniority[] = [
  "Estágio",
  "Júnior",
  "Pleno",
  "Sênior",
  "Especialista",
  "Liderança",
];
const WORK_MODELS: WorkModel[] = ["Presencial", "Híbrido", "Remoto"];

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "empresa"
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : (parts[0]?.[1] ?? "");
  return `${first}${second}`.toUpperCase();
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

interface JobRow {
  id: string;
  source: string;
  title: string;
  company_name: string;
  company_website: string | null;
  area: string;
  description: string;
  responsibilities: unknown;
  requirements: unknown;
  desirable: unknown;
  keywords: unknown;
  location: string;
  work_model: string;
  seniority: string;
  min_years: number | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  country?: string | null;
  employment_type?: string | null;
  expires_at?: string | null;
  last_verified_at?: string | null;
  geo_restrictions?: string[] | null;
  availability_status?: string | null;
  duplicate_sources?: unknown;
  source_reliability?: number | null;
  scam_risk_level?: string | null;
  scam_signals?: unknown;
  url: string | null;
  published_at: string | null;
}

export interface JobsData {
  jobs: Job[];
  getCompany: (companyId: string) => Company;
  getJob: (jobId: string) => Job | undefined;
  /** URL original da vaga (para vagas importadas das fontes públicas). */
  getJobUrl: (jobId: string) => string | undefined;
  isLoading: boolean;
  /** true quando os dados vieram do banco (sincronização ao vivo). */
  isLive: boolean;
}

const fallbackCompany: Company = {
  id: "unknown",
  name: "Empresa não informada",
  logo: "??",
  description: "",
  website: "",
};

function buildData(rows: JobRow[]): JobsData {
  const companies = new Map<string, Company>();
  const urls = new Map<string, string>();
  const jobs: Job[] = rows.map((row) => {
    const companyId = `co-${slug(row.company_name)}`;
    if (!companies.has(companyId)) {
      companies.set(companyId, {
        id: companyId,
        name: row.company_name,
        logo: initials(row.company_name),
        description: "",
        website: row.company_website ?? "",
      });
    }
    if (row.url) urls.set(row.id, row.url);
    return {
      id: row.id,
      companyId,
      title: row.title,
      area: row.area,
      description: row.description,
      responsibilities: asStringList(row.responsibilities),
      requirements: asStringList(row.requirements),
      desirableRequirements: asStringList(row.desirable),
      keywords: asStringList(row.keywords),
      location: row.location,
      workModel: (WORK_MODELS.find((m) => m === row.work_model) ?? "Presencial") as WorkModel,
      seniority: (SENIORITIES.find((s) => s === row.seniority) ?? "Pleno") as Seniority,
      minYears: row.min_years ?? 0,
      salaryMin: row.salary_min ?? undefined,
      salaryMax: row.salary_max ?? undefined,
      salaryCurrency: row.salary_currency ?? "BRL",
      salaryPeriod: (row.salary_period as "month" | "year" | "hour" | undefined) ?? "month",
      country: row.country ?? "BR",
      employmentType: row.employment_type ?? undefined,
      source: row.source,
      sourceReliability: row.source_reliability ?? undefined,
      expiresAt: row.expires_at ?? undefined,
      lastVerifiedAt: row.last_verified_at ?? undefined,
      geoRestrictions: Array.isArray(row.geo_restrictions) ? row.geo_restrictions : undefined,
      availabilityStatus: (row.availability_status as "active" | "expired" | "paused" | "demo" | undefined) ?? "active",
      duplicateSources: Array.isArray(row.duplicate_sources)
        ? (row.duplicate_sources as { source: string; url: string }[])
        : undefined,
      scamRiskLevel: (row.scam_risk_level as "low" | "medium" | "high" | undefined) ?? "low",
      scamSignals: Array.isArray(row.scam_signals)
        ? (row.scam_signals as Job["scamSignals"])
        : undefined,
      isDemo: row.source === "seed" || row.availability_status === "demo",
      publishedAt: row.published_at ?? new Date().toISOString().slice(0, 10),
    };
  });
  return {
    jobs,
    getCompany: (id) => companies.get(id) ?? fallbackCompany,
    getJob: (id) => jobs.find((j) => j.id === id),
    getJobUrl: (id) => urls.get(id),
    isLoading: false,
    isLive: true,
  };
}

const seedData: JobsData = {
  jobs: seedJobs.map((j) => ({ ...j, isDemo: true, availabilityStatus: "demo", salaryCurrency: "BRL", salaryPeriod: "month" })),
  getCompany: (id) => seedCompanies.find((c) => c.id === id) ?? fallbackCompany,
  getJob: (id) => {
    const found = seedJobs.find((j) => j.id === id);
    return found ? { ...found, isDemo: true, availabilityStatus: "demo", salaryCurrency: "BRL", salaryPeriod: "month" } : undefined;
  },
  getJobUrl: () => undefined,
  isLoading: false,
  isLive: false,
};

const JOB_SELECT_COLUMNS =
  "id, source, title, company_name, company_website, area, description, responsibilities, requirements, desirable, keywords, location, work_model, seniority, min_years, salary_min, salary_max, salary_currency, salary_period, country, employment_type, expires_at, last_verified_at, geo_restrictions, availability_status, duplicate_sources, source_reliability, scam_risk_level, scam_signals, url, published_at";

export function useJobsData(): JobsData {
  const query = useQuery({
    queryKey: ["jobs", "active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select(JOB_SELECT_COLUMNS)
        .eq("is_active", true)
        .order("published_at", { ascending: false })
        .limit(800);
      if (error) throw error;
      return (data ?? []) as unknown as JobRow[];
    },
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });

  if (query.isLoading) return { ...seedData, isLoading: true };
  if (!query.data || query.data.length === 0) return seedData;
  return buildData(query.data);
}

export interface ServerJobSearchParams {
  query?: string;
  workModel?: string;
  seniority?: string;
  area?: string;
  country?: string;
  page: number;
  pageSize?: number;
}

/**
 * Busca paginada no servidor (PostgreSQL Full Text Search + filtros combinados).
 */
export function useJobsServerSearch(params: ServerJobSearchParams) {
  const pageSize = params.pageSize ?? 20;
  return useQuery({
    queryKey: ["jobs", "search", params],
    queryFn: async () => {
      const from = (params.page - 1) * pageSize;
      const to = from + pageSize - 1;
      let req = supabase
        .from("jobs")
        .select(JOB_SELECT_COLUMNS, { count: "exact" })
        .eq("is_active", true);

      if (params.workModel && params.workModel !== "all") {
        req = req.eq("work_model", params.workModel);
      }
      if (params.seniority && params.seniority !== "all") {
        req = req.eq("seniority", params.seniority);
      }
      if (params.area && params.area !== "all") {
        req = req.eq("area", params.area);
      }
      if (params.country && params.country !== "all") {
        req = req.eq("country", params.country);
      }
      if (params.query && params.query.trim().length > 1) {
        const q = params.query.trim();
        req = req.textSearch("search_vector", q, { type: "websearch", config: "portuguese" });
      }

      const { data, error, count } = await req
        .order("published_at", { ascending: false })
        .range(from, to);
      if (error) throw error;
      const built = buildData((data ?? []) as unknown as JobRow[]);
      return {
        ...built,
        totalCount: count ?? built.jobs.length,
        page: params.page,
        pageSize,
      };
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}
