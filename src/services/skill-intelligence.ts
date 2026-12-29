/**
 * Skill Intelligence Engine — Matchfy Etapa 8.
 * Taxonomia centralizada de competências técnicas e comportamentais,
 * sinônimos em PT-BR e EN, relações transferíveis e extração de evidências
 * sem inventar competências nem confundir tecnologias distintas (ex.: Java vs JavaScript).
 */
import type { Profile } from "@/lib/types";

export type SkillDomain =
  | "Desenvolvimento"
  | "Dados & IA"
  | "Infraestrutura & Cloud"
  | "Suporte & Operações"
  | "Produto & Design"
  | "Negócios & Atendimento"
  | "Comportamental"
  | "Geral";

export interface SkillTaxonomyEntry {
  canonical: string;
  domain: SkillDomain;
  synonyms: string[];
  related: string[];
}

export interface ProfileEvidence {
  source: "skill" | "experience" | "certification" | "education" | "language" | "goal";
  label: string;
  text: string;
}

export interface RequirementEvaluation {
  requirement: string;
  status: "met" | "partial" | "missing" | "unknown";
  matchedCanonical?: string | undefined;
  evidence?: string | undefined;
  reason: string;
}

export const SKILL_TAXONOMY: SkillTaxonomyEntry[] = [
  {
    canonical: "JavaScript",
    domain: "Desenvolvimento",
    synonyms: ["js", "javascript", "ecmascript", "es6", "es2015", "vanilla js"],
    related: ["TypeScript", "Node.js", "React", "Vue.js"],
  },
  {
    canonical: "TypeScript",
    domain: "Desenvolvimento",
    synonyms: ["ts", "typescript"],
    related: ["JavaScript", "React", "Node.js", "Angular"],
  },
  {
    canonical: "Java",
    domain: "Desenvolvimento",
    synonyms: ["java", "jdk", "jvm", "spring boot", "spring"],
    related: ["Kotlin", "SQL", "APIs REST"],
  },
  {
    canonical: "React",
    domain: "Desenvolvimento",
    synonyms: ["react", "react.js", "reactjs", "react js", "next.js", "nextjs"],
    related: ["TypeScript", "JavaScript", "Vue.js", "Front-end"],
  },
  {
    canonical: "Node.js",
    domain: "Desenvolvimento",
    synonyms: ["node", "node.js", "nodejs", "express", "nestjs"],
    related: ["JavaScript", "TypeScript", "APIs REST"],
  },
  {
    canonical: "Python",
    domain: "Desenvolvimento",
    synonyms: ["python", "python3", "django", "fastapi", "flask"],
    related: ["SQL", "Análise de Dados", "Machine Learning"],
  },
  {
    canonical: "C#",
    domain: "Desenvolvimento",
    synonyms: ["c#", "csharp", ".net", "dotnet", "asp.net"],
    related: ["SQL", "APIs REST", "Azure"],
  },
  {
    canonical: "PostgreSQL",
    domain: "Dados & IA",
    synonyms: ["postgresql", "postgres", "psql", "bancos relacionais", "banco de dados relacional", "relational databases"],
    related: ["SQL", "MySQL", "Modelagem de Dados"],
  },
  {
    canonical: "SQL",
    domain: "Dados & IA",
    synonyms: ["sql", "mysql", "sql server", "oracle sql", "sqlite", "bancos de dados"],
    related: ["PostgreSQL", "Análise de Dados", "Power BI"],
  },
  {
    canonical: "Análise de Dados",
    domain: "Dados & IA",
    synonyms: ["analise de dados", "data analytics", "data analysis", "bi", "business intelligence", "power bi", "tableau", "looker"],
    related: ["SQL", "Excel", "Python"],
  },
  {
    canonical: "Excel",
    domain: "Dados & IA",
    synonyms: ["excel", "excel avancado", "planilhas", "google sheets", "vba", "procv"],
    related: ["Análise de Dados", "SQL"],
  },
  {
    canonical: "Cloud & AWS",
    domain: "Infraestrutura & Cloud",
    synonyms: ["aws", "amazon web services", "cloud", "nuvem", "gcp", "google cloud", "azure"],
    related: ["Docker", "Linux", "DevOps"],
  },
  {
    canonical: "Docker",
    domain: "Infraestrutura & Cloud",
    synonyms: ["docker", "containers", "conteineres", "kubernetes", "k8s"],
    related: ["Cloud & AWS", "Linux", "CI/CD"],
  },
  {
    canonical: "Help Desk",
    domain: "Suporte & Operações",
    synonyms: ["help desk", "helpdesk", "suporte n1", "suporte nivel 1", "service desk", "suporte tecnico", "technical support", "chamados"],
    related: ["Atendimento ao Cliente", "Redes", "ITIL"],
  },
  {
    canonical: "Atendimento ao Cliente",
    domain: "Negócios & Atendimento",
    synonyms: ["atendimento ao cliente", "customer service", "customer support", "suporte ao cliente", "customer success", "sac", "pos-venda"],
    related: ["Help Desk", "Comunicação", "Vendas"],
  },
  {
    canonical: "Vendas",
    domain: "Negócios & Atendimento",
    synonyms: ["vendas", "sales", "comercial", "b2b", "b2c", "prospeccao", "sdr", "bdr", "crm", "negociacao"],
    related: ["Atendimento ao Cliente", "Marketing Digital", "Comunicação"],
  },
  {
    canonical: "Marketing Digital",
    domain: "Negócios & Atendimento",
    synonyms: ["marketing digital", "digital marketing", "trafego pago", "google ads", "meta ads", "seo", "midias sociais", "social media"],
    related: ["Análise de Dados", "Vendas", "Comunicação"],
  },
  {
    canonical: "UX/UI Design",
    domain: "Produto & Design",
    synonyms: ["ux", "ui", "ux/ui", "product design", "figma", "prototipacao", "design system"],
    related: ["Gestão de Produtos", "Front-end"],
  },
  {
    canonical: "Gestão de Produtos",
    domain: "Produto & Design",
    synonyms: ["gestao de produtos", "product management", "product manager", "product owner", "po", "pm", "roadmap", "scrum", "agil", "agile"],
    related: ["UX/UI Design", "Análise de Dados", "Comunicação"],
  },
  {
    canonical: "Comunicação",
    domain: "Comportamental",
    synonyms: ["comunicacao", "communication", "apresentacao", "relacionamento interpessoal", "trabalho em equipe", "teamwork"],
    related: ["Atendimento ao Cliente", "Liderança", "Vendas"],
  },
  {
    canonical: "Inglês",
    domain: "Geral",
    synonyms: ["ingles", "english", "ingles avancado", "ingles fluente", "ingles intermediario", "english fluent"],
    related: ["Comunicação"],
  },
];

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Correspondência segura por fronteira de palavra/token.
 * Evita falsos positivos como "java" casando dentro de "javascript" ou "c" dentro de "css".
 */
