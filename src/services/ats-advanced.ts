/**
 * ATS Advanced Score + Currículo Inteligente.
 * Motor determinístico: analisa, sugere e reorganiza SOMENTE dados que o usuário já informou.
 * Nunca inventa experiências, empresas, skills, diplomas ou certificações.
 */
import type { Job, ResumeContent } from "@/lib/types";
import { extractKeywords, matchTerm, termInText } from "./ats";

export type KeywordStatus = "present" | "partial" | "absent";
export type Impact = "Alto" | "Médio" | "Baixo";
export type IssueAction = "keywords" | "experience" | "optimize";
export type ResumeMode = "ats" | "recruiter" | "minimal" | "international";

export interface KeywordInsight {
  term: string;
  status: KeywordStatus;
  reason: string;
  whereToAdd: string;
}

export interface CriticalIssue {
  id: string;
  problem: string;
  impact: Impact;
  recommendation: string;
  action: IssueAction;
}

export interface AdvancedCategory {
  key: string;
  label: string;
  score: number;
  explanation: string;
}

export interface AdvancedAnalysis {
  total: number;
  label: string;
  categories: AdvancedCategory[];
  keywords: KeywordInsight[];
  issues: CriticalIssue[];
  suggestedSkills: string[];
  jobTitle: string;
  analyzedAt: string;
}

export interface Optimization {
  id: string;
  section: string;
  /** caminho do campo: "summary" | "headline" | "skills" | "bullet:<expId>:<index>" */
  target: string;
  original: string;
  suggested: string;
  reason: string;
  impact: Impact;
}

const SOFT_SKILLS = [
  "comunicação",
  "liderança",
  "trabalho em equipe",
  "proatividade",
  "organização",
  "negociação",
  "resolução de problemas",
  "criatividade",
  "empatia",
  "adaptabilidade",
  "gestão do tempo",
  "pensamento crítico",
  "relacionamento interpessoal",
  "atenção aos detalhes",
  "comunicação",
  "communication",
  "leadership",
  "teamwork",
];

const SENIORITY_TIERS: Record<string, number> = {
  Estágio: 0,
  Júnior: 1,
  Pleno: 2,
  Sênior: 3,
  Especialista: 4,
  Liderança: 4,
};

