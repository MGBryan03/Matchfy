/**
 * Camada de serviço ATS.
 * Geração de currículo, extração de keywords, score ATS e recomendações.
 * Implementação local determinística — pronta para ser trocada por uma API de IA.
 *
 * REGRA FUNDAMENTAL: nunca inventar experiências, empresas, formações,
 * certificações, resultados ou competências que o usuário não informou.
 */
import type { Job, MatchResult, Profile, Resume, ResumeContent } from "../lib/types";
import { uid } from "../lib/profile-utils";
import { calculateMatch, estimateYears } from "./matching";

function periodLabel(start: string, end: string, current: boolean): string {
  const fmt = (v: string) => {
    if (!v) return "";
    const [y, m] = v.split("-");
    return m ? `${m}/${y}` : y ?? "";
  };
  return `${fmt(start)} — ${current ? "Atual" : fmt(end) || "—"}`;
}

function toBullets(text: string): string[] {
  return text
    .split(/\n|•|;/)
    .map((t) => t.trim().replace(/^[-–*]\s*/, ""))
    .filter((t) => t.length > 2);
}

export function extractKeywords(job: Job): string[] {
  const set = new Set<string>([
    ...job.keywords,
    ...job.requirements.filter((r) => !/\d+\s*ano/i.test(r)),
    ...job.desirableRequirements,
  ]);
  return Array.from(set);
}

export function buildBaseResume(profile: Profile): ResumeContent {
  const contact = [
    profile.personal.email,
    profile.personal.phone,
    [profile.personal.city, profile.personal.state, profile.personal.country]
      .filter(Boolean)
      .join(", "),
    profile.personal.linkedin,
    profile.personal.github,
    profile.personal.portfolio,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    fullName: profile.personal.fullName || "Seu nome",
    headline: profile.personal.headline || profile.goal.targetRole || "",
    contact,
    summary: profile.goal.bio,
    skills: profile.skills.map((s) => s.name),
    experiences: profile.experiences.map((e) => ({
      id: e.id,
      company: e.company,
      role: e.role,
      period: periodLabel(e.startDate, e.endDate, e.current),
      bullets: [
        ...toBullets(e.responsibilities),
        ...toBullets(e.achievements),
        ...(toBullets(e.responsibilities).length + toBullets(e.achievements).length === 0
          ? toBullets(e.description)
          : []),
      ],
    })),
    education: profile.education.map((e) => ({
      id: e.id,
      line: `${e.degree ? `${e.degree} em ` : ""}${e.course} — ${e.institution} (${periodLabel(
        e.startDate,
        e.endDate,
        e.current,
      )})`,
    })),
    certifications: profile.certifications.map((c) =>
      [c.name, c.institution, c.date].filter(Boolean).join(" — "),
    ),
    languages: profile.languages.map((l) => `${l.language} — ${l.level}`),
    additional: "",
  };
}

/**
 * Gera uma versão do currículo adaptada para uma vaga.
 * Apenas reorganiza, prioriza e adapta a linguagem dos dados reais do usuário.
 */
export function generateAtsResume(
  profile: Profile,
  job: Job,
  base?: ResumeContent,
): { content: ResumeContent; recommendations: string[]; match: MatchResult } {
  const source = base ?? buildBaseResume(profile);
  const match = calculateMatch(profile, job);
  const keywords = extractKeywords(job);
  const lowerKeywords = keywords.map((k) => k.toLowerCase());

  // Prioriza competências que aparecem na vaga (sem adicionar nada novo)
  const skills = [...source.skills].sort((a, b) => {
    const av = lowerKeywords.includes(a.toLowerCase()) ? 0 : 1;
    const bv = lowerKeywords.includes(b.toLowerCase()) ? 0 : 1;
    return av - bv;
  });

  // Prioriza experiências mais aderentes
  const relevance = (text: string) =>
    lowerKeywords.filter((k) => text.toLowerCase().includes(k)).length;
  const experiences = [...source.experiences].sort(
    (a, b) =>
      relevance(`${b.role} ${b.company} ${b.bullets.join(" ")}`) -
      relevance(`${a.role} ${a.company} ${a.bullets.join(" ")}`),
  );

  const years = profile.goal.yearsOfExperience || estimateYears(profile);
  const owned = match.matched.filter((r) => !/\d+\s*ano/i.test(r));
  const summaryBase = source.summary?.trim();
  const summary = summaryBase
    ? `${summaryBase}${
        owned.length ? ` Foco atual: ${owned.slice(0, 5).join(", ")}.` : ""
      }`
    : `${profile.goal.seniority ? `Profissional ${profile.goal.seniority.toLowerCase()} ` : "Profissional "}${
        profile.goal.targetRole ? `em ${profile.goal.targetRole}` : ""
      }${years ? ` com ${years} anos de experiência` : ""}${
        owned.length ? `, atuando com ${owned.slice(0, 5).join(", ")}` : ""
      }.`;

  const recommendations: string[] = [];
  match.missing.slice(0, 4).forEach((m) =>
    recommendations.push(
      `Você não informou experiência com "${m}". Adicione somente se realmente possuir.`,
    ),
  );
  if (owned[0]) recommendations.push(`Destaque sua experiência com ${owned[0]} logo no resumo.`);
  const hasNumbers = experiences.some((e) => e.bullets.some((b) => /\d/.test(b)));
  if (!hasNumbers)
    recommendations.push("Reforce resultados quantitativos (%, R$, prazos) nas experiências.");
  if (experiences.some((e) => e.bullets.length < 2))
    recommendations.push("Descreva pelo menos 2 bullet points por experiência.");
  recommendations.push(
    `Utilize a terminologia da vaga: ${keywords.slice(0, 5).join(", ")} — quando corresponder à sua realidade.`,
  );

  return {
    content: { ...source, summary, skills, experiences },
    recommendations,
    match,
  };
}

