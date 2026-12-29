import type { Application, Job, MatchResult, Profile, Resume, Seniority } from "@/lib/types";
import { estimateYears } from "@/services/matching";

/* ============================================================
 * Career Score (0–1000) — determinístico, baseado só nos dados reais
 * ============================================================ */

export interface ScoreCategory {
  key: "resume" | "skills" | "experience" | "profile" | "market" | "preparation";
  label: string;
  score: number;
  max: number;
  explanation: string;
  tips: string[];
}

export interface NextAction {
  id: string;
  title: string;
  impact: number;
  difficulty: "Fácil" | "Média" | "Difícil";
  time: string;
  to: string;
  cta: string;
}

export interface CareerBadge {
  id: string;
  name: string;
  rule: string;
  earned: boolean;
}

export interface CareerScoreResult {
  total: number;
  level: string;
  categories: ScoreCategory[];
  actions: NextAction[];
  badges: CareerBadge[];
}

export interface CareerInputs {
  profile: Profile;
  resumes: Resume[];
  applications: Application[];
  atsScores: number[];
  topMatches: MatchResult[];
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));

export function computeCareerScore(i: CareerInputs): CareerScoreResult {
  const p = i.profile;
  const bestResume = i.resumes.reduce((m, r) => Math.max(m, r.atsScore || 0), 0);
  const bestAts = Math.max(bestResume, ...i.atsScores, 0);
  const hasPrimary = i.resumes.some((r) => r.isPrimary);

  // Currículo /200
  const resumeScore = clamp((i.resumes.length > 0 ? 50 : 0) + bestAts * 1.2 + (hasPrimary ? 20 : 0) + (i.resumes.length > 1 ? 10 : 0), 200);
  const resumeTips: string[] = [];
  if (!i.resumes.length) resumeTips.push("Crie seu primeiro currículo ATS.");
  if (bestAts < 70) resumeTips.push("Leve um currículo a 70+ no ATS Score.");
  if (!hasPrimary) resumeTips.push("Defina um currículo principal.");

  // Skills /200
  const hard = p.skills.filter((s) => s.category !== "Soft skill");
  const soft = p.skills.filter((s) => s.category === "Soft skill");
  const advanced = p.skills.filter((s) => s.level === "Avançado").length;
  const skillsScore = clamp(Math.min(hard.length, 10) * 11 + Math.min(soft.length, 5) * 8 + Math.min(advanced, 5) * 6, 200);
  const skillTips: string[] = [];
  if (hard.length < 8) skillTips.push("Cadastre ao menos 8 hard skills/ferramentas.");
  if (soft.length < 3) skillTips.push("Inclua 3 ou mais soft skills.");
  if (advanced < 3) skillTips.push("Indique o nível real das suas principais skills.");

  // Experiência /200
  const years = estimateYears(p);
  const withAchievements = p.experiences.filter((e) => e.achievements.trim().length > 10).length;
  const withDesc = p.experiences.filter((e) => (e.description + e.responsibilities).trim().length > 30).length;
  const expScore = clamp(Math.min(years, 8) * 14 + Math.min(p.experiences.length, 4) * 12 + withDesc * 8 + withAchievements * 10, 200);
  const expTips: string[] = [];
  if (!p.experiences.length) expTips.push("Adicione experiências, projetos ou estágios.");
  if (withAchievements < p.experiences.length) expTips.push("Descreva resultados concretos em cada experiência.");

  // Perfil /150
  const fields = [p.personal.fullName, p.personal.headline, p.personal.email, p.personal.phone, p.personal.city, p.personal.linkedin, p.goal.bio];
  const filled = fields.filter((f) => f && f.trim()).length;
  const profScore = clamp(filled * 12 + (p.education.length ? 25 : 0) + (p.languages.length ? 15 : 0) + (p.certifications.length ? 26 : 0), 150);
  const profTips: string[] = [];
  if (filled < fields.length) profTips.push("Complete título, contato, LinkedIn e resumo.");
  if (!p.certifications.length) profTips.push("Adicione certificações ou cursos.");
  if (!p.languages.length) profTips.push("Informe seus idiomas.");

  // Mercado /150
  const top = i.topMatches.slice(0, 5);
  const avgMatch = top.length ? top.reduce((s, m) => s + m.score, 0) / top.length : 0;
  const marketScore = clamp(avgMatch * 1.5, 150);
  const marketTips = avgMatch < 70 ? ["Desenvolva as skills que mais aparecem nas vagas do seu objetivo."] : [];

  // Preparação /100
  const goalSet = !!p.goal.targetRole && !!p.goal.seniority;
  const prepScore = clamp((goalSet ? 30 : 0) + (p.onboardingCompleted ? 15 : 0) + Math.min(i.atsScores.length, 5) * 6 + Math.min(i.applications.length, 5) * 5, 100);
  const prepTips: string[] = [];
  if (!goalSet) prepTips.push("Defina cargo e senioridade desejados.");
  if (!i.atsScores.length) prepTips.push("Faça análises ATS para vagas reais.");
  if (!i.applications.length) prepTips.push("Acompanhe suas candidaturas no Kanban.");

  const categories: ScoreCategory[] = [
    { key: "resume", label: "Currículo", score: resumeScore, max: 200, explanation: `Melhor resultado ATS: ${bestAts}/100 em ${i.resumes.length} currículo(s).`, tips: resumeTips },
    { key: "skills", label: "Skills", score: skillsScore, max: 200, explanation: `${hard.length} técnicas, ${soft.length} comportamentais, ${advanced} em nível avançado.`, tips: skillTips },
    { key: "experience", label: "Experiência", score: expScore, max: 200, explanation: `~${years} ano(s) em ${p.experiences.length} experiência(s); ${withAchievements} com resultados descritos.`, tips: expTips },
    { key: "profile", label: "Perfil Profissional", score: profScore, max: 150, explanation: `${filled}/${fields.length} campos-chave preenchidos, ${p.education.length} formação(ões), ${p.certifications.length} certificação(ões).`, tips: profTips },
    { key: "market", label: "Compatibilidade com Mercado", score: marketScore, max: 150, explanation: top.length ? `Média de ${Math.round(avgMatch)}% nas 5 vagas mais compatíveis.` : "Ainda sem vagas compatíveis calculadas.", tips: marketTips },
    { key: "preparation", label: "Preparação", score: prepScore, max: 100, explanation: `${goalSet ? "Objetivo definido" : "Sem objetivo definido"}, ${i.atsScores.length} análise(s) ATS, ${i.applications.length} candidatura(s).`, tips: prepTips },
  ];
  const total = categories.reduce((s, c) => s + c.score, 0);

  const actions: NextAction[] = [];
  const push = (a: NextAction, cond: boolean) => cond && actions.push(a);
  push({ id: "profile", title: "Completar informações do perfil", impact: clamp(150 - profScore, 40), difficulty: "Fácil", time: "10 min", to: "/profile", cta: "Completar perfil" }, profScore < 130);
  push({ id: "achievements", title: "Melhorar a descrição das experiências com resultados", impact: clamp(200 - expScore, 35), difficulty: "Média", time: "30 min", to: "/profile", cta: "Editar experiências" }, withAchievements < p.experiences.length || !p.experiences.length);
  push({ id: "project", title: "Adicionar um projeto relevante", impact: 20, difficulty: "Média", time: "1–2 semanas", to: "/profile", cta: "Adicionar projeto" }, expScore < 160);
  push({ id: "ats", title: "Otimizar currículo para 70+ no ATS", impact: clamp((70 - bestAts) * 1.2 + 10, 45), difficulty: "Média", time: "20 min", to: "/curriculo-inteligente", cta: "Otimizar currículo" }, bestAts < 70);
  const missingSkill = topMissingSkills(i.topMatches)[0];
  push({ id: "skill", title: missingSkill ? `Desenvolver skill estratégica: ${missingSkill}` : "Desenvolver skill estratégica", impact: 25, difficulty: "Difícil", time: "4–8 semanas", to: "/roadmap", cta: "Ver roadmap" }, marketScore < 130 || skillsScore < 160);
  push({ id: "goal", title: "Definir seu próximo objetivo", impact: 30, difficulty: "Fácil", time: "3 min", to: "/roadmap", cta: "Definir objetivo" }, !goalSet);
  push({ id: "apply", title: "Registrar candidaturas no Kanban", impact: 15, difficulty: "Fácil", time: "5 min", to: "/applications", cta: "Abrir candidaturas" }, i.applications.length < 3);
  actions.sort((a, b) => b.impact - a.impact);

  const badges: CareerBadge[] = [
    { id: "starter", name: "Career Starter", rule: "Perfil criado e onboarding concluído", earned: p.onboardingCompleted || filled >= 3 },
    { id: "rising", name: "Rising Talent", rule: "Career Score ≥ 400 e ao menos 1 currículo", earned: total >= 400 && i.resumes.length > 0 },
    { id: "ready", name: "Job Ready", rule: "Score ≥ 600 e currículo com 70+ no ATS", earned: total >= 600 && bestAts >= 70 },
    { id: "top", name: "Top Candidate", rule: "Score ≥ 800 e média de match ≥ 75%", earned: total >= 800 && avgMatch >= 75 },
    { id: "elite", name: "Career Elite", rule: "Score ≥ 920 e ATS ≥ 90", earned: total >= 920 && bestAts >= 90 },
  ];

  return { total, level: levelFor(total), categories, actions, badges };
}

