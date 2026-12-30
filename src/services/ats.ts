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
import { extractMetrics } from "../lib/evidence";
import { normalizeText } from "../lib/readability";

function periodLabel(start: string, end: string, current: boolean): string {
  const fmt = (v: string) => {
    if (!v) return "";
    const [y, m] = v.split("-");
    return m ? `${m}/${y}` : (y ?? "");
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
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [
    ...job.keywords,
    ...job.requirements.filter((r) => !/\d+\s*ano/i.test(r)),
    ...job.desirableRequirements,
  ]) {
    const term = raw.trim();
    const key = normalizeText(term);
    if (term.length < 2 || seen.has(key)) continue;
    seen.add(key);
    out.push(term);
  }
  return out;
}

/* ------------------------------------------------- correspondência de termos
 * Fase 20: sinônimos PT/EN + fronteira de palavra. "Java" NÃO casa com
 * "JavaScript", "C" não casa com "C++"/"C#", "SQL" não casa dentro de
 * "MySQL" (vira parcial via termo relacionado). Acentos são ignorados.
 */
export const SYNONYM_GROUPS: string[][] = [
  ["javascript", "js", "ecmascript"],
  ["typescript", "ts"],
  ["node.js", "nodejs", "node"],
  ["react", "reactjs", "react.js"],
  ["vue", "vuejs", "vue.js"],
  ["angular", "angularjs"],
  ["banco de dados", "database"],
  ["gestao de projetos", "project management", "gerenciamento de projetos"],
  ["atendimento ao cliente", "customer service", "suporte ao cliente"],
  ["suporte tecnico", "technical support", "help desk", "service desk"],
  ["vendas", "sales"],
  ["marketing digital", "digital marketing"],
  ["recursos humanos", "human resources", "rh", "hr"],
  ["financeiro", "finance", "financas"],
  ["contabilidade", "accounting"],
  ["logistica", "logistics"],
  ["ingles", "english"],
  ["espanhol", "spanish"],
  ["comunicacao", "communication"],
  ["lideranca", "leadership"],
  ["trabalho em equipe", "teamwork", "team work"],
  ["resolucao de problemas", "problem solving"],
  ["gestao de tempo", "time management"],
  ["analise de dados", "data analysis", "data analytics"],
  ["ciencia de dados", "data science"],
  ["aprendizado de maquina", "machine learning", "ml"],
  ["inteligencia artificial", "artificial intelligence", "ia", "ai"],
  ["computacao em nuvem", "cloud computing"],
  ["testes automatizados", "automated testing", "test automation"],
  ["controle de versao", "version control"],
  ["metodologias ageis", "agile methodologies"],
  ["experiencia do usuario", "user experience", "ux"],
  ["interface do usuario", "user interface", "ui"],
  ["planilhas", "spreadsheets"],
  ["microsoft office", "pacote office", "office"],
  ["gestao de estoque", "inventory management"],
  ["contas a pagar", "accounts payable"],
  ["contas a receber", "accounts receivable"],
  ["folha de pagamento", "payroll"],
  ["recrutamento", "recruiting", "recruitment"],
  ["treinamento", "training"],
  ["qualidade", "quality"],
  ["seguranca da informacao", "information security", "ciberseguranca", "cybersecurity"],
];

