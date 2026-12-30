/**
 * Vagas do banco de dados (sincronizadas de fontes públicas).
 * Demo/seed NUNCA aparece em produção nem como fallback silencioso de
 * loading/erro/vazio: só em desenvolvimento com opt-in explícito
 * (VITE_MATCHFY_DEMO_JOBS=true), sempre marcado isDemo/isLive=false.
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
  /** true apenas no catálogo demo opt-in de desenvolvimento. */
  isDemo: boolean;
  isError: boolean;
  error: Error | null;
  isEmpty: boolean;
  refetch: () => void;
}

/** Demo só com opt-in explícito fora de produção. */
export function demoJobsEnabled(
  env: { DEV?: boolean; PROD?: boolean; VITE_MATCHFY_DEMO_JOBS?: string } = import.meta.env,
): boolean {
  return env.DEV === true && env.PROD !== true && env.VITE_MATCHFY_DEMO_JOBS === "true";
}

export function isDemoJobRow(row: Pick<JobRow, "source" | "availability_status">): boolean {
  return row.source === "seed" || row.availability_status === "demo";
}

const fallbackCompany: Company = {
  id: "unknown",
  name: "Empresa não informada",
  logo: "??",
  description: "",
  website: "",
};

function emptyData(over: Partial<JobsData> = {}): JobsData {
  return {
    jobs: [],
    getCompany: () => fallbackCompany,
    getJob: () => undefined,
    getJobUrl: () => undefined,
    isLoading: false,
    isLive: false,
    isDemo: false,
    isError: false,
    error: null,
    isEmpty: true,
    refetch: () => {},
    ...over,
  };
}

function buildData(rows: JobRow[], over: Partial<JobsData> = {}): JobsData {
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
      availabilityStatus:
        (row.availability_status as "active" | "expired" | "paused" | "demo" | undefined) ??
        "active",
      duplicateSources: Array.isArray(row.duplicate_sources)
        ? (row.duplicate_sources as { source: string; url: string }[])
        : undefined,
      scamRiskLevel: (row.scam_risk_level as "low" | "medium" | "high" | undefined) ?? "low",
      scamSignals: Array.isArray(row.scam_signals)
        ? (row.scam_signals as Job["scamSignals"])
        : undefined,
      isDemo: isDemoJobRow(row),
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
    isDemo: jobs.length > 0 && jobs.every((j) => j.isDemo),
    isError: false,
    error: null,
    isEmpty: jobs.length === 0,
    refetch: () => {},
    ...over,
  };
}

function seedData(): JobsData {
  const jobs = seedJobs.map((j) => ({
    ...j,
    isDemo: true,
    availabilityStatus: "demo" as const,
    salaryCurrency: "BRL",
    salaryPeriod: "month" as const,
  }));
  return emptyData({
    jobs,
    getCompany: (id) => seedCompanies.find((c) => c.id === id) ?? fallbackCompany,
    getJob: (id) => jobs.find((j) => j.id === id),
    isDemo: true,
    isEmpty: jobs.length === 0,
  });
}

const JOB_SELECT_COLUMNS =
  "id, source, title, company_name, company_website, area, description, responsibilities, requirements, desirable, keywords, location, work_model, seniority, min_years, salary_min, salary_max, salary_currency, salary_period, country, employment_type, expires_at, last_verified_at, geo_restrictions, availability_status, duplicate_sources, source_reliability, scam_risk_level, scam_signals, url, published_at";

/** Filtra demo/seed na consulta quando não é o modo demo opt-in de dev. */

function excludeDemo<T>(req: T, includeDemo: boolean): T {
  if (includeDemo) return req;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = req as any;
  return r.neq("source", "seed").or("availability_status.is.null,availability_status.neq.demo");
}

