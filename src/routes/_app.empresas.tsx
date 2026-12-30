import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Building2, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EMPTY_RECRUIT_WORKSPACE,
  PIPELINE_STAGES,
  RECRUIT_STORAGE_KEY,
  isValidOrgSlug,
  moveApplication,
  orgSlugFromName,
  parseRecruitWorkspace,
  pipelineCounts,
  publishBlockers,
  type OrgRole,
  type PipelineStage,
  type RecruitWorkspace,
} from "@/lib/recruit";

export const Route = createFileRoute("/_app/empresas")({
  head: () => ({
    meta: [
      { title: "Portal da empresa (local) — Matchfy" },
      {
        name: "description",
        content:
          "Área do recrutador em preparação: dados locais, backend de empresas ainda não ativado.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: EmpresasPage,
});

function EmpresasPage() {
  const [ws, setWs] = useState<RecruitWorkspace>(EMPTY_RECRUIT_WORKSPACE);
  const [orgName, setOrgName] = useState("");
  const [orgWebsite, setOrgWebsite] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<OrgRole>("recruiter");
  const [jobTitle, setJobTitle] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jobModel, setJobModel] = useState<"Presencial" | "Híbrido" | "Remoto">("Híbrido");
  const [jobDescription, setJobDescription] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [candidateJob, setCandidateJob] = useState("");

  useEffect(() => {
    setWs(parseRecruitWorkspace(localStorage.getItem(RECRUIT_STORAGE_KEY)));
  }, []);
  const save = (next: RecruitWorkspace) => {
    setWs(next);
    localStorage.setItem(RECRUIT_STORAGE_KEY, JSON.stringify(next));
  };
  const blockers = useMemo(() => publishBlockers(ws), [ws]);
  const counts = useMemo(() => pipelineCounts(ws), [ws]);

  function createOrg() {
    const name = orgName.trim();
    if (name.length < 2) {
      toast.error("Informe o nome da empresa.");
      return;
    }
    const slug = orgSlugFromName(name);
    if (!isValidOrgSlug(slug)) {
      toast.error("Nome gera um endereço inválido; ajuste o nome.");
      return;
    }
    save({
      ...ws,
      organization: {
        id: crypto.randomUUID(),
        name,
        slug,
        website: orgWebsite.trim(),
        verification: "unverified",
        createdAt: new Date().toISOString(),
      },
    });
    toast.success("Organização salva neste navegador (ainda não é conta de empresa real).");
  }

  function inviteMember() {
    if (!ws.organization) return;
    const email = memberEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("E-mail inválido.");
      return;
    }
    if (ws.members.some((m) => m.email === email)) {
      toast.info("Este e-mail já está na lista local.");
      return;
    }
    save({
      ...ws,
      members: [
        ...ws.members,
        {
          id: crypto.randomUUID(),
          orgId: ws.organization.id,
          email,
          role: memberRole,
          status: "invited",
        },
      ],
    });
    setMemberEmail("");
    toast.success(
      "Convite registrado localmente. Nenhum e-mail foi enviado (backend não ativado).",
    );
  }

  function createJob() {
    if (!ws.organization) return;
    if (jobTitle.trim().length < 3 || jobDescription.trim().length < 20) {
      toast.error("Informe título e descrição com pelo menos 20 caracteres.");
      return;
    }
    const now = new Date().toISOString();
    save({
      ...ws,
      jobs: [
        {
          id: crypto.randomUUID(),
          orgId: ws.organization.id,
          title: jobTitle.trim(),
          location: jobLocation.trim() || "Não informado",
          workModel: jobModel,
          description: jobDescription.trim(),
          status: "draft",
          createdAt: now,
          updatedAt: now,
        },
        ...ws.jobs,
      ],
    });
    setJobTitle("");
    setJobDescription("");
    toast.success("Vaga salva como rascunho local. Ela NÃO foi publicada.");
  }

  function addCandidate() {
    const jobId = candidateJob || ws.jobs[0]?.id;
    if (!jobId || candidateName.trim().length < 2) {
      toast.error("Crie uma vaga e informe o nome do candidato.");
      return;
    }
    save({
      ...ws,
      applications: [
        {
          id: crypto.randomUUID(),
          jobId,
          candidateName: candidateName.trim(),
          candidateEmail: "",
          stage: "applied",
          notes: "",
          createdAt: new Date().toISOString(),
        },
        ...ws.applications,
      ],
    });
    setCandidateName("");
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Building2 className="h-6 w-6 text-primary" aria-hidden /> Portal da empresa
        </h1>
        <p className="text-sm text-muted-foreground">
          Prepare organização, equipe, vagas e pipeline enquanto o backend de empresas não é
          ativado.
        </p>
      </div>

      <Alert>
        <AlertTriangle className="h-4 w-4" aria-hidden />
        <AlertTitle>Backend de empresas NÃO ativado — modo local</AlertTitle>
        <AlertDescription>
          Tudo nesta tela fica salvo apenas neste navegador: nenhuma vaga é publicada, nenhum
          convite é enviado e nenhum candidato real é contatado. A ativação exige aplicar a
          migration
          <code> 0007_matchfy_recruit.sql</code>, verificação da empresa e revisão de RLS.
          {blockers.length > 0 && <> Pendências para publicar: {blockers.join(" ")}</>}
        </AlertDescription>
      </Alert>

      {!ws.organization ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Criar organização (local)</CardTitle>
            <CardDescription>
              Você poderá migrar estes dados quando o backend for ativado.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="org-name">Nome da empresa</Label>
              <Input
                id="org-name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Ex.: Empresa Exemplo LTDA"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-site">Site (opcional)</Label>
              <Input
                id="org-site"
                value={orgWebsite}
                onChange={(e) => setOrgWebsite(e.target.value)}
                placeholder="https://…"
              />
            </div>
            <Button onClick={createOrg} className="sm:col-span-2 sm:w-fit">
              <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Salvar organização local
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <p className="font-semibold">{ws.organization.name}</p>
                <p className="text-sm text-muted-foreground">
                  /{ws.organization.slug} · verificação:{" "}
                  {ws.organization.verification === "verified" ? "verificada" : "não verificada"}
                </p>
              </div>
              <Badge variant="secondary">Local — não publicado</Badge>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4" aria-hidden /> Equipe (convites locais)
                </CardTitle>
                <CardDescription>Nenhum e-mail é enviado neste modo.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                  <Input
                    placeholder="email@empresa.com"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    aria-label="E-mail do membro"
                  />
                  <Select value={memberRole} onValueChange={(v) => setMemberRole(v as OrgRole)}>
                    <SelectTrigger className="w-36" aria-label="Papel">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="recruiter">Recrutador</SelectItem>
                      <SelectItem value="viewer">Somente leitura</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" onClick={inviteMember}>
                    Registrar
                  </Button>
                </div>
                {ws.members.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum membro registrado.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {ws.members.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-md border p-2.5"
                      >
                        <span>
                          {m.email}{" "}
                          <Badge variant="outline" className="ml-1">
                            {m.role}
                          </Badge>
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remover ${m.email}`}
                          onClick={() =>
                            save({ ...ws, members: ws.members.filter((x) => x.id !== m.id) })
                          }
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Nova vaga (rascunho local)</CardTitle>
                <CardDescription>
                  Publicação real só após backend + verificação da empresa.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input
                  placeholder="Título da vaga"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  aria-label="Título da vaga"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Cidade/UF"
                    value={jobLocation}
                    onChange={(e) => setJobLocation(e.target.value)}
                    aria-label="Local"
                  />
                  <Select value={jobModel} onValueChange={(v) => setJobModel(v as typeof jobModel)}>
                    <SelectTrigger aria-label="Modalidade">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Presencial">Presencial</SelectItem>
                      <SelectItem value="Híbrido">Híbrido</SelectItem>
                      <SelectItem value="Remoto">Remoto</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Textarea
                  placeholder="Descrição e requisitos…"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  rows={4}
                  aria-label="Descrição"
                />
                <Button onClick={createJob}>
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Salvar rascunho local
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vagas locais e pipeline</CardTitle>
              <CardDescription>
                {PIPELINE_STAGES.map((s) => `${s.label}: ${counts[s.code]}`).join(" · ")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {ws.jobs.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum rascunho ainda.</p>
              ) : (
                ws.jobs.map((job) => (
                  <div key={job.id} className="rounded-md border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        {job.title}{" "}
                        <span className="text-sm font-normal text-muted-foreground">
                          · {job.location} · {job.workModel}
                        </span>
                      </p>
                      <Badge variant="secondary">Rascunho local</Badge>
                    </div>
                    <ul className="mt-3 space-y-2">
                      {ws.applications
                        .filter((a) => a.jobId === job.id)
                        .map((a) => (
                          <li
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-sm"
                          >
                            <span>{a.candidateName}</span>
                            <Select
                              value={a.stage}
                              onValueChange={(v) =>
                                save(moveApplication(ws, a.id, v as PipelineStage))
                              }
                            >
                              <SelectTrigger
                                className="w-44"
                                aria-label={`Etapa de ${a.candidateName}`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PIPELINE_STAGES.map((s) => (
                                  <SelectItem key={s.code} value={s.code}>
                                    {s.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </li>
                        ))}
                      {ws.applications.every((a) => a.jobId !== job.id) && (
                        <li className="text-sm text-muted-foreground">
                          Sem candidatos locais nesta vaga.
                        </li>
                      )}
                    </ul>
                  </div>
                ))
              )}
              <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                <Input
                  placeholder="Nome do candidato (teste local)"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  aria-label="Nome do candidato"
                />
                <Select
                  value={candidateJob || ws.jobs[0]?.id || ""}
                  onValueChange={setCandidateJob}
                >
                  <SelectTrigger className="w-52" aria-label="Vaga do candidato">
                    <SelectValue placeholder="Vaga" />
                  </SelectTrigger>
                  <SelectContent>
                    {ws.jobs.map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {j.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={addCandidate} disabled={ws.jobs.length === 0}>
                  Adicionar ao pipeline
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
