/**
 * Motor de legibilidade ATS (fase 19): simula o que um sistema de triagem
 * extrai do currículo em texto puro e compara com o conteúdo esperado.
 *
 * Determinístico e explicável: detecta seções (PT/EN), contatos
 * (e-mail/telefone/LinkedIn/GitHub), ordem das seções e cobertura dos campos
 * do conteúdo original. Não usa IA e não inventa dados — só mede extração.
 */
import type { ResumeContent } from "./types";
import {
  getTemplate,
  resumeSections,
  resumeToText,
  type ResumeSectionKey,
  type ResumeTemplate,
} from "./resume-export";

export interface ExtractedContacts {
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  github: string | null;
  portfolio: string | null;
}

export interface ExtractedSection {
  key: ResumeSectionKey | "header";
  title: string;
  /** Posição (linha) onde o título foi encontrado. */
  lineIndex: number;
  lines: string[];
}

export interface ReadabilityIssue {
  id: string;
  severity: "alta" | "media" | "baixa";
  message: string;
  fix: string;
}

export interface SectionCoverage {
  key: ResumeSectionKey;
  title: string;
  expected: boolean;
  extracted: boolean;
  /** 0–100: fração das linhas esperadas encontradas no texto extraído. */
  coverage: number;
}

export interface ReadabilityReport {
  /** 0–100, média ponderada explicável das dimensões abaixo. */
  score: number;
  dimensions: { key: string; label: string; score: number; weight: number; explanation: string }[];
  contacts: ExtractedContacts;
  sectionsFound: (ResumeSectionKey | "header")[];
  coverage: SectionCoverage[];
  issues: ReadabilityIssue[];
  /** Texto puro que um ATS enxergaria (o mesmo do export TXT). */
  extractedText: string;
}

const HEADINGS: Record<ResumeSectionKey, string[]> = {
  summary: [
    "resumo profissional",
    "resumo",
    "perfil profissional",
    "objetivo",
    "sobre",
    "professional summary",
    "summary",
    "profile",
    "objective",
  ],
  skills: [
    "competencias",
    "competências",
    "habilidades",
    "conhecimentos",
    "tecnologias",
    "ferramentas",
    "skills",
    "technical skills",
    "core competencies",
  ],
  experiences: [
    "experiencia profissional",
    "experiência profissional",
    "experiencia",
    "experiência",
    "historico profissional",
    "professional experience",
    "experience",
    "work experience",
    "employment history",
  ],
  education: [
    "formacao academica",
    "formação acadêmica",
    "formacao",
    "formação",
    "escolaridade",
    "educacao",
    "educação",
    "education",
    "academic background",
  ],
  certifications: [
    "certificacoes",
    "certificações",
    "certificados",
    "cursos",
    "certifications",
    "certificates",
    "courses",
  ],
  languages: ["idiomas", "linguas", "línguas", "languages"],
  additional: [
    "informacoes adicionais",
    "informações adicionais",
    "adicional",
    "additional information",
    "additional",
  ],
};

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const HEADING_LOOKUP = new Map<string, ResumeSectionKey>();
for (const [key, titles] of Object.entries(HEADINGS) as [ResumeSectionKey, string[]][]) {
  for (const title of titles) HEADING_LOOKUP.set(normalizeText(title), key);
}

/** Extrai contatos de texto puro, como um parser ATS faria. */
export function extractContacts(text: string): ExtractedContacts {
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? null;
  // Telefone BR/internacional: +55 (11) 96029-2454, (11) 96029-2454, 11 96029-2454…
  const phone =
    text
      .match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2}\)|\d{2})[\s.-]?\d{4,5}[\s.-]?\d{4}/)?.[0]
      ?.trim() ?? null;
  const url = (re: RegExp) => text.match(re)?.[0]?.replace(/[.,;]+$/, "") ?? null;
  return {
    email,
    phone,
    linkedin: url(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s|·,]+/i),
    github: url(/(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|·,]+/i),
    portfolio: url(/(?:https?:\/\/)[^\s|·,]+/i),
  };
}

