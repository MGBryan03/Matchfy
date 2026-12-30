import type {
  Application,
  ApplicationStatus,
  ApplicationSubmissionState,
  Job,
  Resume,
  ResumeContent,
} from "@/lib/types";
import { normalize } from "@/lib/stage4";

export const applicationColumns = [
  "Interessado",
  "Currículo enviado",
  "Em análise",
  "Entrevista",
  "Etapa técnica",
  "Oferta",
  "Aprovado",
  "Recusado",
] as const;
export type BoardStatus = (typeof applicationColumns)[number];
export function boardStatus(status: ApplicationStatus): BoardStatus {
  if (status === "Interesse") return "Interessado";
  if (status === "Candidatado") return "Currículo enviado";
  if (status === "Processo seletivo") return "Etapa técnica";
  return status;
}

export const SUBMISSION_LABEL: Record<ApplicationSubmissionState, string> = {
  saved: "Salva no quadro — ainda não enviada",
  redirected: "Redirecionado ao anúncio — envio não confirmado",
  confirmed_manual: "Envio confirmado por você",
  internal: "Enviada pelo Matchfy",
};

/**
 * Estado de envio sem afirmar o que não foi confirmado. Registros antigos sem
 * submissionState só contam como confirmados se o próprio usuário já os moveu
 * para além de "Interessado" com data registrada no quadro.
 */
export function applicationSubmissionState(app: Application): ApplicationSubmissionState {
  if (app.submissionState) return app.submissionState;
  if (boardStatus(app.status) === "Interessado") return "saved";
  return app.appliedAt ? "confirmed_manual" : "saved";
}
export function applicationSubmissionLabel(app: Application): string {
  return SUBMISSION_LABEL[applicationSubmissionState(app)];
}
/** Só envio confirmado (manual ou interno) entra nas métricas de envio/resposta. */
export function isApplicationSubmitted(app: Application): boolean {
  const state = applicationSubmissionState(app);
  return (
    (state === "confirmed_manual" || state === "internal") &&
    Boolean(app.appliedAt || app.submissionConfirmedAt)
  );
}
export function isDemoJob(
  job: Pick<Job, "isDemo" | "availabilityStatus" | "source"> | undefined | null,
): boolean {
  return Boolean(job && (job.isDemo || job.availabilityStatus === "demo" || job.source === "seed"));
}

export interface ChecklistItem {
  id: string;
  section: string;
  text: string;
  done: boolean;
}
export interface SalaryInput {
  role: string;
  seniority: string;
  location: string;
  experience: number;
}
export interface SalaryResult {
  min: number;
  max: number;
  ask: number;
  positioning: string;
  negotiation: string[];
  answer: string;
  rationale: string;
}
export interface StrategyData {
  company?: string;
  job?: Job;
  sourceResumeId?: string | undefined;
  content?: ResumeContent;
  analysis?: { total: number; issues: { problem: string; recommendation: string }[] };
  match?: number;
  relevant?: string[];
  skills?: string[];
  missing?: string[];
  recommendations?: string[];
  preparation?: string;
  checklist?: ChecklistItem[];
  salaryInput?: SalaryInput;
  salary?: SalaryResult;
  presentation?: string | undefined;
  step?: number;
  interviewId?: string | undefined;
  applicationId?: string;
  resumeId?: string;
  completed?: boolean;
}
export interface Strategy {
  id: string;
  title: string;
  kind: "company" | "salary" | "application";
  data: StrategyData;
  created_at: string;
  updated_at: string;
}
export function applicationMetrics(apps: Application[], resumes: Resume[]) {
  const submitted = apps.filter(isApplicationSubmitted);
  const interviews = submitted.filter(
    (a) =>
      !!a.interviewAt ||
      a.history?.some((h) =>
        ["Entrevista", "Etapa técnica", "Oferta", "Aprovado"].includes(boardStatus(h.status)),
      ) ||
      ["Entrevista", "Etapa técnica", "Oferta", "Aprovado"].includes(boardStatus(a.status)),
  );
  const responses = submitted.filter((a) => !!a.responseAt);
  const days = responses
    .map(
      (a) =>
        (Date.parse(a.responseAt ?? "") -
          Date.parse(a.appliedAt || a.submissionConfirmedAt || "")) /
        86400000,
    )
    .filter((n) => Number.isFinite(n) && n >= 0);
  const resumeStats = resumes
    .map((r) => {
      const uses = submitted.filter((a) => a.resumeId === r.id);
      const replies = uses.filter((a) => !!a.responseAt);
      return {
        resume: r,
        uses: uses.length,
        responses: replies.length,
        rate: uses.length ? replies.length / uses.length : 0,
      };
    })
    .filter((r) => r.uses > 0)
    .sort((a, b) => b.rate - a.rate || b.uses - a.uses);
  return {
    total: apps.length,
    submitted: submitted.length,
    interviews: interviews.length,
    interviewRate: submitted.length ? Math.round((interviews.length / submitted.length) * 100) : 0,
    responseRate: submitted.length ? Math.round((responses.length / submitted.length) * 100) : 0,
    averageDays: days.length
      ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10
      : null,
    bestResume: resumeStats[0] ?? null,
    compatible: [...apps].sort((a, b) => b.score - a.score).slice(0, 3),
    distribution: applicationColumns.map((status) => ({
      status,
      count: apps.filter((a) => boardStatus(a.status) === status).length,
    })),
  };
}
export function companyJobFits(name: string, query: string) {
  return normalize(name).includes(normalize(query)) && !!query.trim();
}
export function salaryValid(result: SalaryResult) {
  return (
    result.min > 0 &&
    result.max >= result.min &&
    result.ask >= result.min &&
    result.ask <= result.max
  );
}