/** Termos relacionados: contam como parcial, nunca como presença exata. */
const RELATED: Record<string, string[]> = {
  sql: ["mysql", "postgresql", "postgres", "sqlite", "sql server", "mariadb", "oracle"],
  react: ["react native", "next.js", "nextjs"],
  java: ["spring", "spring boot", "kotlin"],
  python: ["django", "flask", "fastapi", "pandas"],
  javascript: ["react", "vue", "angular", "node.js", "typescript"],
  "banco de dados": ["mysql", "postgresql", "mongodb", "sql", "sqlite"],
  excel: ["planilhas", "google sheets", "libreoffice"],
  aws: ["amazon web services", "ec2", "s3", "lambda"],
  azure: ["microsoft azure"],
  gcp: ["google cloud"],
  docker: ["containers", "kubernetes"],
  git: ["github", "gitlab", "bitbucket"],
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Regex de fronteira: plural simples permitido; letras/dígitos/+/# colados, não. */
function boundaryRe(normalizedTerm: string): RegExp {
  const body = escapeRe(normalizedTerm).replace(/\s+/g, "\\s+");
  // Termos terminados em +/# (C++, C#) aceitam dígito de versão (C++17).
  const tail = /[+#]$/.test(normalizedTerm) ? "(?![a-z+#])" : "(?:e?s)?(?![a-z0-9+#.])";
  return new RegExp(`(?<![a-z0-9+#.])${body}${tail}`);
}

export function termInText(term: string, normalizedText: string): boolean {
  const t = normalizeText(term);
  if (!t) return false;
  return boundaryRe(t).test(normalizedText);
}

/** Variantes aceitas como o mesmo termo (o próprio + sinônimos PT/EN). */
export function termVariants(term: string): string[] {
  const t = normalizeText(term);
  const group = SYNONYM_GROUPS.find((g) => g.includes(t));
  return group ? Array.from(new Set([t, ...group])) : [t];
}

export type TermStatus = "present" | "partial" | "absent";
export interface TermMatch {
  status: TermStatus;
  /** Variante que casou (ex.: vaga pede "database", currículo tem "banco de dados"). */
  matchedVariant: string | null;
  explanation: string;
}

export function matchTerm(term: string, text: string): TermMatch {
  const normalized = normalizeText(text);
  for (const variant of termVariants(term)) {
    if (termInText(variant, normalized)) {
      return {
        status: "present",
        matchedVariant: variant,
        explanation:
          variant === normalizeText(term)
            ? `"${term}" aparece no currículo.`
            : `"${term}" aparece como sinônimo "${variant}".`,
      };
    }
  }
  const related = RELATED[normalizeText(term)] ?? [];
  const relatedHit = related.find((r) => termInText(r, normalized));
  if (relatedHit) {
    return {
      status: "partial",
      matchedVariant: relatedHit,
      explanation: `"${term}" não aparece; há termo relacionado "${relatedHit}" (conta parcial).`,
    };
  }
  // Requisito em frase: parcial se ao menos metade das palavras relevantes aparece.
  const words = normalizeText(term)
    .split(/[^a-z0-9+#.]+/)
    .filter((w) => w.length > 3);
  if (words.length >= 2) {
    const hits = words.filter((w) => termInText(w, normalized));
    if (hits.length >= Math.ceil(words.length / 2)) {
      return {
        status: "partial",
        matchedVariant: hits.join(", "),
        explanation: `"${term}" aparece parcialmente (${hits.join(", ")}).`,
      };
    }
  }
  return {
    status: "absent",
    matchedVariant: null,
    explanation: `"${term}" não aparece no currículo.`,
  };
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
  const jobText = keywords.join(" · ");

  // Prioriza competências que aparecem na vaga (sem adicionar nada novo).
  // matchTerm evita falso positivo tipo Java dentro de JavaScript.
  const skills = [...source.skills].sort((a, b) => {
    const av = matchTerm(a, jobText).status === "present" ? 0 : 1;
    const bv = matchTerm(b, jobText).status === "present" ? 0 : 1;
    return av - bv;
  });

  // Prioriza experiências mais aderentes
  const relevance = (text: string) =>
    keywords.filter((k) => matchTerm(k, text).status !== "absent").length;
  const experiences = [...source.experiences].sort(
    (a, b) =>
      relevance(`${b.role} ${b.company} ${b.bullets.join(" ")}`) -
      relevance(`${a.role} ${a.company} ${a.bullets.join(" ")}`),
  );

  const years = profile.goal.yearsOfExperience || estimateYears(profile);
  const owned = match.matched.filter((r) => !/\d+\s*ano/i.test(r));
  const summaryBase = source.summary?.trim();
  const summary = summaryBase
    ? `${summaryBase}${owned.length ? ` Foco atual: ${owned.slice(0, 5).join(", ")}.` : ""}`
    : `${profile.goal.seniority ? `Profissional ${profile.goal.seniority.toLowerCase()} ` : "Profissional "}${
        profile.goal.targetRole ? `em ${profile.goal.targetRole}` : ""
      }${years ? ` com ${years} anos de experiência` : ""}${
        owned.length ? `, atuando com ${owned.slice(0, 5).join(", ")}` : ""
      }.`;

  const recommendations: string[] = [];
  match.missing
    .slice(0, 4)
    .forEach((m) =>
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

export interface AtsCategory {
  key: string;
  label: string;
  score: number;
  /** Peso na nota final (soma = 1). */
  weight: number;
  explanation: string;
  evidence: string[];
}

export interface AtsAnalysis {
  total: number;
  label: string;
  categories: AtsCategory[];
  recommendations: string[];
  keywords: { found: string[]; partial: string[]; missing: string[] };
  /** true quando não há vaga de referência (dimensão de palavras-chave é interna). */
  withoutJob: boolean;
}

const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * Score ATS explicável (fase 20): cada dimensão mostra peso, explicação e
 * evidências. Sem vaga, nada de nota inventada: a dimensão de palavras-chave
 * mede aderência interna (competências citadas nas experiências/resumo).
 */
export function analyzeAts(content: ResumeContent, job?: Job): AtsAnalysis {
  const text = [
    content.headline,
    content.summary,
    content.skills.join(" · "),
    content.experiences.map((e) => `${e.role} ${e.company} ${e.bullets.join(" ")}`).join(" "),
    content.education.map((e) => e.line).join(" "),
    content.certifications.join(" "),
    content.languages.join(" "),
    content.additional,
  ].join("\n");

  const keywords = job ? extractKeywords(job) : [];
  const matches = keywords.map((k) => ({ term: k, ...matchTerm(k, text) }));
  const found = matches.filter((m) => m.status === "present").map((m) => m.term);
  const partial = matches.filter((m) => m.status === "partial").map((m) => m.term);
  const missing = matches.filter((m) => m.status === "absent").map((m) => m.term);

  let keywordScore: number;
  let keywordEvidence: string[];
  let keywordExplanation: string;
  if (job && keywords.length) {
    keywordScore = clampScore(((found.length + partial.length * 0.5) / keywords.length) * 100);
    keywordEvidence = matches.map((m) => m.explanation);
    keywordExplanation = `${found.length} de ${keywords.length} termos da vaga presentes (parciais valem metade; sinônimos PT/EN contam, Java ≠ JavaScript).`;
  } else {
    const body = `${content.summary} ${content.experiences.flatMap((e) => e.bullets).join(" ")}`;
    const cited = content.skills.filter((s) => matchTerm(s, body).status === "present");
    keywordScore = content.skills.length
      ? clampScore((cited.length / content.skills.length) * 100)
      : 0;
    keywordEvidence = content.skills.map(
      (s) =>
        `"${s}" ${cited.includes(s) ? "é citada nas experiências/resumo" : "só está na lista de competências"}.`,
    );
    keywordExplanation =
      "Sem vaga de referência: mede quantas competências listadas são evidenciadas no resumo/experiências. Selecione uma vaga para medir palavras-chave reais.";
  }

  const bullets = content.experiences.flatMap((e) => e.bullets.filter((b) => b.trim()));
  const expsWithBullets = content.experiences.filter(
    (e) => e.bullets.filter((b) => b.trim()).length >= 2,
  ).length;
  const expsWithPeriod = content.experiences.filter((e) =>
    /\d{4}|atual|present/i.test(e.period),
  ).length;
  const experienceScore = content.experiences.length
    ? clampScore(
        (expsWithBullets / content.experiences.length) * 55 +
          (expsWithPeriod / content.experiences.length) * 25 +
          Math.min(20, bullets.length * 2.5),
      )
    : 0;

  const skillCount = content.skills.filter(Boolean).length;
  const skillsScore =
    skillCount === 0
      ? 0
      : skillCount <= 12
        ? clampScore(40 + skillCount * 5)
        : clampScore(100 - (skillCount - 12) * 3);

  const hasEmail = /[\w.+-]+@[\w-]+\.[\w.]+/.test(content.contact);
  const hasPhone = /(?:\(\d{2}\)|\d{2})[\s.-]?\d{4,5}[\s.-]?\d{4}/.test(content.contact);
  const structureChecks: [boolean, string][] = [
    [Boolean(content.fullName.trim()), "nome"],
    [hasEmail, "e-mail reconhecível"],
    [hasPhone, "telefone reconhecível"],
    [content.summary.trim().length >= 60, "resumo com ao menos 2 frases"],
    [content.education.length > 0, "formação"],
    [content.languages.length > 0, "idiomas"],
    [content.certifications.length > 0, "certificações"],
  ];
  const structureScore = clampScore(
    (structureChecks.filter(([ok]) => ok).length / structureChecks.length) * 100,
  );

  const quantified = bullets.filter((b) => extractMetrics(b).length > 0).length;
  const evidenceScore = bullets.length ? clampScore((quantified / bullets.length) * 100) : 0;

  const categories: AtsCategory[] = [
    {
      key: "keywords",
      label: job ? "Palavras-chave da vaga" : "Competências evidenciadas",
      score: keywordScore,
      weight: 0.3,
      explanation: keywordExplanation,
      evidence: keywordEvidence,
    },
    {
      key: "experience",
      label: "Experiência descrita",
      score: experienceScore,
      weight: 0.22,
      explanation:
        "Experiências com ao menos 2 bullets e período com ano são legíveis para o ATS calcular tempo e relevância.",
      evidence: [
        `${expsWithBullets}/${content.experiences.length} experiência(s) com 2+ bullets`,
        `${expsWithPeriod}/${content.experiences.length} com período datado`,
        `${bullets.length} bullet(s) no total`,
      ],
    },
    {
      key: "skills",
      label: "Competências",
      score: skillsScore,
      weight: 0.18,
      explanation:
        "Faixa ideal de 8–12 competências reais; lista excessiva parece enchimento de palavras-chave.",
      evidence: [`${skillCount} competência(s) listada(s)`],
    },
    {
      key: "structure",
      label: "Estrutura e contato",
      score: structureScore,
      weight: 0.18,
      explanation: "Itens que o parser procura no topo e nas seções padrão.",
      evidence: structureChecks.map(([ok, label]) => `${ok ? "✓" : "✗"} ${label}`),
    },
    {
      key: "evidence",
      label: "Resultados quantificados",
      score: evidenceScore,
      weight: 0.12,
      explanation:
        "Fração dos bullets com métrica real (%, R$, volume, prazo). Nunca invente números — confirme cada um na revisão de evidências.",
      evidence: [`${quantified}/${bullets.length} bullet(s) com métrica`],
    },
  ];

  const total = clampScore(categories.reduce((acc, c) => acc + c.score * c.weight, 0));

  const recommendations: string[] = [];
  missing
    .slice(0, 3)
    .forEach((k) =>
      recommendations.push(
        `"${k}" não aparece. Inclua somente se tiver experiência real com isso.`,
      ),
    );
  partial
    .slice(0, 2)
    .forEach((k) =>
      recommendations.push(
        `"${k}" aparece só parcialmente — use o termo exato da vaga onde ele já for verdade.`,
      ),
    );
  if (!hasEmail || !hasPhone)
    recommendations.push("Inclua e-mail e telefone em texto puro na linha de contato.");
  if (content.summary.trim().length < 60)
    recommendations.push("Escreva um resumo profissional com pelo menos 2 frases objetivas.");
  if (skillCount < 8)
    recommendations.push("Liste mais competências reais relevantes (meta: 8–12).");
  if (skillCount > 16)
    recommendations.push("Reduza a lista de competências para as mais relevantes da vaga.");
  if (bullets.length && quantified === 0)
    recommendations.push(
      "Adicione resultados quantitativos reais (%, R$, prazos, volumes) que você possa comprovar.",
    );
  if (content.experiences.some((e) => e.bullets.filter((b) => b.trim()).length < 2))
    recommendations.push("Descreva pelo menos 2 entregas reais por experiência.");

  return {
    total,
    label: atsLabel(total),
    categories,
    recommendations,
    keywords: { found, partial, missing },
    withoutJob: !job,
  };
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
  mode?: Resume["mode"];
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
    ...(params.mode ? { mode: params.mode } : {}),
    createdAt: now,
    updatedAt: now,
  };
}
