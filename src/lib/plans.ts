export type PlanCode = "free" | "premium" | "pro";

export type Feature =
  | "JOB_ANALYSIS"
  | "ATS_BASIC"
  | "MATCH_SCORE_BASIC"
  | "KEYWORDS_BASIC"
  | "CAREER_SCORE_PARTIAL"
  | "ATS_ADVANCED"
  | "RESUME_OPTIMIZER"
  | "RESUME_TAILORING"
  | "COPILOT"
  | "INTERVIEW_SIMULATOR"
  | "CAREER_ROADMAP"
  | "CAREER_SCORE_FULL"
  | "HISTORY_FULL"
  | "JOB_HUNTER_AI"
  | "JOB_ALERTS"
  | "KEYWORDS_ADVANCED"
  | "COMPANY_INTELLIGENCE"
  | "SALARY_INTELLIGENCE"
  | "SMART_APPLICATION"
  | "FULL_REPORTS";

export type LimitKey = "analyses" | "resumes" | "interviews" | "copilot_messages";

/** Plano mínimo necessário para cada funcionalidade. Camada central de permissões. */
export const FEATURE_MIN_PLAN: Record<Feature, PlanCode> = {
  JOB_ANALYSIS: "free",
  ATS_BASIC: "free",
  MATCH_SCORE_BASIC: "free",
  KEYWORDS_BASIC: "free",
  CAREER_SCORE_PARTIAL: "free",
  ATS_ADVANCED: "premium",
  RESUME_OPTIMIZER: "premium",
  RESUME_TAILORING: "premium",
  COPILOT: "premium",
  INTERVIEW_SIMULATOR: "premium",
  CAREER_ROADMAP: "premium",
  CAREER_SCORE_FULL: "premium",
  HISTORY_FULL: "premium",
  JOB_HUNTER_AI: "premium",
  JOB_ALERTS: "premium",
  KEYWORDS_ADVANCED: "premium",
  COMPANY_INTELLIGENCE: "pro",
  SALARY_INTELLIGENCE: "pro",
  SMART_APPLICATION: "pro",
  FULL_REPORTS: "pro",
};

export const FEATURE_LABEL: Record<Feature, string> = {
  JOB_ANALYSIS: "Análise de vaga",
  ATS_BASIC: "Análise ATS básica",
  MATCH_SCORE_BASIC: "Score de compatibilidade",
  KEYWORDS_BASIC: "Sugestões de palavras-chave",
  CAREER_SCORE_PARTIAL: "Career Score parcial",
  ATS_ADVANCED: "ATS Advanced Score",
  RESUME_OPTIMIZER: "Otimização de currículo",
  RESUME_TAILORING: "Currículos personalizados por vaga",
  COPILOT: "Matchfy Copilot",
  INTERVIEW_SIMULATOR: "Simulador de entrevistas",
  CAREER_ROADMAP: "Career Roadmap",
  CAREER_SCORE_FULL: "Career Score completo",
  HISTORY_FULL: "Histórico completo",
  JOB_HUNTER_AI: "Job Hunter AI",
  JOB_ALERTS: "Alertas de vagas",
  KEYWORDS_ADVANCED: "Análise avançada de palavras-chave",
  COMPANY_INTELLIGENCE: "Company Intelligence",
  SALARY_INTELLIGENCE: "Salary Intelligence",
  SMART_APPLICATION: "Smart Application",
  FULL_REPORTS: "Relatórios completos",
};

export interface PlanDef {
  code: PlanCode;
  name: string;
  tier: number;
  tagline: string;
  description: string;
  priceMonthlyCents: number;
  priceYearlyCents: number;
  badge?: string;
  limits: Record<LimitKey, number>;
  highlights: string[];
  limitations: string[];
  cta: string;
}

export const PLAN_ORDER: PlanCode[] = ["free", "premium", "pro"];

export const PLANS: Record<PlanCode, PlanDef> = {
  free: {
    code: "free",
    name: "Free",
    tier: 0,
    tagline: "Comece a entender suas chances",
    description: "Conheça o Matchfy e já tenha resultados reais na sua busca.",
    priceMonthlyCents: 0,
    priceYearlyCents: 0,
    limits: { analyses: 5, resumes: 1, interviews: 1, copilot_messages: 0 },
    highlights: [
      "5 análises de vagas por mês",
      "1 currículo salvo",
      "Score básico de compatibilidade",
      "Análise ATS básica",
      "Sugestões simples de palavras-chave",
      "Visualização parcial do Career Score",
    ],
    limitations: [
      "Histórico limitado a 30 dias",
      "1 entrevista curta por mês; 5 vagas no Job Hunter e 1 alerta ativo",
      "Sem Matchfy Copilot",
    ],
    cta: "Começar grátis",
  },
  premium: {
    code: "premium",
    name: "Premium",
    tier: 1,
    tagline: "Sua IA pessoal de carreira",
    description: "Análises avançadas, currículos sob medida e treino de entrevista.",
    priceMonthlyCents: 2990,
    priceYearlyCents: 29990,
    badge: "MAIS POPULAR",
    limits: { analyses: 100, resumes: 10, interviews: 20, copilot_messages: 300 },
    highlights: [
      "100 análises de vagas por mês",
      "Até 10 currículos salvos",
      "ATS Advanced Score",
      "Otimização e currículos personalizados",
      "Matchfy Copilot",
      "Simulador de entrevistas",
      "Career Roadmap e Career Score completo",
      "Job Hunter AI e alertas de vagas",
      "Histórico completo",
    ],
    limitations: ["Sem Company e Salary Intelligence", "Sem Smart Application"],
    cta: "Assinar Premium",
  },
  pro: {
    code: "pro",
    name: "Pro",
    tier: 2,
    tagline: "Experiência completa",
    description: "Limites mensais ampliados (uso justo) e inteligência de mercado.",
    priceMonthlyCents: 5990,
    priceYearlyCents: 59990,
    badge: "EXPERIÊNCIA COMPLETA",
    limits: { analyses: 2000, resumes: 100, interviews: 200, copilot_messages: 3000 },
    highlights: [
      "Tudo do Premium",
      "Até 2.000 análises, 100 currículos, 200 simulações e 3.000 mensagens do Copilot por mês",
      "Company Intelligence",
      "Salary Intelligence",
      "Smart Application",
      "Relatórios completos",
      "Acesso antecipado a recursos exclusivos",
    ],
    limitations: [],
    cta: "Assinar Pro",
  },
};

export const LIMIT_LABEL: Record<LimitKey, string> = {
  analyses: "Análises de vagas",
  resumes: "Currículos salvos",
  interviews: "Simulações de entrevista",
  copilot_messages: "Mensagens do Copilot",
};

export function planTier(plan: PlanCode): number {
  return PLANS[plan]?.tier ?? 0;
}

export function planHasFeature(plan: PlanCode, feature: Feature): boolean {
  return planTier(plan) >= planTier(FEATURE_MIN_PLAN[feature]);
}

export function limitFor(plan: PlanCode, key: LimitKey): number {
  return PLANS[plan]?.limits[key] ?? 0;
}

/** Todos os planos têm limites finitos; mantido só por compatibilidade de chamadas antigas. */
export function isUnlimited(_value: number): boolean {
  return false;
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function yearlySavingsPercent(plan: PlanDef): number {
  if (!plan.priceMonthlyCents) return 0;
  const full = plan.priceMonthlyCents * 12;
  return Math.round(((full - plan.priceYearlyCents) / full) * 100);
}