/** Divide texto puro em seções pelos títulos reconhecidos (PT/EN). */
export function extractSections(text: string): ExtractedSection[] {
  const lines = text.split(/\r?\n/);
  const sections: ExtractedSection[] = [
    { key: "header", title: "Cabeçalho", lineIndex: 0, lines: [] },
  ];
  lines.forEach((raw, i) => {
    const line = raw.trim();
    const key =
      line.length <= 48 ? HEADING_LOOKUP.get(normalizeText(line.replace(/[:：]$/, ""))) : undefined;
    if (key) {
      sections.push({ key, title: line, lineIndex: i, lines: [] });
    } else if (line) {
      sections[sections.length - 1]!.lines.push(line);
    }
  });
  return sections;
}

const EXPECTED_ORDER: ResumeSectionKey[] = [
  "summary",
  "skills",
  "experiences",
  "education",
  "certifications",
  "languages",
  "additional",
];

/**
 * Compara o conteúdo estruturado com o que seria extraído do texto puro.
 * `text` permite analisar um TXT/PDF já extraído; sem ele, usa o export TXT
 * do próprio conteúdo (round-trip: prova que o arquivo gerado é legível).
 */
export function analyzeReadability(
  content: ResumeContent,
  opts: { text?: string; template?: ResumeTemplate } = {},
): ReadabilityReport {
  const template =
    opts.template ?? getTemplate(content.language === "en" ? "international" : "ats");
  const extractedText = opts.text ?? resumeToText(content, template);
  const extracted = extractSections(extractedText);
  const contacts = extractContacts(extractedText);
  const normalizedAll = normalizeText(extractedText);
  const issues: ReadabilityIssue[] = [];

  // Cobertura por seção: linhas esperadas presentes no texto extraído.
  const expected = resumeSections(content, template);
  const coverage: SectionCoverage[] = EXPECTED_ORDER.map((key) => {
    const exp = expected.find((s) => s.key === key);
    const found = extracted.some((s) => s.key === key);
    if (!exp)
      return { key, title: key, expected: false, extracted: found, coverage: found ? 100 : 0 };
    const hits = exp.lines.filter((l) => normalizedAll.includes(normalizeText(l.text))).length;
    return {
      key,
      title: exp.title,
      expected: true,
      extracted: found,
      coverage: exp.lines.length ? Math.round((hits / exp.lines.length) * 100) : 100,
    };
  });
  const expectedCoverage = coverage.filter((c) => c.expected);
  const coverageScore = expectedCoverage.length
    ? Math.round(expectedCoverage.reduce((a, c) => a + c.coverage, 0) / expectedCoverage.length)
    : 0;
  for (const c of expectedCoverage) {
    if (!c.extracted)
      issues.push({
        id: `missing-section-${c.key}`,
        severity: "alta",
        message: `A seção "${c.title}" não foi reconhecida na extração de texto.`,
        fix: 'Use um título de seção padrão (ex.: "Experiência profissional") em linha própria.',
      });
    else if (c.coverage < 100)
      issues.push({
        id: `partial-section-${c.key}`,
        severity: "media",
        message: `Só ${c.coverage}% das linhas de "${c.title}" foram encontradas no texto extraído.`,
        fix: "Evite símbolos/caixas de texto; mantenha o conteúdo em texto corrido de uma coluna.",
      });
  }

  // Contatos
  const contactChecks: [keyof ExtractedContacts, string, "alta" | "media"][] = [
    ["email", "e-mail", "alta"],
    ["phone", "telefone", "alta"],
    ["linkedin", "LinkedIn", "media"],
  ];
  let contactScore = 0;
  for (const [field, label, severity] of contactChecks) {
    if (contacts[field]) contactScore += field === "linkedin" ? 20 : 40;
    else
      issues.push({
        id: `missing-${field}`,
        severity,
        message: `Nenhum ${label} reconhecível no topo do currículo.`,
        fix: `Inclua ${label} em texto puro na linha de contato (sem ícone ou imagem).`,
      });
  }

  // Ordem: seções reconhecidas devem seguir uma ordem lógica (resumo antes
  // de experiência, experiência antes de formação etc.). Skills pode vir
  // antes ou depois da experiência (modelos ATS/recrutador) sem penalidade.
  const orderRank: Record<string, number> = {
    summary: 0,
    skills: 1,
    experiences: 1,
    education: 2,
    certifications: 3,
    languages: 4,
    additional: 5,
  };
  const foundKeys = extracted
    .map((s) => s.key)
    .filter((k): k is ResumeSectionKey => k !== "header");
  let inversions = 0;
  for (let i = 1; i < foundKeys.length; i++) {
    if ((orderRank[foundKeys[i]!] ?? 9) < (orderRank[foundKeys[i - 1]!] ?? 9)) inversions++;
  }
  const orderScore = Math.max(0, 100 - inversions * 34);
  if (inversions > 0)
    issues.push({
      id: "section-order",
      severity: "media",
      message: "As seções estão fora da ordem esperada por leitores ATS.",
      fix: "Ordem recomendada: Resumo → Competências/Experiência → Formação → Certificações → Idiomas.",
    });

  // Estrutura mínima
  const hasName =
    Boolean(content.fullName.trim()) &&
    normalizeText(extractedText).includes(normalizeText(content.fullName));
  const structureChecks = [
    hasName,
    Boolean(content.headline.trim()),
    content.experiences.length > 0,
    content.education.length > 0,
    content.skills.length >= 3,
  ];
  const structureScore = Math.round(
    (structureChecks.filter(Boolean).length / structureChecks.length) * 100,
  );
  if (!hasName)
    issues.push({
      id: "missing-name",
      severity: "alta",
      message: "Nome não encontrado no texto extraído.",
      fix: "Coloque seu nome completo como primeira linha, em texto.",
    });
  if (content.experiences.some((e) => !e.period.trim()))
    issues.push({
      id: "missing-period",
      severity: "media",
      message: "Há experiência sem período — ATS usam datas para calcular tempo de experiência.",
      fix: 'Informe período no formato MM/AAAA — MM/AAAA (ou "Atual").',
    });
  const longLines = extractedText.split("\n").filter((l) => l.length > 220).length;
  if (longLines > 0)
    issues.push({
      id: "long-lines",
      severity: "baixa",
      message: `${longLines} linha(s) muito longas dificultam a leitura automática e humana.`,
      fix: "Divida descrições longas em bullets curtos, um resultado por linha.",
    });

  const dimensions = [
    {
      key: "coverage",
      label: "Extração de conteúdo",
      score: coverageScore,
      weight: 0.4,
      explanation: "Percentual das linhas do currículo encontradas no texto puro extraído.",
    },
    {
      key: "contacts",
      label: "Contatos reconhecíveis",
      score: contactScore,
      weight: 0.25,
      explanation: "E-mail (40), telefone (40) e LinkedIn (20) detectados por padrão de texto.",
    },
    {
      key: "order",
      label: "Ordem das seções",
      score: orderScore,
      weight: 0.15,
      explanation: "Seções na ordem lógica esperada por sistemas de triagem.",
    },
    {
      key: "structure",
      label: "Estrutura mínima",
      score: structureScore,
      weight: 0.2,
      explanation: "Nome, cargo, experiência, formação e ao menos 3 competências presentes.",
    },
  ];
  const score = Math.round(dimensions.reduce((a, d) => a + d.score * d.weight, 0));

  return {
    score,
    dimensions,
    contacts,
    sectionsFound: extracted.map((s) => s.key),
    coverage,
    issues,
    extractedText,
  };
}
