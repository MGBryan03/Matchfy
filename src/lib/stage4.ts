import type { PlanCode } from "@/lib/plans";
import type { Job, Profile, WorkModel } from "@/lib/types";
import { calculateMatch } from "@/services/matching";

export interface HunterFilters {
  role: string;
  seniority: string;
  location: string;
  models: WorkModel[];
  salary: string;
  skills: string;
  companyType: string;
}
export const emptyHunterFilters: HunterFilters = { role: "", seniority: "", location: "", models: [], salary: "", skills: "", companyType: "" };
export const seniorities = ["Estágio", "Júnior", "Pleno", "Sênior", "Especialista", "Liderança"] as const;
export const workModels: WorkModel[] = ["Remoto", "Híbrido", "Presencial"];
export const interviewTypes = ["RH", "Técnica", "Comportamental", "Liderança"] as const;
export type InterviewType = typeof interviewTypes[number];
export function normalize(value: string) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
export function matchBand(score: number): "high" | "medium" | "low" { return score >= 80 ? "high" : score >= 60 ? "medium" : "low"; }
export function interviewQuestions(plan: PlanCode) { return plan === "free" ? 3 : 6; }
export function hunterVisibleCount(plan: PlanCode, count: number) { return plan === "free" ? Math.min(5, count) : count; }
export function alertQualifies(score: number, threshold: number) { return score > threshold; }
export function jobFits(job: Job, filters: HunterFilters, companyName = "") {
  const includes = (value: string, query: string) => !query.trim() || normalize(value).includes(normalize(query));
  if (!includes(job.title, filters.role) || !includes(job.location, filters.location)) return false;
  if (filters.seniority && job.seniority !== filters.seniority) return false;
  if (filters.models.length && !filters.models.includes(job.workModel)) return false;
  if (Number(filters.salary) > 0 && (job.salaryMax ?? job.salaryMin ?? 0) < Number(filters.salary)) return false;
  if (!includes(`${companyName} ${job.description}`, filters.companyType)) return false;
  const hay = [job.description, ...job.requirements, ...job.keywords].join(" ");
  return filters.skills.split(",").filter(t => t.trim()).every(t => includes(hay, t));
}
export function hunterRank(profile: Profile, jobs: Job[], filters: HunterFilters, company: (id: string) => string) {
  return jobs.filter(j => jobFits(j, filters, company(j.companyId))).map(job => ({ job, match: calculateMatch(profile, job) })).sort((a, b) => b.match.score - a.match.score);
}

export interface InterviewTurn { question: string; answer: string | null; feedback: string | null; }
export interface InterviewMetric { label: string; score: number; reason: string; }
export interface AnswerReview { original: string; strengths: string; improvements: string; structure: string; improved: string; reason: string; }
export interface InterviewReport { summary: string; metrics: InterviewMetric[]; answers: AnswerReview[]; nextSteps: string[]; }
export interface InterviewSession {
  id: string;
  job_title: string;
  job_data: Job;
  interview_type: InterviewType;
  seniority: string;
  status: string;
  transcript: InterviewTurn[];
  report: InterviewReport | null;
  score: number | null;
  turn_limit: number;
  revision: number;
  created_at: string;
  updated_at: string;
}
export const interviewMetricLabels = ["Comunicação", "Clareza", "Conhecimento técnico", "Segurança", "Objetividade", "Qualidade dos exemplos", "Estrutura"];