export function useJobsData(): JobsData {
  const includeDemo = demoJobsEnabled();
  const query = useQuery({
    queryKey: ["jobs", "active", includeDemo ? "demo" : "live"],
    queryFn: async () => {
      const req = excludeDemo(
        supabase.from("jobs").select(JOB_SELECT_COLUMNS).eq("is_active", true),
        includeDemo,
      );
      const { data, error } = await req.order("published_at", { ascending: false }).limit(800);
      if (error) throw error;
      return (data ?? []) as unknown as JobRow[];
    },
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });
  const refetch = () => void query.refetch();

  if (query.isLoading) return emptyData({ isLoading: true, isEmpty: false, refetch });
  if (query.isError) {
    return emptyData({
      isError: true,
      error:
        query.error instanceof Error
          ? query.error
          : new Error("Não foi possível carregar as vagas."),
      refetch,
    });
  }
  const rows = (query.data ?? []).filter((row) => includeDemo || !isDemoJobRow(row));
  if (rows.length === 0) {
    // Vazio é vazio. Demo só entra com opt-in de dev, identificado como demo.
    return includeDemo ? { ...seedData(), refetch } : emptyData({ isLive: true, refetch });
  }
  return buildData(rows, { refetch });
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

export interface NormalizedServerJobSearch {
  query: string;
  workModel: string;
  seniority: string;
  area: string;
  country: string;
  page: number;
  pageSize: number;
  from: number;
  to: number;
}

/** Normaliza/clampa busca, filtros e paginação antes de ir ao servidor. */
export function normalizeServerJobSearchParams(
  params: ServerJobSearchParams,
): NormalizedServerJobSearch {
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20) || 20));
  const page = Math.max(1, Math.floor(params.page) || 1);
  const clean = (v?: string) => (v && v !== "all" ? v.trim().slice(0, 80) : "all");
  const from = (page - 1) * pageSize;
  return {
    query: (params.query ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
    workModel: clean(params.workModel),
    seniority: clean(params.seniority),
    area: clean(params.area),
    country: clean(params.country),
    page,
    pageSize,
    from,
    to: from + pageSize - 1,
  };
}

/**
 * Busca paginada no servidor (PostgreSQL Full Text Search + filtros combinados).
 * Sem fallback demo: erro/vazio voltam como erro/vazio para a UI tratar.
 */
export function useJobsServerSearch(params: ServerJobSearchParams) {
  const normalized = normalizeServerJobSearchParams(params);
  const includeDemo = demoJobsEnabled();
  return useQuery({
    queryKey: ["jobs", "search", normalized, includeDemo ? "demo" : "live"],
    queryFn: async () => {
      let req = excludeDemo(
        supabase.from("jobs").select(JOB_SELECT_COLUMNS, { count: "exact" }).eq("is_active", true),
        includeDemo,
      );
      if (normalized.workModel !== "all") req = req.eq("work_model", normalized.workModel);
      if (normalized.seniority !== "all") req = req.eq("seniority", normalized.seniority);
      if (normalized.area !== "all") req = req.eq("area", normalized.area);
      if (normalized.country !== "all") req = req.eq("country", normalized.country);
      if (normalized.query.length > 1) {
        req = req.textSearch("search_vector", normalized.query, {
          type: "websearch",
          config: "portuguese",
        });
      }
      const { data, error, count } = await req
        .order("published_at", { ascending: false })
        .range(normalized.from, normalized.to);
      if (error) throw error;
      const rows = ((data ?? []) as unknown as JobRow[]).filter(
        (row) => includeDemo || !isDemoJobRow(row),
      );
      const built = buildData(rows);
      return {
        ...built,
        totalCount: count ?? built.jobs.length,
        page: normalized.page,
        pageSize: normalized.pageSize,
        totalPages: Math.max(1, Math.ceil((count ?? built.jobs.length) / normalized.pageSize)),
      };
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
    placeholderData: (previous) => previous,
  });
}

/** Áreas distintas para o filtro, sem baixar o catálogo inteiro de vagas. */
export function useJobAreas() {
  const includeDemo = demoJobsEnabled();
  return useQuery({
    queryKey: ["jobs", "areas", includeDemo ? "demo" : "live"],
    queryFn: async () => {
      const req = excludeDemo(
        supabase.from("jobs").select("area").eq("is_active", true),
        includeDemo,
      );
      const { data, error } = await req.limit(2000);
      if (error) throw error;
      return Array.from(new Set((data ?? []).map((r) => r.area).filter(Boolean))).sort();
    },
    staleTime: 1000 * 60 * 30,
    retry: 1,
  });
}