export function containsWholeTerm(normalizedHaystack: string, normalizedTerm: string): boolean {
  if (!normalizedTerm) return false;
  const escaped = escapeRegex(normalizedTerm);
  const pattern = new RegExp(`(?:^|[^a-z0-9+#.])${escaped}(?:$|[^a-z0-9+#.])`, "i");
  return pattern.test(normalizedHaystack);
}

export function resolveTaxonomyEntries(text: string): SkillTaxonomyEntry[] {
  const norm = normalizeText(text);
  if (!norm) return [];
  const found: SkillTaxonomyEntry[] = [];
  for (const entry of SKILL_TAXONOMY) {
    const matches = entry.synonyms.some((syn) => containsWholeTerm(norm, normalizeText(syn)));
    if (matches) found.push(entry);
  }
  return found;
}

export function extractProfileEvidences(profile: Profile): ProfileEvidence[] {
  const evidences: ProfileEvidence[] = [];
  for (const s of profile.skills) {
    if (s.name.trim()) {
      evidences.push({ source: "skill", label: `Competência: ${s.name} (${s.level})`, text: s.name });
    }
  }
  for (const e of profile.experiences) {
    const combined = [e.role, e.company, e.description, e.responsibilities, e.achievements]
      .filter(Boolean)
      .join(" ");
    if (combined.trim()) {
      evidences.push({
        source: "experience",
        label: `Experiência: ${e.role || "Cargo"} ${e.company ? `em ${e.company}` : ""}`.trim(),
        text: combined,
      });
    }
  }
  for (const c of profile.certifications) {
    if (c.name.trim()) {
      evidences.push({ source: "certification", label: `Certificação: ${c.name}`, text: c.name });
    }
  }
  for (const ed of profile.education) {
    const combined = [ed.course, ed.degree, ed.institution].filter(Boolean).join(" ");
    if (combined.trim()) {
      evidences.push({ source: "education", label: `Formação: ${ed.course || ed.degree}`, text: combined });
    }
  }
  for (const l of profile.languages) {
    if (l.language.trim()) {
      evidences.push({
        source: "language",
        label: `Idioma: ${l.language} (${l.level})`,
        text: `${l.language} ${l.level}`,
      });
    }
  }
  const goalText = [profile.goal.targetRole, profile.goal.area, profile.goal.bio].filter(Boolean).join(" ");
  if (goalText.trim()) {
    evidences.push({ source: "goal", label: `Objetivo: ${profile.goal.targetRole || profile.goal.area}`, text: goalText });
  }
  return evidences;
}

