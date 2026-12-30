/**
 * Portal da empresa/recrutador — LOCAL-FIRST e NÃO ativado.
 * Sem a migration 0007 aplicada e sem backend de organizações, tudo fica
 * neste navegador (localStorage), nada é publicado e nenhum candidato real
 * é contatado. A UI deve deixar isso explícito em todas as telas.
 */
export const RECRUIT_BACKEND_ACTIVATED = false as const;
export const RECRUIT_STORAGE_KEY = "matchfy:recruit-local:v1";

export type OrgRole = "owner" | "admin" | "recruiter" | "viewer";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type RecruitJobStatus = "draft" | "published_local" | "paused" | "closed";
export type PipelineStage = "applied" | "screening" | "interview" | "offer" | "hired" | "rejected";

export const PIPELINE_STAGES: { code: PipelineStage; label: string }[] = [
  { code: "applied", label: "Candidatou-se" },
  { code: "screening", label: "Triagem" },
  { code: "interview", label: "Entrevista" },
  { code: "offer", label: "Proposta" },
  { code: "hired", label: "Contratado" },
  { code: "rejected", label: "Não seguiu" },
];

export interface RecruitOrganization {
  id: string;
  name: string;
  slug: string;
  website: string;
  verification: VerificationStatus;
  createdAt: string;
}
export interface RecruitMember {
  id: string;
  orgId: string;
  email: string;
  role: OrgRole;
  status: "active" | "invited";
}
export interface RecruitJob {
  id: string;
  orgId: string;
  title: string;
  location: string;
  workModel: "Presencial" | "Híbrido" | "Remoto";
  description: string;
  status: RecruitJobStatus;
  createdAt: string;
  updatedAt: string;
}
export interface RecruitApplication {
  id: string;
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  stage: PipelineStage;
  notes: string;
  createdAt: string;
}
export interface RecruitWorkspace {
  version: 1;
  organization: RecruitOrganization | null;
  members: RecruitMember[];
  jobs: RecruitJob[];
  applications: RecruitApplication[];
}

export const EMPTY_RECRUIT_WORKSPACE: RecruitWorkspace = {
  version: 1,
  organization: null,
  members: [],
  jobs: [],
  applications: [],
};

const PERMISSIONS: Record<OrgRole, string[]> = {
  owner: [
    "org:edit",
    "members:invite",
    "members:remove",
    "jobs:create",
    "jobs:publish",
    "applications:move",
    "applications:view",
  ],
  admin: [
    "org:edit",
    "members:invite",
    "jobs:create",
    "jobs:publish",
    "applications:move",
    "applications:view",
  ],
  recruiter: ["jobs:create", "applications:move", "applications:view"],
  viewer: ["applications:view"],
};

export function canRecruit(role: OrgRole, permission: string): boolean {
  return (PERMISSIONS[role] ?? []).includes(permission);
}

export function isValidOrgSlug(slug: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/.test(slug);
}

export function orgSlugFromName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "empresa"
  );
}

/** Publicar de verdade exige backend + empresa verificada. Local = rascunho visível só aqui. */
export function publishBlockers(ws: RecruitWorkspace): string[] {
  const blockers: string[] = [];
  if (!RECRUIT_BACKEND_ACTIVATED)
    blockers.push("Backend de empresas não ativado (migration 0007 não aplicada).");
  if (!ws.organization) blockers.push("Crie a organização primeiro.");
  else if (ws.organization.verification !== "verified")
    blockers.push("Empresa ainda não verificada.");
  return blockers;
}

export function moveApplication(
  ws: RecruitWorkspace,
  applicationId: string,
  stage: PipelineStage,
): RecruitWorkspace {
  return {
    ...ws,
    applications: ws.applications.map((a) => (a.id === applicationId ? { ...a, stage } : a)),
  };
}

export function pipelineCounts(
  ws: RecruitWorkspace,
  jobId?: string,
): Record<PipelineStage, number> {
  const counts = Object.fromEntries(PIPELINE_STAGES.map((s) => [s.code, 0])) as Record<
    PipelineStage,
    number
  >;
  for (const a of ws.applications) if (!jobId || a.jobId === jobId) counts[a.stage] += 1;
  return counts;
}

export function parseRecruitWorkspace(raw: string | null): RecruitWorkspace {
  if (!raw) return EMPTY_RECRUIT_WORKSPACE;
  try {
    const parsed = JSON.parse(raw) as Partial<RecruitWorkspace>;
    if (parsed.version !== 1) return EMPTY_RECRUIT_WORKSPACE;
    return {
      version: 1,
      organization: parsed.organization ?? null,
      members: Array.isArray(parsed.members) ? parsed.members : [],
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
    };
  } catch {
    return EMPTY_RECRUIT_WORKSPACE;
  }
}
