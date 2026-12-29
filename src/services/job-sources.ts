/**
 * Fontes públicas de vagas (agregadores e APIs abertas).
 * Cada fonte é independente e tolerante a falhas: se uma cair, as demais seguem.
 * Fontes com chave (Adzuna, TheirStack) só rodam quando o secret está configurado.
 */

export interface FetchedJob {
  source: string;
  externalId: string;
  title: string;
  companyName: string;
  companyWebsite?: string | undefined;
  description: string;
  location: string;
  remote: boolean | null; // true remoto, false presencial/híbrido, null desconhecido
  url: string;
  publishedAt?: string | undefined;
  salaryMin?: number | undefined;
  salaryMax?: number | undefined;
  salaryCurrency?: string | undefined;
  salaryPeriod?: "month" | "year" | "hour" | undefined;
  country?: string | undefined;
  employmentType?: string | undefined;
}

const UA = { "user-agent": "Mozilla/5.0 (compatible; MatchfyBot/1.0)", accept: "application/json" };

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function getJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    headers: { ...UA, ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    throw new Error(`${url} respondeu ${res.status} ${detail}`);
  }
  return res.json();
}

/**
 * Jooble — agregador que reúne vagas de LinkedIn, InfoJobs, Catho, Indeed e
 * centenas de sites no Brasil, de todas as áreas. Requer JOOBLE_API_KEY
 * (chave gratuita em br.jooble.org/api/about).
 */
