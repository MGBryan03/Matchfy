/**
 * Interpretação de vagas coladas pelo usuário (link ou texto).
 * Heurística local e determinística — mesma assinatura pode ser
 * trocada por uma chamada de IA no futuro.
 */
import type { Job, Seniority, WorkModel } from "../lib/types";

const SENIORITIES: Seniority[] = [
  "Estágio",
  "Júnior",
  "Pleno",
  "Sênior",
  "Especialista",
  "Liderança",
];

const AREA_HINTS: { area: string; terms: string[] }[] = [
  { area: "Tecnologia", terms: ["desenvolvedor", "software", "react", "backend", "devops", "qa", "ti"] },
  { area: "Dados", terms: ["dados", "data", "sql", "power bi", "analytics", "cientista de dados"] },
  { area: "Design", terms: ["design", "ux", "ui", "figma"] },
  { area: "Produto", terms: ["produto", "product manager", "roadmap"] },
  { area: "Saúde", terms: ["enfermag", "médic", "psicolog", "fisioterap", "hospital", "clínica", "paciente"] },
  { area: "Educação", terms: ["professor", "docente", "pedagog", "escola", "aula"] },
  { area: "Vendas", terms: ["vendas", "comercial", "prospec", "closer", "executivo de contas"] },
  { area: "Marketing", terms: ["marketing", "mídia paga", "seo", "campanha", "growth"] },
  { area: "Comunicação", terms: ["comunicação", "social media", "redes sociais", "assessoria"] },
  { area: "Financeiro", terms: ["financeiro", "contábil", "contabilidade", "fiscal", "tesouraria"] },
  { area: "Jurídico", terms: ["advogad", "jurídic", "oab", "contencioso"] },
  { area: "Recursos Humanos", terms: ["recursos humanos", "rh", "recrutamento", "departamento pessoal", "folha de pagamento"] },
  { area: "Logística", terms: ["logístic", "expedição", "transporte", "estoque", "armazém"] },
  { area: "Engenharia", terms: ["engenhe", "obra", "crea", "autocad", "manutenção industrial"] },
  { area: "Atendimento", terms: ["atendimento", "suporte", "call center", "sac"] },
  { area: "Varejo", terms: ["loja", "varejo", "pdv", "caixa"] },
  { area: "Gastronomia", terms: ["cozinha", "chef", "restaurante", "garçom", "gastronomia"] },
  { area: "Agronegócio", terms: ["agrícola", "agro", "lavoura", "safra"] },
  { area: "Administrativo", terms: ["administrativ", "recepção", "secretari"] },
];

const SKILL_DICTIONARY = [
  "React","TypeScript","JavaScript","Node.js","Python","SQL","Java","C#","PHP","Go","AWS","Azure","Docker","Kubernetes","Git","Power BI","Excel","Tableau","Figma","Scrum","Kanban","Jira","SAP","ERP","CRM","Salesforce","Google Ads","Meta Ads","Google Analytics","SEO","Copywriting","Photoshop","Illustrator","AutoCAD","MS Project","BIM","eSocial","CLT","Folha de pagamento","Departamento pessoal","Contabilidade","Conciliação","Obrigações acessórias","OAB","CREA","COREN","CRP","CRC","NR-10","NR-35","NR-18","Inglês","Espanhol","Atendimento ao cliente","Negociação","Prospecção","Liderança","Gestão de equipes","Comunicação","Organização","Roteirização","WMS","Lean","Ficha técnica","Controle de custos","Prontuário eletrônico","Didática","BNCC","Telemedicina","Pacote Office","LGPD","Testes automatizados","API REST","Metodologias ágeis",
];