export function evaluateRequirementWithIntelligence(
  requirement: string,
  evidences: ProfileEvidence[],
  yearsOfExperience: number,
): RequirementEvaluation {
  const reqNorm = normalizeText(requirement);
  if (!reqNorm) {
    return { requirement, status: "unknown", reason: "Requisito sem texto suficiente." };
  }

  // Regra de anos de experiência
  const yearsMatch = reqNorm.match(/(\d+)\s*\+?\s*(?:anos?|years?)/i);
  if (yearsMatch?.[1]) {
    const requiredYears = Number(yearsMatch[1]);
    if (yearsOfExperience <= 0) {
      return {
        requirement,
        status: "unknown",
        reason: "Tempo de experiência não informado no perfil.",
      };
    }
    if (yearsOfExperience >= requiredYears) {
      return {
        requirement,
        status: "met",
        evidence: `${yearsOfExperience} anos de experiência registrados no perfil`,
        reason: `Atende ao mínimo de ${requiredYears} anos.`,
      };
    }
    if (yearsOfExperience >= requiredYears * 0.7) {
      return {
        requirement,
        status: "partial",
        evidence: `${yearsOfExperience} anos registrados (vaga pede ${requiredYears})`,
        reason: "Experiência próxima ao solicitado.",
      };
    }
    return {
      requirement,
      status: "missing",
      reason: `Vaga solicita ${requiredYears} anos; perfil indica ${yearsOfExperience}.`,
    };
  }

  if (evidences.length === 0) {
    return {
      requirement,
      status: "unknown",
      reason: "Perfil ainda sem competências ou experiências registradas para validar.",
    };
  }

  const reqEntries = resolveTaxonomyEntries(requirement);
  const normalizedEvidences = evidences.map((ev) => ({
    ...ev,
    norm: normalizeText(ev.text),
    entries: resolveTaxonomyEntries(ev.text),
  }));

  // 1. Correspondência exata via taxonomia (sinônimos PT-BR/EN)
  if (reqEntries.length > 0) {
    for (const reqEntry of reqEntries) {
      const direct = normalizedEvidences.find((ev) =>
        ev.entries.some((e) => e.canonical === reqEntry.canonical),
      );
      if (direct) {
        return {
          requirement,
          status: "met",
          matchedCanonical: reqEntry.canonical,
          evidence: direct.label,
          reason: `Equivalência reconhecida para ${reqEntry.canonical}.`,
        };
      }
    }

    // 2. Correspondência parcial via competência relacionada / transferível
    for (const reqEntry of reqEntries) {
      const relatedHit = normalizedEvidences.find((ev) =>
        ev.entries.some((e) => reqEntry.related.includes(e.canonical)),
      );
      if (relatedHit) {
        const matchedRelated = relatedHit.entries.find((e) => reqEntry.related.includes(e.canonical));
        return {
          requirement,
          status: "partial",
          matchedCanonical: reqEntry.canonical,
          evidence: relatedHit.label,
          reason: `Competência transferível encontrada (${matchedRelated?.canonical ?? "relacionada"} → ${reqEntry.canonical}).`,
        };
      }
    }
  }

  // 3. Correspondência lexical segura por fronteira de palavra
  const tokens = reqNorm
    .split(/[\s/,;()]+/)
    .filter((t) => t.length > 2 && !["com", "para", "uma", "dos", "das", "que", "por", "and", "the", "with"].includes(t));

  if (tokens.length === 0) {
    const direct = normalizedEvidences.find((ev) => containsWholeTerm(ev.norm, reqNorm));
    if (direct) {
      return {
        requirement,
        status: "met",
        evidence: direct.label,
        reason: "Termo encontrado diretamente no perfil.",
      };
    }
    return { requirement, status: "missing", reason: "Não identificado no perfil." };
  }

  const combinedHaystack = normalizedEvidences.map((e) => e.norm).join(" | ");
  const hits = tokens.filter((t) => containsWholeTerm(combinedHaystack, t));
  const ratio = hits.length / tokens.length;

  if (ratio >= 0.7) {
    const bestEvidence =
      normalizedEvidences.find((ev) => hits.some((h) => containsWholeTerm(ev.norm, h)))?.label ??
      "Perfil profissional";
    return {
      requirement,
      status: "met",
      evidence: bestEvidence,
      reason: "Requisitos encontrados no perfil.",
    };
  }

  if (ratio >= 0.4 && hits.length >= 1) {
    const bestEvidence =
      normalizedEvidences.find((ev) => hits.some((h) => containsWholeTerm(ev.norm, h)))?.label ??
      "Perfil profissional";
    return {
      requirement,
      status: "partial",
      evidence: bestEvidence,
      reason: "Atendimento parcial identificado no perfil.",
    };
  }

  return { requirement, status: "missing", reason: "Competência não evidenciada no perfil." };
}