export async function fetchJooble(limit = 40): Promise<FetchedJob[]> {
  const apiKey = process.env["JOOBLE_API_KEY"];
  if (!apiKey) return [];
  const data = (await getJson(`https://br.jooble.org/api/${apiKey}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ keywords: "", location: "Brasil", page: "1", ResultOnPage: String(limit) }),
  })) as { jobs?: unknown[] };
  const items = Array.isArray(data?.jobs) ? data.jobs : [];
  const out: FetchedJob[] = [];
  for (const raw of items) {
    const j = raw as Record<string, unknown>;
    if (typeof j["title"] !== "string" || j["id"] === undefined) continue;
    const source = typeof j["source"] === "string" ? (j["source"] as string) : "";
    out.push({
      source: "jooble",
      externalId: String(j["id"]),
      title: stripHtml(j["title"] as string),
      companyName:
        typeof j["company"] === "string" && j["company"]
          ? (j["company"] as string)
          : "Empresa confidencial",
      description: `${source ? `Fonte original: ${source}\n` : ""}${
        typeof j["snippet"] === "string" ? stripHtml(j["snippet"] as string) : ""
      }`,
      location: typeof j["location"] === "string" ? (j["location"] as string) : "Brasil",
      remote: null,
      url: typeof j["link"] === "string" ? (j["link"] as string) : "https://br.jooble.org",
      publishedAt: typeof j["updated"] === "string" ? (j["updated"] as string) : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** RemoteOK — agregador global de vagas remotas (API pública). */
export async function fetchRemoteOk(limit = 40): Promise<FetchedJob[]> {
  const data = (await getJson("https://remoteok.com/api")) as unknown[];
  const items = Array.isArray(data) ? data.slice(1) : [];
  const out: FetchedJob[] = [];
  for (const raw of items) {
    const j = raw as Record<string, unknown>;
    if (typeof j["position"] !== "string" || j["id"] === undefined) continue;
    out.push({
      source: "remoteok",
      externalId: String(j["id"]),
      title: j["position"] as string,
      companyName: typeof j["company"] === "string" ? (j["company"] as string) : "Empresa confidencial",
      description: typeof j["description"] === "string" ? stripHtml(j["description"] as string) : "",
      location: typeof j["location"] === "string" && j["location"] ? (j["location"] as string) : "Remoto",
      remote: true,
      url: typeof j["url"] === "string" ? (j["url"] as string) : "https://remoteok.com",
      publishedAt: typeof j["date"] === "string" ? (j["date"] as string) : undefined,
      salaryMin: typeof j["salary_min"] === "number" && j["salary_min"] > 0 ? (j["salary_min"] as number) : undefined,
      salaryMax: typeof j["salary_max"] === "number" && j["salary_max"] > 0 ? (j["salary_max"] as number) : undefined,
      salaryCurrency: "USD",
      salaryPeriod: "year",
      country: "GLOBAL",
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Remotive — vagas remotas de todas as áreas (API pública). */
export async function fetchRemotive(limit = 40): Promise<FetchedJob[]> {
  const data = (await getJson(`https://remotive.com/api/remote-jobs?limit=${limit}`)) as {
    jobs?: unknown[];
  };
  const items = Array.isArray(data?.jobs) ? data.jobs : [];
  const out: FetchedJob[] = [];
  for (const raw of items) {
    const j = raw as Record<string, unknown>;
    if (typeof j["title"] !== "string" || j["id"] === undefined) continue;
    const category = typeof j["category"] === "string" ? (j["category"] as string) : "";
    out.push({
      source: "remotive",
      externalId: String(j["id"]),
      title: j["title"] as string,
      companyName:
        typeof j["company_name"] === "string" ? (j["company_name"] as string) : "Empresa confidencial",
      description: `${category ? `Categoria: ${category}\n` : ""}${
        typeof j["description"] === "string" ? stripHtml(j["description"] as string) : ""
      }`,
      location:
        typeof j["candidate_required_location"] === "string" && j["candidate_required_location"]
          ? (j["candidate_required_location"] as string)
          : "Remoto",
      remote: true,
      url: typeof j["url"] === "string" ? (j["url"] as string) : "https://remotive.com",
      publishedAt:
        typeof j["publication_date"] === "string" ? (j["publication_date"] as string) : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Arbeitnow — board público com vagas de tecnologia, marketing, produto e mais. */
export async function fetchArbeitnow(limit = 40): Promise<FetchedJob[]> {
  const data = (await getJson("https://www.arbeitnow.com/api/job-board-api")) as {
    data?: unknown[];
  };
  const items = Array.isArray(data?.data) ? data.data : [];
  const out: FetchedJob[] = [];
  for (const raw of items) {
    const j = raw as Record<string, unknown>;
    if (typeof j["title"] !== "string" || typeof j["slug"] !== "string") continue;
    const tags = Array.isArray(j["tags"]) ? (j["tags"] as unknown[]).filter((t) => typeof t === "string") : [];
    out.push({
      source: "arbeitnow",
      externalId: j["slug"] as string,
      title: j["title"] as string,
      companyName:
        typeof j["company_name"] === "string" ? (j["company_name"] as string) : "Empresa confidencial",
      description: `${tags.length ? `Tags: ${tags.join(", ")}\n` : ""}${
        typeof j["description"] === "string" ? stripHtml(j["description"] as string) : ""
      }`,
      location: typeof j["location"] === "string" ? (j["location"] as string) : "Não informado",
      remote: typeof j["remote"] === "boolean" ? (j["remote"] as boolean) : null,
      url: typeof j["url"] === "string" ? (j["url"] as string) : "https://www.arbeitnow.com",
      publishedAt:
        typeof j["created_at"] === "number"
          ? new Date((j["created_at"] as number) * 1000).toISOString()
          : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Adzuna BR — agregador com vagas de todas as áreas no Brasil. Requer ADZUNA_APP_ID e ADZUNA_APP_KEY. */
export async function fetchAdzuna(limit = 50): Promise<FetchedJob[]> {
  const appId = process.env["ADZUNA_APP_ID"];
  const appKey = process.env["ADZUNA_APP_KEY"];
  if (!appId || !appKey) return [];
  const out: FetchedJob[] = [];
  const perPage = Math.min(limit, 50);
  const pages = Math.min(2, Math.ceil(limit / perPage));
  for (let page = 1; page <= pages && out.length < limit; page++) {
    const data = (await getJson(
      `https://api.adzuna.com/v1/api/jobs/br/search/${page}?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}&results_per_page=${perPage}&sort_by=date&content-type=application/json`,
    )) as { results?: unknown[] };
    const items = Array.isArray(data?.results) ? data.results : [];
    for (const raw of items) {
      const j = raw as Record<string, unknown>;
      if (typeof j["title"] !== "string" || j["id"] === undefined) continue;
      const company = (j["company"] as Record<string, unknown> | undefined)?.["display_name"];
      const location = (j["location"] as Record<string, unknown> | undefined)?.["display_name"];
      const category = (j["category"] as Record<string, unknown> | undefined)?.["label"];
      out.push({
        source: "adzuna",
        externalId: String(j["id"]),
        title: stripHtml(j["title"] as string),
        companyName: typeof company === "string" ? company : "Empresa confidencial",
        description: `${typeof category === "string" ? `Categoria: ${category}\n` : ""}${
          typeof j["description"] === "string" ? stripHtml(j["description"] as string) : ""
        }`,
        location: typeof location === "string" ? location : "Brasil",
        remote: null,
        url: typeof j["redirect_url"] === "string" ? (j["redirect_url"] as string) : "https://www.adzuna.com.br",
        publishedAt: typeof j["created"] === "string" ? (j["created"] as string) : undefined,
        salaryMin: typeof j["salary_min"] === "number" ? Math.round(j["salary_min"] / 12) : undefined,
        salaryMax: typeof j["salary_max"] === "number" ? Math.round(j["salary_max"] / 12) : undefined,
      });
      if (out.length >= limit) break;
    }
  }
  return out;
}

/**
 * JSearch (RapidAPI) — resultados do Google for Jobs (LinkedIn, Gupy, Indeed, etc.)
 * em todas as áreas no Brasil. Requer JSEARCH_API_KEY (chave da RapidAPI).
 */
const JSEARCH_QUERIES = [
  "vagas de emprego Brasil",
  "analista Brasil",
  "desenvolvedor Brasil",
  "vendedor comercial Brasil",
  "assistente administrativo Brasil",
  "marketing Brasil",
  "engenheiro Brasil",
  "atendimento cliente Brasil",
] as const;

export async function fetchJSearch(limit = 50): Promise<FetchedJob[]> {
  const apiKey = process.env["JSEARCH_API_KEY"] ?? process.env["RAPIDAPI_KEY"];
  if (!apiKey) return [];
  // Alterna consultas a cada ciclo de 2h para cobrir todas as áreas sem estourar cota gratuita.
  const slot = Math.floor(Date.now() / (2 * 60 * 60 * 1000)) % JSEARCH_QUERIES.length;
  const queries = [JSEARCH_QUERIES[slot]!, JSEARCH_QUERIES[(slot + 1) % JSEARCH_QUERIES.length]!];
  const out: FetchedJob[] = [];
  const seen = new Set<string>();

  for (const query of queries) {
    if (out.length >= limit) break;
    const params = new URLSearchParams({
      query,
      num_pages: "1",
      country: "br",
      date_posted: "month",
    });
    const data = (await getJson(`https://jsearch.p.rapidapi.com/search-v2?${params.toString()}`, {
      headers: {
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": "jsearch.p.rapidapi.com",
      },
    })) as { data?: unknown[] | { jobs?: unknown[] } };
    const items = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.data?.jobs)
        ? data.data.jobs
        : [];
    for (const raw of items) {
      const j = raw as Record<string, unknown>;
      const id = typeof j["job_id"] === "string" ? j["job_id"] : "";
      const title = typeof j["job_title"] === "string" ? j["job_title"] : "";
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);
      const publisher = typeof j["job_publisher"] === "string" ? j["job_publisher"] : "";
      const city = typeof j["job_city"] === "string" ? j["job_city"] : "";
      const state = typeof j["job_state"] === "string" ? j["job_state"] : "";
      const location = [city, state].filter(Boolean).join(", ") || "Brasil";
      const rawDesc = typeof j["job_description"] === "string" ? stripHtml(j["job_description"]) : title;
      out.push({
        source: "jsearch",
        externalId: id,
        title: stripHtml(title),
        companyName:
          typeof j["employer_name"] === "string" && j["employer_name"]
            ? j["employer_name"]
            : "Empresa confidencial",
        companyWebsite:
          typeof j["employer_website"] === "string" ? j["employer_website"] : undefined,
        description: `${publisher ? `Fonte original: ${publisher}\n` : ""}${rawDesc}`,
        location,
        remote: typeof j["job_is_remote"] === "boolean" ? j["job_is_remote"] : null,
        url:
          (typeof j["job_apply_link"] === "string" && j["job_apply_link"]) ||
          (typeof j["job_google_link"] === "string" && j["job_google_link"]) ||
          "https://www.google.com/search?q=vagas",
        publishedAt:
          typeof j["job_posted_at_datetime_utc"] === "string"
            ? j["job_posted_at_datetime_utc"]
            : undefined,
        salaryMin:
          typeof j["job_min_salary"] === "number" && j["job_min_salary"] > 0
            ? Math.round(j["job_min_salary"])
            : undefined,
        salaryMax:
          typeof j["job_max_salary"] === "number" && j["job_max_salary"] > 0
            ? Math.round(j["job_max_salary"])
            : undefined,
      });
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** TheirStack — agregador de vagas por tecnologia. Requer THEIRSTACK_API_KEY. */
export async function fetchTheirStack(requested = 25): Promise<FetchedJob[]> {
  const apiKey = process.env["THEIRSTACK_API_KEY"];
  if (!apiKey) return [];
  // O plano gratuito da TheirStack rejeita mais de 25 resultados por página.
  const limit = Math.min(requested, 25);
  const data = (await getJson("https://api.theirstack.com/v1/jobs/search", {
    method: "POST",
    // A TheirStack bloqueia user-agents genéricos; enviamos só os headers exigidos.
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "user-agent": "",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      page: 0,
      limit,
      job_country_code_or: ["BR"],
      posted_at_max_age_days: 14,
      include_total_results: false,
    }),
  })) as { data?: unknown[] };
  const items = Array.isArray(data?.data) ? data.data : [];
  const out: FetchedJob[] = [];
  for (const raw of items) {
    const j = raw as Record<string, unknown>;
    const title = (j["job_title"] ?? j["title"]) as string | undefined;
    if (!title) continue;
    const companyObj = j["company_object"] as Record<string, unknown> | undefined;
    const companyName =
      (typeof j["company"] === "string" && j["company"]) ||
      (typeof companyObj?.["name"] === "string" && (companyObj["name"] as string)) ||
      "Empresa confidencial";
    out.push({
      source: "theirstack",
      externalId: String(j["id"] ?? `${title}-${companyName}`),
      title,
      companyName,
      companyWebsite:
        typeof companyObj?.["domain"] === "string" ? (companyObj["domain"] as string) : undefined,
      description: typeof j["description"] === "string" ? stripHtml(j["description"] as string) : title,
      location: typeof j["location"] === "string" ? (j["location"] as string) : "Brasil",
      remote: typeof j["remote"] === "boolean" ? (j["remote"] as boolean) : null,
      url:
        (typeof j["url"] === "string" && (j["url"] as string)) ||
        (typeof j["final_url"] === "string" && (j["final_url"] as string)) ||
        "https://theirstack.com",
      publishedAt: typeof j["date_posted"] === "string" ? (j["date_posted"] as string) : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

export const JOB_SOURCES = [
  { name: "adzuna", fetch: fetchAdzuna },
  { name: "jsearch", fetch: fetchJSearch },
  { name: "jooble", fetch: fetchJooble },
  { name: "remoteok", fetch: fetchRemoteOk },
  { name: "remotive", fetch: fetchRemotive },
  { name: "arbeitnow", fetch: fetchArbeitnow },
  { name: "theirstack", fetch: fetchTheirStack },
] as const;