function norm(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function lines(text: string): string[] {
  return text
    .split(/\n|•|·|\u2022/)
    .map((l) => l.replace(/^[-–*\s]+/, "").trim())
    .filter((l) => l.length > 3 && l.length < 200);
}

function pickSection(all: string[], headings: string[]): string[] {
  const startIdx = all.findIndex((l) => headings.some((h) => norm(l).startsWith(h)));
  if (startIdx === -1) return [];
  const stopWords = [
    "requisito","desejav","diferencia","responsabilidad","atividad","benefic","o que ofere","sobre a empresa","local","salario","remunerac","horario",
  ];
  const out: string[] = [];
  for (let i = startIdx + 1; i < all.length; i++) {
    const l = all[i]!;
    const n = norm(l);
    if (stopWords.some((s) => n.startsWith(s)) && !headings.some((h) => n.startsWith(h))) break;
    if (l.length > 4) out.push(l.replace(/[:;]$/, ""));
    if (out.length >= 12) break;
  }
  return out;
}

export interface ParsedJobInput {
  text: string;
  url?: string | undefined;
  pageTitle?: string | undefined;
  titleOverride?: string | undefined;
  companyOverride?: string | undefined;
}

export interface ParsedJob {
  job: Job;
  companyName: string;
  sourceUrl?: string | undefined;
  confidence: "alta" | "média" | "baixa";
}

export function parseJobPosting(input: ParsedJobInput): ParsedJob {
  const text = input.text.trim();
  const all = lines(text);
  const n = norm(text);

  const firstLine = all[0] ?? "";
  const title =
    input.titleOverride?.trim() ||
    (input.pageTitle ? input.pageTitle.split(/[|\-–—]/)[0]?.trim() ?? "" : "") ||
    firstLine.slice(0, 90) ||
    "Vaga importada";

  let companyName = input.companyOverride?.trim() ?? "";
  if (!companyName) {
    const m =
      text.match(/empresa\s*[:\-]\s*(.{2,60})/i) ??
      text.match(/(?:na|para a|em)\s+([A-Z][\wÀ-ÿ&.]+(?:\s+[A-Z][\wÀ-ÿ&.]+){0,2})\s+(?:estamos|buscamos|procura)/);
    companyName = (m?.[1] ?? "").trim();
  }
  if (!companyName && input.url) {
    try {
      companyName = new URL(input.url).hostname.replace(/^www\./, "");
    } catch {
      companyName = "";
    }
  }
  if (!companyName) companyName = "Empresa não informada";

  const seniority: Seniority =
    (SENIORITIES.find((s) => norm(`${title} ${text.slice(0, 600)}`).includes(norm(s))) ??
      (n.includes("trainee") || n.includes("estagi") ? "Estágio" : "Pleno"));

  const workModel: WorkModel = n.includes("100% remoto") || /\bremoto\b|home office|anywhere/.test(n)
    ? "Remoto"
    : /h[ií]brid/.test(n)
      ? "Híbrido"
      : "Presencial";

  const locMatch =
    text.match(/([A-ZÀ-Ý][a-zà-ÿ]+(?:[\s-](?:d[aeo]s?\s)?[A-ZÀ-Ý][a-zà-ÿ]+){0,2}),\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
  const location = workModel === "Remoto" ? "Remoto" : locMatch ? `${locMatch[1]!.trim()}, ${locMatch[2]}` : "Não informado";

  const yearsMatch = n.match(/(\d+)\s*(?:\+)?\s*anos?\s+de\s+experi/);
  const minYears = yearsMatch ? Number(yearsMatch[1]) : 0;

  const salaries = Array.from(
    text.matchAll(/R\$\s?([\d.]{3,10})(?:,\d{2})?/g),
    (m) => Number(m[1]!.replace(/\./g, "")),
  ).filter((v) => v >= 1000 && v <= 100000);
  const salaryMin = salaries.length ? Math.min(...salaries) : undefined;
  const salaryMax = salaries.length ? Math.max(...salaries) : undefined;

  let requirements = pickSection(all, ["requisito", "o que voce precisa", "o que você precisa", "qualificac", "perfil desejado", "pre-requisito"]);
  const desirable = pickSection(all, ["desejav", "diferencia", "sera um plus", "nice to have"]);
  let responsibilities = pickSection(all, ["responsabilidad", "atividad", "o que voce vai fazer", "suas entregas", "principais desafios"]);

  const skills = SKILL_DICTIONARY.filter((s) => n.includes(norm(s)));

  if (requirements.length === 0) {
    requirements = skills.slice(0, 10);
    if (minYears > 0) requirements.push(`${minYears} anos de experiência`);
  } else if (minYears > 0 && !requirements.some((r) => /ano/i.test(r))) {
    requirements.push(`${minYears} anos de experiência`);
  }
  if (responsibilities.length === 0) {
    responsibilities = all.slice(1, 6);
  }

  const keywords = Array.from(
    new Set([...skills, ...requirements.flatMap((r) => (r.length <= 40 ? [r] : []))]),
  ).slice(0, 18);

  const termRe = (t: string) =>
    new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
  const normTitle = norm(title);
  const areaScores = AREA_HINTS.map((h) => ({
    area: h.area,
    hits: h.terms.reduce(
      (acc, t) => acc + (termRe(t).test(normTitle) ? 3 : 0) + (termRe(t).test(n) ? 1 : 0),
      0,
    ),
  })).filter((a) => a.hits > 0);
  areaScores.sort((a, b) => b.hits - a.hits);
  const area = areaScores[0]?.area ?? "Outros";

  const confidence: ParsedJob["confidence"] =
    requirements.length >= 4 && responsibilities.length >= 3
      ? "alta"
      : requirements.length >= 2
        ? "média"
        : "baixa";

  const job: Job = {
    id: `external-${Date.now().toString(36)}`,
    companyId: "external",
    title,
    area,
    description: text.slice(0, 600),
    responsibilities,
    requirements: requirements.slice(0, 14),
    desirableRequirements: desirable.slice(0, 8),
    keywords,
    location,
    workModel,
    seniority,
    minYears,
    salaryMin,
    salaryMax,
    publishedAt: new Date().toISOString().slice(0, 10),
  };

  return { job, companyName, sourceUrl: input.url, confidence };
}
