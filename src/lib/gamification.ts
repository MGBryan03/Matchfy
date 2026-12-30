/**
 * Gamificação e indicação — helpers puros sobre contadores REAIS do usuário.
 * Nenhuma campanha/recompensa está ativa: pontos e nível são informativos e
 * o código de indicação não gera benefício até existir campanha aprovada.
 */
export const REFERRAL_CAMPAIGN_ACTIVE = false as const;

export interface ActivityCounters {
  profileCompletePercent: number;
  resumesCreated: number;
  applicationsSent: number;
  interviewsCompleted: number;
  jobsSaved: number;
  jobAlertsCreated: number;
}

export const POINTS_RULES = [
  { code: "profile", label: "Perfil completo", pointsPerUnit: 1, unit: "% do perfil" },
  { code: "resume", label: "Currículo ATS criado", pointsPerUnit: 40, unit: "currículo" },
  { code: "application", label: "Candidatura registrada", pointsPerUnit: 25, unit: "candidatura" },
  {
    code: "interview",
    label: "Entrevista simulada concluída",
    pointsPerUnit: 30,
    unit: "entrevista",
  },
  { code: "saved_job", label: "Vaga salva", pointsPerUnit: 5, unit: "vaga" },
  { code: "job_alert", label: "Alerta de vagas criado", pointsPerUnit: 15, unit: "alerta" },
] as const;

export function computePoints(c: ActivityCounters): number {
  const clamp = (n: number) => Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  return (
    Math.min(100, clamp(c.profileCompletePercent)) * 1 +
    clamp(c.resumesCreated) * 40 +
    clamp(c.applicationsSent) * 25 +
    clamp(c.interviewsCompleted) * 30 +
    clamp(c.jobsSaved) * 5 +
    clamp(c.jobAlertsCreated) * 15
  );
}

export const LEVELS = [
  { level: 1, name: "Começando", minPoints: 0 },
  { level: 2, name: "Em movimento", minPoints: 150 },
  { level: 3, name: "Candidato ativo", minPoints: 400 },
  { level: 4, name: "Estrategista", minPoints: 900 },
  { level: 5, name: "Protagonista da carreira", minPoints: 1800 },
] as const;

export function levelForPoints(points: number) {
  let current: (typeof LEVELS)[number] = LEVELS[0];
  for (const l of LEVELS) if (points >= l.minPoints) current = l;
  const next = LEVELS.find((l) => l.minPoints > points) ?? null;
  return {
    ...current,
    points,
    nextLevel: next,
    pointsToNext: next ? next.minPoints - points : 0,
    progressPercent: next
      ? Math.min(
          100,
          Math.round(((points - current.minPoints) / (next.minPoints - current.minPoints)) * 100),
        )
      : 100,
  };
}

export interface Badge {
  code: string;
  label: string;
  earned: boolean;
  hint: string;
}

export function badgesFor(c: ActivityCounters): Badge[] {
  return [
    {
      code: "profile_100",
      label: "Perfil completo",
      earned: c.profileCompletePercent >= 100,
      hint: "Complete 100% do perfil",
    },
    {
      code: "first_resume",
      label: "Primeiro currículo ATS",
      earned: c.resumesCreated >= 1,
      hint: "Crie um currículo ATS",
    },
    {
      code: "five_applications",
      label: "5 candidaturas",
      earned: c.applicationsSent >= 5,
      hint: "Registre 5 candidaturas",
    },
    {
      code: "first_interview",
      label: "Primeira entrevista simulada",
      earned: c.interviewsCompleted >= 1,
      hint: "Conclua uma simulação",
    },
    {
      code: "alert_on",
      label: "Radar ligado",
      earned: c.jobAlertsCreated >= 1,
      hint: "Crie um alerta de vagas",
    },
  ];
}

/** Código determinístico derivado do id do usuário (sem PII, sem aleatoriedade). */
export function referralCodeFor(userId: string): string {
  let hash = 5381;
  for (let i = 0; i < userId.length; i++) hash = ((hash << 5) + hash + userId.charCodeAt(i)) >>> 0;
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  let h = hash;
  for (let i = 0; i < 8; i++) {
    code += alphabet[h % alphabet.length];
    h = Math.floor(h / alphabet.length) + (hash >> (i + 1));
  }
  return `MFY-${code}`;
}

export function isValidReferralCode(code: string): boolean {
  return /^MFY-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/.test(code.trim().toUpperCase());
}

export function referralRewardEligibility(): { eligible: false; reason: string } {
  return {
    eligible: false,
    reason: REFERRAL_CAMPAIGN_ACTIVE
      ? "Campanha ativa: elegibilidade depende das regras publicadas."
      : "Nenhuma campanha de indicação está ativa; o código não gera recompensa no momento.",
  };
}