export interface AtsAnalysis {
  total: number;
  label: string;
  categories: { label: string; score: number }[];
  recommendations: string[];
}

export function analyzeAts(content: ResumeContent, job?: Job): AtsAnalysis {
  const text = [
    content.summary,
    content.skills.join(" "),
    content.experiences.map((e) => `${e.role} ${e.company} ${e.bullets.join(" ")}`).join(" "),
    content.education.map((e) => e.line).join(" "),
    content.certifications.join(" "),
    content.languages.join(" "),
    content.additional,
  ]
    .join(" ")
    .toLowerCase();

  const keywords = job ? extractKeywords(job) : [];
  const found = keywords.filter((k) => text.includes(k.toLowerCase()));
  const keywordScore = keywords.length ? Math.round((found.length / keywords.length) * 100) : 70;

  const bulletCount = content.experiences.reduce((acc, e) => acc + e.bullets.length, 0);
  const experienceScore = Math.min(
    100,
    Math.round(
      (content.experiences.length ? 55 : 0) + Math.min(45, bulletCount * 7),
    ),
  );

  const skillsScore = Math.min(100, Math.round(content.skills.length * 9));

  let structure = 40;
  if (content.fullName) structure += 10;
  if (content.contact) structure += 12;
  if (content.summary.length > 60) structure += 12;
  if (content.education.length) structure += 10;
  if (content.languages.length) structure += 8;
  if (content.certifications.length) structure += 8;
  const structureScore = Math.min(100, structure);

  const quantified = content.experiences.filter((e) => e.bullets.some((b) => /\d/.test(b))).length;
  const relevanceScore = Math.min(
    100,
    Math.round(
      keywordScore * 0.6 +
        (content.experiences.length ? (quantified / content.experiences.length) * 40 : 0),
    ),
  );

  const categories = [
    { label: "Palavras-chave", score: keywordScore, weight: 0.3 },
    { label: "Experiência", score: experienceScore, weight: 0.22 },
    { label: "Competências", score: skillsScore, weight: 0.18 },
    { label: "Estrutura", score: structureScore, weight: 0.18 },
    { label: "Relevância", score: relevanceScore, weight: 0.12 },
  ];

  const total = Math.round(categories.reduce((acc, c) => acc + c.score * c.weight, 0));

  const recommendations: string[] = [];
  const missingKeywords = keywords.filter((k) => !found.includes(k));
  missingKeywords.slice(0, 3).forEach((k) =>
    recommendations.push(`Inclua a palavra-chave "${k}" caso tenha experiência real com ela.`),
  );
  if (content.summary.length < 60)
    recommendations.push("Escreva um resumo profissional com pelo menos 2 frases objetivas.");
  if (skillsScore < 80)
    recommendations.push("Liste mais competências reais relevantes para a vaga.");
  if (quantified < content.experiences.length)
    recommendations.push("Adicione resultados quantitativos nas experiências profissionais.");
  if (!content.contact)
    recommendations.push("Adicione informações de contato no topo do currículo.");

  return { total, label: atsLabel(total), categories: categories.map(({ label, score }) => ({ label, score })), recommendations };
}

export function atsLabel(score: number): string {
  if (score >= 90) return "Excelente compatibilidade ATS";
  if (score >= 75) return "Boa compatibilidade ATS";
  if (score >= 60) return "Compatibilidade ATS moderada";
  return "Baixa compatibilidade ATS";
}

export function createResume(params: {
  name: string;
  content: ResumeContent;
  job?: Job;
  companyName?: string;
  baseResumeId?: string;
}): Resume {
  const now = new Date().toISOString();
  return {
    id: uid("resume"),
    name: params.name,
    baseResumeId: params.baseResumeId,
    jobId: params.job?.id,
    jobTitle: params.job?.title,
    companyName: params.companyName,
    atsScore: analyzeAts(params.content, params.job).total,
    content: params.content,
    status: "Rascunho",
    createdAt: now,
    updatedAt: now,
  };
}

/** Extração simulada de currículo importado (PDF/DOCX). */
export async function parseImportedResume(fileName: string): Promise<{
  fullName: string;
  email: string;
  phone: string;
  summary: string;
  skills: string[];
  experiences: { company: string; role: string; period: string }[];
  education: string[];
}> {
  await new Promise((r) => setTimeout(r, 1400));
  return {
    fullName: fileName.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
    email: "",
    phone: "",
    summary: "",
    skills: [],
    experiences: [],
    education: [],
  };
}
