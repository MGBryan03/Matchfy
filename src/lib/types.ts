export type WorkModel = "Presencial" | "Híbrido" | "Remoto";
export type Seniority = "Estágio" | "Júnior" | "Pleno" | "Sênior" | "Especialista" | "Liderança";

export interface UserAccount {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  createdAt: string;
}

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  country: string;
  linkedin: string;
  portfolio: string;
  github: string;
}

export interface Experience {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
  responsibilities: string;
  achievements: string;
}

export interface Education {
  id: string;
  institution: string;
  course: string;
  degree: string;
  startDate: string;
  endDate: string;
  current: boolean;
}

export type SkillCategory = "Hard skill" | "Soft skill" | "Ferramenta" | "Tecnologia";

export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
  level: "Básico" | "Intermediário" | "Avançado";
}

export interface Certification {
  id: string;
  name: string;
  institution: string;
  date: string;
}

export interface Language {
  id: string;
  language: string;
  level: "Básico" | "Intermediário" | "Avançado" | "Fluente" | "Nativo";
}

export interface CareerGoal {
  targetRole: string;
  area: string;
  seniority: Seniority | "";
  workModel: WorkModel | "";
  preferredLocation: string;
  salaryExpectation: string;
  bio: string;
  yearsOfExperience: number;
}

export interface Profile {
  personal: PersonalInfo;
  experiences: Experience[];
  education: Education[];
  skills: Skill[];
  certifications: Certification[];
  languages: Language[];
  goal: CareerGoal;
  onboardingCompleted: boolean;
}

export interface Company {
  id: string;
  name: string;
  logo: string;
  description: string;
  website: string;
}

export interface Job {
  id: string;
  companyId: string;
  title: string;
  area: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  desirableRequirements: string[];
  keywords: string[];
  location: string;
  workModel: WorkModel;
  seniority: Seniority;
  minYears: number;
  salaryMin?: number | undefined;
  salaryMax?: number | undefined;
  salaryCurrency?: string | undefined;
  salaryPeriod?: "month" | "year" | "hour" | undefined;
  country?: string | undefined;
  employmentType?: string | undefined;
  source?: string | undefined;
  sourceReliability?: number | undefined;
  expiresAt?: string | undefined;
  lastVerifiedAt?: string | undefined;
  geoRestrictions?: string[] | undefined;
  availabilityStatus?: "active" | "expired" | "paused" | "demo" | undefined;
  duplicateSources?: { source: string; url: string }[] | undefined;
  scamRiskLevel?: "low" | "medium" | "high" | undefined;
  scamSignals?:
    | { code: string; severity: string; title: string; evidence: string; recommendation: string }[]
    | undefined;
  isDemo?: boolean | undefined;
  publishedAt: string;
}

export interface MatchBreakdownItem {
  label: string;
  met: boolean;
  required: boolean;
}

export interface MatchResult {
  jobId: string;
  score: number;
  label: string;
  matched: string[];
  partiallyMatched?: string[] | undefined;
  missing: string[];
  unknownInfo?: string[] | undefined;
  incompatibleConstraints?: string[] | undefined;
  differentials: string[];
  keywords: string[];
  dimensions: { label: string; score: number }[];
  confidence?: "alta" | "media" | "baixa" | undefined;
  coverage?: number | undefined;
  evidences?: { requirement: string; evidence: string; status: "met" | "partial" }[] | undefined;
  recommendations?: string[] | undefined;
  algorithmVersion?: string | undefined;
}

export interface ResumeContent {
  fullName: string;
  headline: string;
  contact: string;
  summary: string;
  skills: string[];
  experiences: {
    id: string;
    company: string;
    role: string;
    period: string;
    bullets: string[];
  }[];
  education: { id: string; line: string }[];
  certifications: string[];
  languages: string[];
  additional: string;
  language?: "pt" | "en" | undefined;
}

export interface Resume {
  id: string;
  name: string;
  baseResumeId?: string | undefined;
  jobId?: string | undefined;
  jobTitle?: string | undefined;
  companyName?: string | undefined;
  atsScore: number;
  content: ResumeContent;
  status: "Rascunho" | "Pronto" | "Enviado";
  mode?: "ats" | "recruiter" | "minimal" | "international" | undefined;
  isPrimary?: boolean | undefined;
  atsAnalysis?: { total: number; analyzedAt: string } | undefined;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | "Interessado"
  | "Currículo enviado"
  | "Em análise"
  | "Etapa técnica"
  | "Aprovado"
  | "Interesse"
  | "Candidatado"
  | "Entrevista"
  | "Processo seletivo"
  | "Oferta"
  | "Recusado";

/**
 * Como a candidatura saiu (ou não) do Matchfy. Nunca inferir envio:
 * - saved: apenas salva/acompanhada no quadro;
 * - redirected: usuário foi ao anúncio original, sem confirmação de envio;
 * - confirmed_manual: usuário confirmou que se candidatou fora do Matchfy;
 * - internal: envio interno confirmado por um canal próprio (não existe hoje).
 */
export type ApplicationSubmissionState = "saved" | "redirected" | "confirmed_manual" | "internal";

export interface Application {
  id: string;
  jobId: string;
  resumeId?: string | undefined;
  status: ApplicationStatus;
  appliedAt: string;
  notes: string;
  score: number;
  jobSnapshot?: Job | undefined;
  companyName?: string | undefined;
  interviewId?: string | undefined;
  interviewAt?: string | undefined;
  responseAt?: string | undefined;
  presentation?: string | undefined;
  checklist?: { id: string; section: string; text: string; done: boolean }[] | undefined;
  history?: { status: ApplicationStatus; at: string }[] | undefined;
  submissionState?: ApplicationSubmissionState | undefined;
  /** Quando o usuário confirmou o envio manual (ou o canal interno confirmou). */
  submissionConfirmedAt?: string | undefined;
  externalUrl?: string | undefined;
}

export interface AppState {
  account: UserAccount | null;
  profile: Profile;
  resumes: Resume[];
  applications: Application[];
  savedJobs: string[];
}
