/**
 * Matchmaking 2.0 — Motor híbrido centralizado e versionado (Matchfy Etapa 8).
 * Combina regras determinísticas, normalização textual, taxonomia de competências
 * (Skill Intelligence Engine), sinônimos PT-BR/EN, competências transferíveis,
 * tratamento separado de restrições obrigatórias e cache por versão.
 *
 * Importante: compatibilidade NÃO é probabilidade de contratação.
 */
import type { Job, MatchResult, Profile, Seniority } from "../lib/types";
import { jobs as allJobs } from "../lib/mock-data";
import {
  containsWholeTerm,
  evaluateRequirementWithIntelligence,
  extractProfileEvidences,
  normalizeText,
} from "./skill-intelligence";

export const MATCH_ALGORITHM_VERSION = "2.0.0";

export interface MatchWeights {
  required: number;
  experience: number;
  seniority: number;
  roleArea: number;
  desirable: number;
  location: number;
  modality: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  required: 0.36,
  experience: 0.16,
  seniority: 0.12,
  roleArea: 0.12,
  desirable: 0.1,
  location: 0.07,
  modality: 0.07,
};

const seniorityRank: Record<Seniority, number> = {
  Estágio: 0,
  Júnior: 1,
  Pleno: 2,
  Sênior: 3,
  Especialista: 4,
  Liderança: 4,
};

const LICENSE_PATTERNS: { code: string; label: string; regex: RegExp }[] = [
  { code: "crm", label: "Registro CRM ativo", regex: /\bcrm\b/i },
  { code: "oab", label: "Registro OAB ativo", regex: /\boab\b/i },
  { code: "crea", label: "Registro CREA ativo", regex: /\bcrea\b/i },
  { code: "crc", label: "Registro CRC ativo", regex: /\bcrc\b/i },
  { code: "coren", label: "Registro COREN ativo", regex: /\bcoren\b/i },
  { code: "crf", label: "Registro CRF ativo", regex: /\bcrf\b/i },
  { code: "cnh", label: "CNH válida", regex: /\bcnh\b/i },
];

const matchCache = new Map<string, MatchResult>();
const MAX_CACHE_SIZE = 2000;

function profileFingerprint(profile: Profile): string {
  return [
    profile.goal.targetRole,
    profile.goal.area,
    profile.goal.seniority,
    profile.goal.workModel,
    profile.goal.yearsOfExperience,
    profile.personal.city,
    profile.personal.state,
    profile.personal.country,
    profile.skills.map((s) => `${s.name}:${s.level}`).join(","),
    profile.experiences.map((e) => `${e.role}@${e.company}:${e.startDate}-${e.endDate}`).join(","),
    profile.certifications.map((c) => c.name).join(","),
    profile.languages.map((l) => `${l.language}:${l.level}`).join(","),
  ].join("|");
}

function jobFingerprint(job: Job): string {
  return [
    job.id,
    job.title,
    job.area,
    job.seniority,
    job.workModel,
    job.location,
    job.minYears,
    job.requirements.join(","),
    job.desirableRequirements.join(","),
    (job.geoRestrictions ?? []).join(","),
  ].join("|");
}

export function clearMatchCache() {
  matchCache.clear();
}

export function profileTerms(profile: Profile): string[] {
  const terms: string[] = [];
  profile.skills.forEach((s) => terms.push(s.name));
  profile.certifications.forEach((c) => terms.push(c.name));
  profile.languages.forEach((l) => terms.push(`${l.language} ${l.level}`));
  profile.experiences.forEach((e) => {
    terms.push(e.role, e.company, e.description, e.responsibilities, e.achievements);
  });
  profile.education.forEach((e) => terms.push(e.course, e.degree, e.institution));
  terms.push(profile.goal.targetRole, profile.goal.area, profile.goal.bio);
  return terms.filter(Boolean);
}

export function classifyScore(score: number): string {
  if (score >= 90) return "Excelente Match";
  if (score >= 75) return "Ótimo Match";
  if (score >= 60) return "Match moderado";
  if (score >= 40) return "Baixo Match";
  return "Match muito baixo";
}

