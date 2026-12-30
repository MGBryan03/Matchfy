/**
 * Antifraude: denúncia de vagas + fila de moderação (helpers puros).
 * Denúncia autenticada vai para `feedback` (type=job_report) e é vista no
 * admin; visitante fica em fila local explícita até entrar. Nenhuma vaga é
 * removida automaticamente por denúncia — decisão é de moderação humana.
 */
export const REPORT_REASONS = [
  { code: "scam_payment", label: "Pede pagamento/taxa para candidatar-se", weight: 50 },
  {
    code: "scam_data",
    label: "Pede dados sensíveis (senha, código, documento) fora do processo",
    weight: 45,
  },
  { code: "fake_company", label: "Empresa falsa ou que não reconhece a vaga", weight: 40 },
  { code: "misleading_salary", label: "Salário/benefícios enganosos", weight: 20 },
  { code: "expired", label: "Vaga expirada ou já preenchida", weight: 10 },
  { code: "discriminatory", label: "Conteúdo discriminatório", weight: 35 },
  { code: "spam_duplicate", label: "Spam ou vaga duplicada", weight: 10 },
  { code: "other", label: "Outro problema", weight: 5 },
] as const;

export type ReportReasonCode = (typeof REPORT_REASONS)[number]["code"];
export type ReportStatus = "open" | "in_review" | "actioned" | "dismissed";

export interface JobReport {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  reason: ReportReasonCode;
  details: string;
  reporterId: string | null;
  status: ReportStatus;
  createdAt: string;
}

export function validateReport(input: {
  reason: string;
  details: string;
}): { ok: true } | { ok: false; error: string } {
  if (!REPORT_REASONS.some((r) => r.code === input.reason))
    return { ok: false, error: "Selecione um motivo válido." };
  const details = input.details.trim();
  if (details.length < 10)
    return { ok: false, error: "Descreva o problema com pelo menos 10 caracteres." };
  if (details.length > 2000)
    return { ok: false, error: "Descrição muito longa (máx. 2000 caracteres)." };
  return { ok: true };
}

/** Mesma pessoa + mesma vaga + mesmo motivo em 24h = duplicada. */
export function reportDedupeKey(
  r: Pick<JobReport, "jobId" | "reason" | "reporterId" | "createdAt">,
): string {
  const day = r.createdAt.slice(0, 10);
  return `${r.reporterId ?? "anon"}:${r.jobId}:${r.reason}:${day}`;
}

export function isDuplicateReport(candidate: JobReport, existing: JobReport[]): boolean {
  const key = reportDedupeKey(candidate);
  return existing.some((r) => reportDedupeKey(r) === key);
}

/** Prioridade determinística: peso do motivo + denúncias distintas da vaga. */
export function moderationPriority(report: JobReport, allReports: JobReport[]): number {
  const weight = REPORT_REASONS.find((r) => r.code === report.reason)?.weight ?? 5;
  const distinctReporters = new Set(
    allReports
      .filter((r) => r.jobId === report.jobId && r.status === "open")
      .map((r) => r.reporterId ?? r.id),
  ).size;
  return weight + Math.min(30, Math.max(0, distinctReporters - 1) * 10);
}

export function sortModerationQueue(reports: JobReport[]): JobReport[] {
  return [...reports]
    .filter((r) => r.status === "open" || r.status === "in_review")
    .sort(
      (a, b) =>
        moderationPriority(b, reports) - moderationPriority(a, reports) ||
        a.createdAt.localeCompare(b.createdAt),
    );
}

const TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  open: ["in_review", "actioned", "dismissed"],
  in_review: ["actioned", "dismissed", "open"],
  actioned: [],
  dismissed: ["open"],
};

export function canTransitionReport(from: ReportStatus, to: ReportStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** SLA interno de triagem por gravidade (horas). Meta operacional, não promessa pública. */
export function reportSlaHours(report: JobReport, allReports: JobReport[]): number {
  const p = moderationPriority(report, allReports);
  return p >= 60 ? 4 : p >= 35 ? 24 : 72;
}

export const LOCAL_REPORTS_KEY = "matchfy:job-reports-local:v1";

export function parseLocalReports(raw: string | null): JobReport[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is JobReport =>
        typeof r === "object" &&
        r !== null &&
        typeof (r as JobReport).jobId === "string" &&
        typeof (r as JobReport).id === "string",
    );
  } catch {
    return [];
  }
}