export function levelFor(total: number): string {
  if (total >= 850) return "Excelente";
  if (total >= 700) return "Muito bom";
  if (total >= 500) return "Bom";
  if (total >= 300) return "Em desenvolvimento";
  return "Inicial";
}

export function topMissingSkills(matches: MatchResult[], n = 8): string[] {
  const counts = new Map<string, number>();
  for (const m of matches.slice(0, 15)) for (const s of m.missing) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([s]) => s);
}

/* ============================================================
 * Career Roadmap
 * ============================================================ */

export interface RoadmapTarget {
  role: string;
  seniority: Seniority | "";
  area: string;
  deadline: string; // ex: "6 meses"
}

export type SkillStatus = "ready" | "developing" | "missing";
export type StepStatus = "Concluída" | "Em andamento" | "Não iniciada";

export interface RoadmapStep {
  id: string;
  title: string;
  objective: string;
  skills: string[];
  progress: number;
  status: StepStatus;
  priority: "Alta" | "Média" | "Baixa";
  done: string[]; // skills marcadas como concluídas pelo usuário
}

export interface RoadmapResult {
  target: RoadmapTarget;
  skills: { name: string; status: SkillStatus }[];
  steps: RoadmapStep[];
  readiness: number;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Skills exigidas pelo objetivo: extraídas das vagas reais da plataforma que batem com cargo/área. */
export function targetSkills(target: RoadmapTarget, jobs: Job[]): string[] {
  const role = norm(target.role);
  const words = role.split(/\s+/).filter((w) => w.length > 2);
  const rel = jobs.filter((j) => {
    const t = norm(j.title);
    const areaOk = !target.area || norm(j.area).includes(norm(target.area));
    return areaOk && (words.length === 0 || words.some((w) => t.includes(w)));
  });
  const counts = new Map<string, { name: string; n: number }>();
  for (const j of rel.slice(0, 60)) {
    for (const k of [...j.requirements, ...j.keywords]) {
      const key = norm(k);
      if (!key || key.length > 40) continue;
      const cur = counts.get(key);
      counts.set(key, { name: cur?.name ?? k, n: (cur?.n ?? 0) + 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 16).map((c) => c.name);
}

export function buildRoadmap(
  target: RoadmapTarget,
  profile: Profile,
  jobs: Job[],
  score: CareerScoreResult | null,
  previous?: RoadmapStep[],
): RoadmapResult {
  const req = targetSkills(target, jobs);
  const mine = profile.skills.map((s) => ({ n: norm(s.name), level: s.level }));
  const prevDone = new Set((previous ?? []).flatMap((s) => s.done.map(norm)));
  const skills = req.map((name) => {
    const k = norm(name);
    const hit = mine.find((m) => m.n === k || m.n.includes(k) || k.includes(m.n));
    let status: SkillStatus = "missing";
    if (hit) status = hit.level === "Básico" ? "developing" : "ready";
    if (prevDone.has(k)) status = "ready";
    return { name, status };
  });

  const missing = skills.filter((s) => s.status === "missing").map((s) => s.name);
  const developing = skills.filter((s) => s.status === "developing").map((s) => s.name);
  const chunks: { title: string; objective: string; skills: string[]; priority: RoadmapStep["priority"] }[] = [];
  for (let i = 0; i < missing.length; i += 3) {
    const part = missing.slice(i, i + 3);
    chunks.push({ title: part.join(" + "), objective: `Aprender e praticar ${part.join(", ")} com um projeto aplicado.`, skills: part, priority: i === 0 ? "Alta" : i < 6 ? "Média" : "Baixa" });
  }
  if (developing.length) chunks.unshift({ title: `Aprofundar ${developing.slice(0, 3).join(", ")}`, objective: "Levar skills de nível básico para intermediário/avançado.", skills: developing, priority: "Alta" });

  // Career Score influencia o roadmap: categorias fracas viram etapas.
  if (score) {
    const resume = score.categories.find((c) => c.key === "resume");
    if (resume && resume.score / resume.max < 0.6) chunks.push({ title: "Currículo competitivo", objective: "Atingir 70+ no ATS Score para vagas do objetivo.", skills: ["Currículo ATS"], priority: "Alta" });
    const exp = score.categories.find((c) => c.key === "experience");
    if (exp && exp.score / exp.max < 0.5) chunks.push({ title: "Portfólio e resultados", objective: "Documentar projetos e resultados mensuráveis.", skills: ["Portfólio"], priority: "Média" });
  }
  chunks.push({ title: "Candidaturas direcionadas", objective: `Aplicar para vagas de ${target.role || "seu objetivo"} usando currículos personalizados.`, skills: ["Candidaturas"], priority: "Média" });

  const steps: RoadmapStep[] = chunks.map((c, idx) => {
    const id = `s${idx + 1}-${norm(c.title).slice(0, 20).replace(/\s+/g, "-")}`;
    const prev = previous?.find((p) => p.id === id);
    const done = (prev?.done ?? []).filter((d) => c.skills.includes(d));
    return { id, ...c, done, ...progressOf(c.skills, done) };
  });

  const readySkills = skills.filter((s) => s.status === "ready").length + skills.filter((s) => s.status === "developing").length * 0.5;
  const skillPart = skills.length ? readySkills / skills.length : 0.5;
  const scorePart = score ? score.total / 1000 : 0.3;
  const readiness = Math.round((skillPart * 0.7 + scorePart * 0.3) * 100);
  return { target, skills, steps, readiness };
}

export function progressOf(skills: string[], done: string[]): { progress: number; status: StepStatus } {
  const progress = skills.length ? Math.round((done.length / skills.length) * 100) : 0;
  return { progress, status: progress >= 100 ? "Concluída" : progress > 0 ? "Em andamento" : "Não iniciada" };
}