export function calculateMatch(
  profile: Profile,
  job: Job,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS,
): MatchResult {
  const isDefaultWeights = weights === DEFAULT_MATCH_WEIGHTS;
  const cacheKey = isDefaultWeights
    ? `${MATCH_ALGORITHM_VERSION}::${profileFingerprint(profile)}::${jobFingerprint(job)}`
    : null;

  if (cacheKey) {
    const cached = matchCache.get(cacheKey);
    if (cached) return cached;
  }

  const evidences = extractProfileEvidences(profile);
  const profileHaystack = normalizeText(profileTerms(profile).join(" | "));
  const years = profile.goal.yearsOfExperience || estimateYears(profile);

  const matched: string[] = [];
  const partiallyMatched: string[] = [];
  const missing: string[] = [];
  const unknownInfo: string[] = [];
  const incompatibleConstraints: string[] = [];
  const matchedEvidences: { requirement: string; evidence: string; status: "met" | "partial" }[] = [];

  let knownSignals = 0;
  let totalSignals = 7; // 7 dimensões principais

  // 1. Requisitos obrigatórios (36%)
  let requiredScore = 55; // Ausência de requisitos não dá 100% automaticamente
  if (job.requirements.length > 0) {
    let points = 0;
    let knownReqCount = 0;
    for (const req of job.requirements) {
      const ev = evaluateRequirementWithIntelligence(req, evidences, years);
      if (ev.status === "met") {
        matched.push(req);
        points += 1;
        knownReqCount += 1;
        if (ev.evidence) matchedEvidences.push({ requirement: req, evidence: ev.evidence, status: "met" });
      } else if (ev.status === "partial") {
        partiallyMatched.push(req);
        points += 0.55;
        knownReqCount += 1;
        if (ev.evidence) matchedEvidences.push({ requirement: req, evidence: ev.evidence, status: "partial" });
      } else if (ev.status === "unknown") {
        unknownInfo.push(`Confirmar requisito: ${req}`);
        points += 0.35;
      } else {
        missing.push(req);
        knownReqCount += 1;
      }
    }
    requiredScore = (points / job.requirements.length) * 100;
    if (knownReqCount > 0) knownSignals += 1;
  } else {
    unknownInfo.push("A vaga não listou requisitos obrigatórios estruturados.");
  }

  // 2. Requisitos desejáveis (10%)
  const differentials: string[] = [];
  let desirableScore = 55;
  if (job.desirableRequirements.length > 0) {
    let points = 0;
    for (const req of job.desirableRequirements) {
      const ev = evaluateRequirementWithIntelligence(req, evidences, years);
      if (ev.status === "met") {
        differentials.push(req);
        points += 1;
        if (ev.evidence) matchedEvidences.push({ requirement: req, evidence: ev.evidence, status: "met" });
      } else if (ev.status === "partial") {
        partiallyMatched.push(req);
        points += 0.5;
        if (ev.evidence) matchedEvidences.push({ requirement: req, evidence: ev.evidence, status: "partial" });
      } else if (ev.status === "unknown") {
        unknownInfo.push(`Confirmar diferencial: ${req}`);
        points += 0.35;
      } else {
        missing.push(req);
      }
    }
    desirableScore = (points / job.desirableRequirements.length) * 100;
    knownSignals += 1;
  }

  // 3. Experiência (16%)
  let expScore = 55;
  if (job.minYears === 0) {
    expScore = years > 0 ? 100 : 75;
    knownSignals += 1;
  } else if (years <= 0) {
    expScore = 40;
    unknownInfo.push(`Tempo total de experiência não informado (vaga solicita ${job.minYears}+ anos).`);
  } else {
    expScore = Math.min(100, (years / job.minYears) * 100);
    knownSignals += 1;
  }

  // 4. Senioridade (12%)
  let seniorityScore = 55;
  const jobRank = seniorityRank[job.seniority];
  if (profile.goal.seniority) {
    const userRank = seniorityRank[profile.goal.seniority];
    seniorityScore = Math.max(0, 100 - Math.abs(userRank - jobRank) * 28);
    knownSignals += 1;
  } else {
    unknownInfo.push("Senioridade desejada não definida no perfil.");
  }

  // 5. Cargo e área (12%)
  const target = normalizeText(profile.goal.targetRole);
  const targetArea = normalizeText(profile.goal.area);
  const title = normalizeText(job.title);
  const jobArea = normalizeText(job.area);
  let roleScore = 50;
  if (target || targetArea) {
    knownSignals += 1;
    const titleTokens = target.split(/\s+/).filter((t) => t.length > 2);
    const titleHits = titleTokens.filter((t) => containsWholeTerm(title, t)).length;
    const titleRatio = titleTokens.length ? titleHits / titleTokens.length : 0;
    const sameArea = Boolean(targetArea && jobArea && (jobArea.includes(targetArea) || targetArea.includes(jobArea)));
    roleScore = Math.min(100, Math.round(titleRatio * 75 + (sameArea ? 35 : 0)));
  } else {
    unknownInfo.push("Cargo desejado e área de atuação não preenchidos.");
  }

  // 6. Localização (7%) e restrições geográficas
  const userCity = normalizeText(profile.personal.city || "");
  const userCountry = normalizeText(profile.personal.country || "brasil");
  const jobLoc = normalizeText(job.location || "");
  let locationScore = 55;
  if (job.workModel === "Remoto") {
    locationScore = 100;
    knownSignals += 1;
  } else if (userCity) {
    knownSignals += 1;
    const sameCity = jobLoc.includes(userCity);
    locationScore = sameCity ? 100 : 35;
    if (!sameCity && job.workModel === "Presencial") {
      incompatibleConstraints.push(
        `Disponibilidade presencial: vaga em ${job.location}, perfil indica ${profile.personal.city}.`,
      );
    }
  } else {
    unknownInfo.push(`Cidade não informada no perfil para validar vaga em ${job.location}.`);
  }

  // Restrições geográficas explícitas da vaga
  if (job.geoRestrictions && job.geoRestrictions.length > 0) {
    const restrictionsText = normalizeText(job.geoRestrictions.join(" "));
    const requiresUsOrEu =
      /\b(us only|usa only|united states only|eu only|europe only|work authorization|autorizacao de trabalho)\b/i.test(
        restrictionsText,
      );
    if (requiresUsOrEu && userCountry.includes("brasil")) {
      incompatibleConstraints.push(
        `Restrição geográfica/autorização de trabalho: ${job.geoRestrictions.join(", ")}.`,
      );
    }
  }

  // 7. Modalidade (7%)
  const wantsRemote = profile.goal.workModel === "Remoto";
  const sameModel = profile.goal.workModel === job.workModel;
  let modelScore = 60;
  if (profile.goal.workModel) {
    knownSignals += 1;
    modelScore = sameModel ? 100 : wantsRemote && job.workModel !== "Remoto" ? 35 : 70;
    if (wantsRemote && job.workModel === "Presencial") {
      incompatibleConstraints.push("Modalidade: perfil busca trabalho Remoto, mas a vaga é Presencial.");
    }
  } else {
    unknownInfo.push("Modalidade de trabalho preferida não informada.");
  }

  // Restrições de licenças profissionais (CRM, OAB, CREA, CRC, COREN, CNH)
  const jobFullText = `${job.title} ${job.description} ${job.requirements.join(" ")}`;
  for (const lic of LICENSE_PATTERNS) {
    if (lic.regex.test(jobFullText) && !lic.regex.test(profileHaystack)) {
      incompatibleConstraints.push(`Licença/registro profissional citado na vaga: ${lic.label} (não localizado no perfil).`);
    }
  }

  const dimensions = [
    { label: "Requisitos obrigatórios", score: Math.round(requiredScore), weight: weights.required },
    { label: "Experiência", score: Math.round(expScore), weight: weights.experience },
    { label: "Senioridade", score: Math.round(seniorityScore), weight: weights.seniority },
    { label: "Cargo/Área", score: Math.round(roleScore), weight: weights.roleArea },
    { label: "Requisitos desejáveis", score: Math.round(desirableScore), weight: weights.desirable },
    { label: "Localização", score: Math.round(locationScore), weight: weights.location },
    { label: "Modalidade", score: Math.round(modelScore), weight: weights.modality },
  ];

  let rawScore = dimensions.reduce((acc, d) => acc + d.score * d.weight, 0);
  // Penalização controlada para restrições obrigatórias incompatíveis
  if (incompatibleConstraints.length > 0) {
    rawScore = Math.max(0, rawScore - Math.min(20, incompatibleConstraints.length * 8));
  }
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  const coverage = Math.round((knownSignals / totalSignals) * 100);
  const confidence: "alta" | "media" | "baixa" =
    coverage >= 80 && unknownInfo.length <= 1
      ? "alta"
      : coverage >= 50
        ? "media"
        : "baixa";

  // Recomendações personalizadas vinculadas aos dados reais
  const recommendations: string[] = [];
  if (partiallyMatched.length > 0) {
    recommendations.push(
      `Destaque resultados práticos ligados a ${partiallyMatched.slice(0, 2).join(" e ")} no currículo para evidenciar competências transferíveis.`,
    );
  }
  if (missing.length > 0) {
    recommendations.push(
      `Se você já teve contato real com ${missing.slice(0, 2).join(" ou ")}, inclua essas palavras-chave nas experiências sem inventar vivências.`,
    );
  }
  if (unknownInfo.length > 0) {
    recommendations.push("Complete os dados pendentes do perfil para aumentar a confiança da análise.");
  }
  if (incompatibleConstraints.length > 0) {
    recommendations.push("Confirme os pré-requisitos de localização, modalidade ou registro profissional antes de enviar a candidatura.");
  }

  const result: MatchResult = {
    jobId: job.id,
    score,
    label: classifyScore(score),
    matched,
    partiallyMatched,
    missing,
    unknownInfo,
    incompatibleConstraints,
    differentials,
    keywords: job.keywords,
    dimensions: dimensions.map(({ label, score: s }) => ({ label, score: s })),
    confidence,
    coverage,
    evidences: matchedEvidences,
    recommendations,
    algorithmVersion: MATCH_ALGORITHM_VERSION,
  };

  if (cacheKey) {
    if (matchCache.size >= MAX_CACHE_SIZE) matchCache.clear();
    matchCache.set(cacheKey, result);
  }

  return result;
}

export function estimateYears(profile: Profile): number {
  let months = 0;
  profile.experiences.forEach((e) => {
    const start = new Date(`${e.startDate || "2020-01"}-01`);
    const end = e.current ? new Date() : new Date(`${e.endDate || "2020-01"}-01`);
    const diff =
      (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    if (diff > 0) months += diff;
  });
  return Math.round((months / 12) * 10) / 10;
}

export function rankJobs(profile: Profile, list: Job[] = allJobs): MatchResult[] {
  return list
    .map((job) => calculateMatch(profile, job))
    .sort((a, b) => b.score - a.score);
}