const SENIORITY_WORDS: [RegExp, number][] = [
  [/est[aá]gi/i, 0],
  [/j[uú]nior|jr\b|assistente|auxiliar/i, 1],
  [/pleno|analista/i, 2],
  [/s[eê]nior|sr\b/i, 3],
  [/especialista|coordenador|gerente|l[ií]der|head|diretor|supervisor/i, 4],
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function resumeText(content: ResumeContent): string {
  return norm(
    [
      content.headline,
      content.summary,
      content.skills.join(" "),
      content.experiences.map((e) => `${e.role} ${e.company} ${e.bullets.join(" ")}`).join(" "),
      content.education.map((e) => e.line).join(" "),
      content.certifications.join(" "),
      content.languages.join(" "),
      content.additional,
    ].join(" "),
  );
}

function jobText(job: Job): string {
  return norm(
    [
      job.title,
      job.description,
      job.requirements.join(" "),
      job.desirableRequirements.join(" "),
      job.responsibilities.join(" "),
      job.keywords.join(" "),
    ].join(" "),
  );
}

function tokens(term: string): string[] {
  return norm(term)
    .split(/[^a-z0-9+#.]+/)
    .filter((t) => t.length > 3);
}

function classify(term: string, text: string): KeywordStatus {
  // Fronteira de palavra + sinônimos PT/EN: Java não casa em JavaScript.
  return matchTerm(term, text).status;
}

function pct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function scoreLabel(score: number): string {
  if (score >= 90) return "Excelente compatibilidade";
  if (score >= 75) return "Boa compatibilidade";
  if (score >= 60) return "Compatibilidade moderada";
  return "Baixa compatibilidade";
}

function bestExperience(content: ResumeContent, term: string) {
  const parts = tokens(term);
  let best = content.experiences[0];
  let bestHits = -1;
  for (const exp of content.experiences) {
    const text = norm(`${exp.role} ${exp.bullets.join(" ")}`);
    const hits = parts.filter((p) => termInText(p, text)).length;
    if (hits > bestHits) {
      best = exp;
      bestHits = hits;
    }
  }
  return best;
}

export function analyzeAtsAdvanced(content: ResumeContent, job: Job): AdvancedAnalysis {
  const text = resumeText(content);
  const jText = jobText(job);
  const required = new Set(job.requirements.map(norm));
  const desirable = new Set(job.desirableRequirements.map(norm));

  const allKeywords = extractKeywords(job).filter((k) => k.trim().length > 1);
  const softTerms = new Set(SOFT_SKILLS.map(norm));
  const isSoft = (k: string) =>
    softTerms.has(norm(k)) || SOFT_SKILLS.some((s) => termInText(s, norm(k)));

  const keywords: KeywordInsight[] = allKeywords.map((term) => {
    const status = classify(term, text);
    const n = norm(term);
    const reason = required.has(n)
      ? "Requisito obrigatório da vaga — sistemas ATS costumam filtrar por ele."
      : desirable.has(n)
        ? "Diferencial da vaga — aumenta seu destaque entre os candidatos."
        : "Termo usado na descrição da vaga — reforça a aderência ao cargo.";
    const exp = bestExperience(content, term);
    const whereToAdd =
      term.split(" ").length <= 3
        ? `Seção "Competências"${exp ? ` e, se você usou isso como ${exp.role}, em um bullet dessa experiência` : ""}.`
        : exp
          ? `Em um bullet da experiência "${exp.role}${exp.company ? ` — ${exp.company}` : ""}" ou no resumo profissional.`
          : "No resumo profissional.";
    return { term, status, reason, whereToAdd };
  });

  const hard = keywords.filter((k) => !isSoft(k.term));
  const hardScore = hard.length
    ? ((hard.filter((k) => k.status === "present").length +
        hard.filter((k) => k.status === "partial").length * 0.5) /
        hard.length) *
      100
    : 70;

  const jobSoft = SOFT_SKILLS.filter((s) => termInText(s, jText));
  const uniqueJobSoft = Array.from(new Set(jobSoft.map(norm)));
  const softFound = uniqueJobSoft.filter((s) => termInText(s, text));
  const softScore = uniqueJobSoft.length ? (softFound.length / uniqueJobSoft.length) * 100 : 75;

  const bullets = content.experiences.reduce((a, e) => a + e.bullets.length, 0);
  const quantified = content.experiences
    .flatMap((e) => e.bullets)
    .filter((b) => /\d/.test(b)).length;
  const yearsInResume = content.experiences.reduce((acc, e) => {
    const years = e.period.match(/(19|20)\d{2}/g)?.map(Number) ?? [];
    const end = /atual/i.test(e.period) ? new Date().getFullYear() : (years[1] ?? years[0]);
    return acc + (years[0] && end ? Math.max(0, end - years[0]) : 0);
  }, 0);
  const yearsFit = job.minYears ? Math.min(1, yearsInResume / job.minYears) : 1;
  const expScore = content.experiences.length
    ? yearsFit * 60 + Math.min(25, bullets * 4) + Math.min(15, quantified * 5)
    : 0;

  const needsDegree = /superior|gradua|bacharel|licenciatura|tecnolog|pos-gradua|mba|mestrado/.test(
    jText,
  );
  const eduScore = content.education.length
    ? needsDegree
      ? /superior|gradua|bacharel|licenciatura|tecnolog|pos|mba|mestrado/.test(
          norm(content.education.map((e) => e.line).join(" ")),
        )
        ? 95
        : 65
      : 90
    : needsDegree
      ? 15
      : 55;

  const keywordScore = keywords.length
    ? ((keywords.filter((k) => k.status === "present").length +
        keywords.filter((k) => k.status === "partial").length * 0.5) /
        keywords.length) *
      100
    : 70;

  const jobTier = SENIORITY_TIERS[job.seniority] ?? 2;
  const roleText = `${content.headline} ${content.experiences.map((e) => e.role).join(" ")}`;
  let resumeTier = -1;
  for (const [re, tier] of SENIORITY_WORDS)
    if (re.test(roleText)) resumeTier = Math.max(resumeTier, tier);
  if (resumeTier < 0)
    resumeTier = yearsInResume >= 6 ? 3 : yearsInResume >= 3 ? 2 : yearsInResume >= 1 ? 1 : 0;
  const seniorityScore = 100 - Math.min(100, Math.abs(jobTier - resumeTier) * 30);

  let ats = 30;
  if (content.fullName && content.fullName !== "Seu nome") ats += 10;
  if (content.contact) ats += 15;
  if (content.summary.length > 80) ats += 12;
  if (content.skills.length >= 5) ats += 10;
  if (content.experiences.length) ats += 10;
  if (content.education.length) ats += 8;
  const longBullets = content.experiences
    .flatMap((e) => e.bullets)
    .filter((b) => b.length > 260).length;
  ats -= longBullets * 4;
  if (content.experiences.some((e) => !e.period || e.period.includes("—  —"))) ats -= 5;
  const atsScore = pct(ats + 5);

  const categories: (AdvancedCategory & { weight: number })[] = [
    {
      key: "hard",
      label: "Hard Skills",
      score: pct(hardScore),
      weight: 0.22,
      explanation: "Competências técnicas exigidas pela vaga que aparecem no seu currículo.",
    },
    {
      key: "soft",
      label: "Soft Skills",
      score: pct(softScore),
      weight: 0.08,
      explanation: "Habilidades comportamentais citadas na vaga e evidenciadas no currículo.",
    },
    {
      key: "exp",
      label: "Experiência",
      score: pct(expScore),
      weight: 0.2,
      explanation: `Tempo de experiência (${yearsInResume} ano(s) identificados${job.minYears ? ` / ${job.minYears} pedidos` : ""}), detalhamento e resultados.`,
    },
    {
      key: "edu",
      label: "Formação",
      score: pct(eduScore),
      weight: 0.1,
      explanation: needsDegree
        ? "A vaga menciona formação específica."
        : "A vaga não exige formação específica.",
    },
    {
      key: "kw",
      label: "Palavras-chave",
      score: pct(keywordScore),
      weight: 0.2,
      explanation:
        "Termos da vaga presentes (sinônimos PT/EN contam; Java ≠ JavaScript) ou parciais no currículo.",
    },
    {
      key: "sen",
      label: "Senioridade",
      score: pct(seniorityScore),
      weight: 0.1,
      explanation: `Vaga ${job.seniority}; seu histórico indica nível ${Object.keys(SENIORITY_TIERS).find((k) => SENIORITY_TIERS[k] === resumeTier) ?? "—"}.`,
    },
    {
      key: "ats",
      label: "Compatibilidade ATS",
      score: atsScore,
      weight: 0.1,
      explanation: "Estrutura, seções e legibilidade para sistemas de triagem.",
    },
  ];
  const total = pct(categories.reduce((a, c) => a + c.score * c.weight, 0));

  const issues: CriticalIssue[] = [];
  const absentReq = keywords.filter((k) => k.status === "absent" && required.has(norm(k.term)));
  if (absentReq.length)
    issues.push({
      id: "missing-required",
      problem: `${absentReq.length} requisito(s) da vaga não aparecem: ${absentReq
        .slice(0, 4)
        .map((k) => k.term)
        .join(", ")}.`,
      impact: "Alto",
      recommendation:
        "Se você tem essa experiência, descreva-a com o mesmo termo da vaga. Se não tem, trate como skill a desenvolver — não adicione.",
      action: "keywords",
    });
  const partial = keywords.filter((k) => k.status === "partial");
  if (partial.length)
    issues.push({
      id: "partial-keywords",
      problem: `${partial.length} palavra(s)-chave aparecem só parcialmente (ex.: ${partial
        .slice(0, 3)
        .map((k) => k.term)
        .join(", ")}).`,
      impact: "Médio",
      recommendation:
        "Use o termo exato da vaga onde ele já corresponde à sua experiência — ATS fazem correspondência literal.",
      action: "keywords",
    });
  const weakExp = content.experiences.filter((e) => e.bullets.length < 2);
  if (weakExp.length)
    issues.push({
      id: "weak-experience",
      problem: `${weakExp.length} experiência(s) com pouca descrição (${weakExp
        .slice(0, 2)
        .map((e) => e.role)
        .join(", ")}).`,
      impact: "Alto",
      recommendation:
        "Descreva pelo menos 2 a 4 entregas reais por experiência, começando com verbo de ação.",
      action: "experience",
    });
  if (bullets > 0 && quantified / bullets < 0.3)
    issues.push({
      id: "no-numbers",
      problem: "Poucos resultados quantificados nas experiências.",
      impact: "Médio",
      recommendation:
        "Inclua números reais que você conhece: volumes, prazos, %, valores, tamanho de equipe.",
      action: "experience",
    });
  const firstExp = content.experiences[0];
  const relevantIdx = content.experiences.findIndex((e) =>
    tokens(job.title).some((t) => termInText(t, norm(e.role))),
  );
  if (firstExp && relevantIdx > 0)
    issues.push({
      id: "misplaced",
      problem: "Sua experiência mais aderente à vaga não está no topo da lista.",
      impact: "Médio",
      recommendation:
        "A versão personalizada reordena as experiências para destacar a mais relevante primeiro.",
      action: "optimize",
    });
  if (content.summary.length < 80)
    issues.push({
      id: "summary",
      problem: "Resumo profissional ausente ou muito curto.",
      impact: "Médio",
      recommendation:
        "Escreva 2 a 3 frases com cargo-alvo, anos de experiência e principais competências reais.",
      action: "optimize",
    });
  if (!content.contact)
    issues.push({
      id: "contact",
      problem: "Informações de contato ausentes.",
      impact: "Alto",
      recommendation:
        "Inclua e-mail, telefone e cidade no topo — alguns ATS descartam currículos sem contato.",
      action: "optimize",
    });
  if (longBullets)
    issues.push({
      id: "long-bullets",
      problem: `${longBullets} bullet(s) muito longos dificultam a leitura ATS.`,
      impact: "Baixo",
      recommendation: "Divida descrições longas em frases curtas e objetivas.",
      action: "optimize",
    });
  if (content.skills.length < 5)
    issues.push({
      id: "few-skills",
      problem: "Seção de competências com poucos itens.",
      impact: "Médio",
      recommendation: "Liste as competências reais que você domina e que se relacionam com a vaga.",
      action: "keywords",
    });

  const suggestedSkills = hard
    .filter((k) => k.status === "absent")
    .map((k) => k.term)
    .slice(0, 8);

  return {
    total,
    label: scoreLabel(total),
    categories: categories.map(({ weight: _w, ...c }) => c),
    keywords,
    issues,
    suggestedSkills,
    jobTitle: job.title,
    analyzedAt: new Date().toISOString(),
  };
}

const WEAK_STARTS: [RegExp, string][] = [
  [/^respons[aá]vel (por|pela|pelo)\s+/i, "Atuei com "],
  [/^ajudava (a|na|no|com)?\s*/i, "Apoiei "],
  [/^fazia\s+/i, "Executei "],
  [/^trabalhava (com|na|no)\s+/i, "Atuei com "],
  [/^auxiliava (na|no|com)?\s*/i, "Apoiei "],
  [/^participava (de|da|do)\s+/i, "Participei de "],
];

function polishBullet(b: string): string {
  let out = b.trim();
  for (const [re, rep] of WEAK_STARTS) {
    if (re.test(out)) {
      out = out.replace(re, rep);
      break;
    }
  }
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (!/[.!?]$/.test(out)) out += ".";
  return out;
}

export function buildOptimizations(content: ResumeContent, job: Job): Optimization[] {
  const list: Optimization[] = [];
  const keywords = extractKeywords(job).map(norm);
  const owned = content.skills.filter((s) =>
    keywords.some(
      (k) => matchTerm(s, k).status === "present" || matchTerm(k, s).status === "present",
    ),
  );

  if (!content.headline && content.experiences[0]) {
    list.push({
      id: "headline",
      section: "Título profissional",
      target: "headline",
      original: "(vazio)",
      suggested: content.experiences[0].role,
      reason: "Recrutadores e ATS leem o título primeiro; usamos seu cargo mais recente.",
      impact: "Médio",
    });
  }

  if (owned.length) {
    const missingInSummary = owned
      .filter((s) => matchTerm(s, content.summary).status !== "present")
      .slice(0, 4);
    if (missingInSummary.length) {
      const base = content.summary.trim();
      const suggested = `${base ? `${base.replace(/\.?$/, ".")} ` : ""}Competências alinhadas à vaga: ${missingInSummary.join(", ")}.`;
      list.push({
        id: "summary",
        section: "Resumo profissional",
        target: "summary",
        original: base || "(vazio)",
        suggested,
        reason: "Traz para o resumo competências que você já informou e que a vaga pede.",
        impact: "Alto",
      });
    }
    const sorted = [...content.skills].sort(
      (a, b) => Number(!owned.includes(a)) - Number(!owned.includes(b)),
    );
    if (sorted.join("|") !== content.skills.join("|"))
      list.push({
        id: "skills",
        section: "Competências",
        target: "skills",
        original: content.skills.join(", "),
        suggested: sorted.join(", "),
        reason: "Coloca primeiro as competências que a vaga procura.",
        impact: "Médio",
      });
  }

  content.experiences.forEach((exp) => {
    exp.bullets.forEach((b, i) => {
      const polished = polishBullet(b);
      if (polished !== b.trim())
        list.push({
          id: `bullet-${exp.id}-${i}`,
          section: `Experiência — ${exp.role}`,
          target: `bullet:${exp.id}:${i}`,
          original: b,
          suggested: polished,
          reason: "Começa com verbo de ação e padroniza a escrita, sem mudar o conteúdo.",
          impact: "Baixo",
        });
    });
  });

  return list;
}

export function applyOptimization(
  content: ResumeContent,
  opt: Optimization,
  value?: string,
): ResumeContent {
  const v = value ?? opt.suggested;
  if (opt.target === "summary") return { ...content, summary: v };
  if (opt.target === "headline") return { ...content, headline: v };
  if (opt.target === "skills")
    return {
      ...content,
      skills: v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
  if (opt.target.startsWith("bullet:")) {
    const [, expId, idx] = opt.target.split(":");
    return {
      ...content,
      experiences: content.experiences.map((e) =>
        e.id === expId
          ? { ...e, bullets: e.bullets.map((b, i) => (i === Number(idx) ? v : b)) }
          : e,
      ),
    };
  }
  return content;
}

/** Reordena experiências por relevância para a vaga (apenas reorganiza). */
export function prioritizeForJob(content: ResumeContent, job: Job): ResumeContent {
  const kws = extractKeywords(job).map(norm);
  const titleTokens = tokens(job.title);
  const rel = (e: ResumeContent["experiences"][number]) => {
    const t = norm(`${e.role} ${e.bullets.join(" ")}`);
    return (
      kws.filter((k) => matchTerm(k, t).status !== "absent").length +
      titleTokens.filter((k) => termInText(k, norm(e.role))).length * 2
    );
  };
  return { ...content, experiences: [...content.experiences].sort((a, b) => rel(b) - rel(a)) };
}

export const MODE_INFO: Record<ResumeMode, { label: string; description: string }> = {
  ats: { label: "ATS Optimized", description: "Prioriza compatibilidade com sistemas ATS." },
  recruiter: { label: "Recruiter", description: "Prioriza leitura humana e apresentação." },
  minimal: { label: "Minimal", description: "Versão profissional e objetiva." },
  international: {
    label: "International",
    description: "Versão em inglês para o mercado internacional.",
  },
};

export function applyMode(content: ResumeContent, mode: ResumeMode): ResumeContent {
  switch (mode) {
    case "recruiter":
      return {
        ...content,
        experiences: content.experiences.map((e) => ({ ...e, bullets: e.bullets.slice(0, 5) })),
      };
    case "minimal":
      return {
        ...content,
        skills: content.skills.slice(0, 10),
        experiences: content.experiences.map((e) => ({ ...e, bullets: e.bullets.slice(0, 3) })),
        additional: "",
      };
    case "international":
      return { ...content, language: "en" };
    default:
      return { ...content, language: "pt" };
  }
}

/** Converte texto colado de currículo em estrutura mínima analisável. */
export function contentFromText(text: string): ResumeContent {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return {
    fullName: lines[0] ?? "Currículo colado",
    headline: lines[1] ?? "",
    contact: lines.find((l) => /@|\(\d{2}\)|\+55/.test(l)) ?? "",
    summary: lines.slice(2, 6).join(" "),
    skills: [],
    experiences: [
      { id: "pasted", company: "", role: "Conteúdo colado", period: "", bullets: lines.slice(2) },
    ],
    education: lines
      .filter((l) => /gradua|bacharel|t[eé]cnico|universidade|faculdade|mba/i.test(l))
      .map((l, i) => ({ id: `e${i}`, line: l })),
    certifications: [],
    languages: [],
    additional: "",
  };
}
