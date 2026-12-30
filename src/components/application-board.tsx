import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Briefcase, Calendar, GripVertical, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StrategyChecklist } from "@/components/pro-strategy";
import { EmptyState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import {
  applicationColumns,
  applicationMetrics,
  applicationSubmissionLabel,
  applicationSubmissionState,
  boardStatus,
  isDemoJob,
  SUBMISSION_LABEL,
  type BoardStatus,
} from "@/lib/stage5";
import type { Application, ApplicationSubmissionState, Job } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";

export function ApplicationBoard() {
  const { state, moveApplication, upsertApplication, deleteApplication } = useApp();
  const { jobs, getJob, getCompany } = useJobsData();
  const [editing, setEditing] = useState<Application | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const metrics = applicationMetrics(state.applications, state.resumes);
  const history = useQuery({
    queryKey: ["board-interviews", state.account?.id],
    enabled: !!state.account,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("interview_simulations")
        .select("id,job_title,job_data,score,created_at")
        .eq("user_id", state.account?.id ?? "");
      if (error) throw error;
      return data ?? [];
    },
  });
  async function move(id: string, status: BoardStatus) {
    setBusy(true);
    const ok = await moveApplication(id, status);
    if (!ok) toast.error("Não foi possível mover a candidatura.");
    setBusy(false);
  }
  async function save() {
    if (!editing) return;
    setBusy(true);
    const original = state.applications.find((a) => a.id === editing.id);
    if (
      editing.responseAt &&
      (!editing.appliedAt || Date.parse(editing.responseAt) < Date.parse(editing.appliedAt))
    ) {
      toast.error("A data de resposta precisa ser posterior ou igual à data de envio confirmada.");
      setBusy(false);
      return;
    }
    const now = new Date().toISOString();
    const submissionState = applicationSubmissionState(editing);
    const app = {
      ...editing,
      submissionState,
      submissionConfirmedAt:
        submissionState === "confirmed_manual" || submissionState === "internal"
          ? (editing.submissionConfirmedAt ?? editing.appliedAt ?? now)
          : editing.submissionConfirmedAt,
      appliedAt:
        !editing.appliedAt &&
        (submissionState === "confirmed_manual" || submissionState === "internal")
          ? now
          : editing.appliedAt,
      history:
        original?.status !== editing.status
          ? [...(original?.history ?? []), { status: editing.status, at: now }]
          : editing.history,
    };
    if (await upsertApplication(app)) {
      setEditing(null);
      toast.success("Candidatura salva.");
    } else toast.error("Não foi possível salvar a candidatura.");
    setBusy(false);
  }
  const selectedJob = editing ? (getJob(editing.jobId) ?? editing.jobSnapshot) : undefined;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Candidaturas</h1>
          <p className="mt-1 text-muted-foreground">
            Sua jornada, da primeira oportunidade à oferta.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/smart-application">Preparar candidatura</Link>
        </Button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Total de candidaturas", metrics.total],
          ["Entrevistas", metrics.interviews],
          ["Taxa de entrevistas", `${metrics.interviewRate}%`],
          ["Taxa de resposta", `${metrics.responseRate}%`],
          [
            "Tempo médio de resposta",
            metrics.averageDays === null ? "—" : `${metrics.averageDays} dias`,
          ],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-4">
              <p className="text-2xl font-bold tabular-nums">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Taxas calculadas sobre {metrics.submitted} candidaturas com envio confirmado por você (ou
        pelo Matchfy). Salvas/redirecionadas sem confirmação não contam como enviadas.
      </p>
      {state.applications.length > 0 && (
        <section className="grid gap-6 border-y py-5 lg:grid-cols-2">
          <div className="space-y-2">
            <h2 className="font-semibold">Distribuição por etapa</h2>
            {metrics.distribution.map((d) => (
              <div
                key={d.status}
                className="grid grid-cols-[130px_1fr_24px] items-center gap-2 text-xs"
              >
                <span>{d.status}</span>
                <div className="h-2 bg-muted">
                  <div
                    className="h-2 bg-primary"
                    style={{ width: `${(d.count / state.applications.length) * 100}%` }}
                  />
                </div>
                <span>{d.count}</span>
              </div>
            ))}
          </div>
          <div className="space-y-4">
            <div>
              <h2 className="font-semibold">Melhor currículo por taxa de resposta</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {metrics.bestResume
                  ? `${metrics.bestResume.resume.name} · ${Math.round(metrics.bestResume.rate * 100)}% · ${metrics.bestResume.uses} envios confirmados`
                  : "Vincule currículos e registre respostas para comparar resultados."}
              </p>
            </div>
            <div>
              <h2 className="font-semibold">Vagas mais compatíveis</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {metrics.compatible.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3">
                    <span>
                      {getJob(a.jobId)?.title ?? a.jobSnapshot?.title ?? "Vaga arquivada"}
                    </span>
                    <span className="text-primary">{a.score}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
      {!state.applications.length ? (
        <EmptyState
          title="Nenhuma candidatura ainda"
          description="Encontre uma vaga ou prepare uma candidatura para começar seu acompanhamento."
          action={
            <Button asChild>
              <Link to="/jobs">Encontrar vagas</Link>
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto pb-3">
          <div className="grid min-w-[2080px] grid-cols-8 gap-3">
            {applicationColumns.map((column) => {
              const apps = state.applications.filter((a) => boardStatus(a.status) === column);
              return (
                <section
                  key={column}
                  className="min-h-48 border-t-2 border-primary bg-secondary/40 p-3"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain") || dragged;
                    if (id && !busy) void move(id, column);
                    setDragged(null);
                  }}
                >
                  <h2 className="mb-3 flex items-center justify-between text-sm font-semibold">
                    {column}
                    <Badge variant="secondary">{apps.length}</Badge>
                  </h2>
                  <div className="space-y-3">
                    {apps.map((a) => {
                      const job = getJob(a.jobId) ?? a.jobSnapshot;
                      return (
                        <article
                          key={a.id}
                          draggable={!busy}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", a.id);
                            setDragged(a.id);
                          }}
                          className="space-y-3 rounded-lg border bg-card p-3"
                        >
                          <div className="flex items-start gap-2">
                            <GripVertical className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold leading-snug">
                                {job?.title ?? "Vaga arquivada"}
                              </h3>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {a.companyName ?? (job ? getCompany(job.companyId).name : "")}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="secondary">{a.score}% match</Badge>
                            <Badge variant="outline">{applicationSubmissionLabel(a)}</Badge>
                            {isDemoJob(job) && <Badge variant="destructive">Demo</Badge>}
                          </div>
                          {a.interviewAt && (
                            <p className="flex gap-1 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              {new Date(a.interviewAt).toLocaleString("pt-BR")}
                            </p>
                          )}
                          <Select
                            disabled={busy}
                            value={boardStatus(a.status)}
                            onValueChange={(v) => void move(a.id, v as BoardStatus)}
                          >
                            <SelectTrigger
                              className="h-8 text-xs"
                              aria-label={`Mover ${job?.title ?? "candidatura"}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {applicationColumns.map((c) => (
                                <SelectItem value={c} key={c}>
                                  {c}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            className="w-full"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditing({ ...a })}
                          >
                            Detalhes e notas
                          </Button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open && !busy) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedJob?.title ?? "Candidatura"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <p className="text-sm font-medium">Vaga vinculada</p>
                  <Select
                    value={editing.jobId}
                    onValueChange={(id) => {
                      const job = getJob(id);
                      if (job)
                        setEditing({
                          ...editing,
                          jobId: id,
                          jobSnapshot: job,
                          companyName: getCompany(job.companyId).name,
                          interviewId: undefined,
                        });
                    }}
                  >
                    <SelectTrigger aria-label="Vaga vinculada">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {!jobs.some((j) => j.id === editing.jobId) && (
                        <SelectItem value={editing.jobId}>
                          {editing.jobSnapshot?.title ?? "Vaga arquivada"}
                        </SelectItem>
                      )}
                      {jobs.map((job) => (
                        <SelectItem key={job.id} value={job.id}>
                          {job.title} — {getCompany(job.companyId).name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Status</p>
                  <Select
                    value={boardStatus(editing.status)}
                    onValueChange={(v) => setEditing({ ...editing, status: v as BoardStatus })}
                  >
                    <SelectTrigger aria-label="Status da candidatura">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {applicationColumns.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Estado do envio</p>
                  <Select
                    value={applicationSubmissionState(editing)}
                    onValueChange={(v) =>
                      setEditing({ ...editing, submissionState: v as ApplicationSubmissionState })
                    }
                  >
                    <SelectTrigger aria-label="Estado do envio">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["saved", "redirected", "confirmed_manual"] as const).map((state) => (
                        <SelectItem key={state} value={state}>
                          {SUBMISSION_LABEL[state]}
                        </SelectItem>
                      ))}
                      {applicationSubmissionState(editing) === "internal" && (
                        <SelectItem value="internal">{SUBMISSION_LABEL.internal}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    O Matchfy não envia candidaturas por você hoje; confirme manualmente após se
                    candidatar no canal oficial.
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Currículo vinculado</p>
                  <Select
                    value={editing.resumeId ?? "none"}
                    onValueChange={(v) =>
                      setEditing({ ...editing, resumeId: v === "none" ? undefined : v })
                    }
                  >
                    <SelectTrigger aria-label="Currículo vinculado">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nenhum</SelectItem>
                      {state.resumes.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <label className="space-y-2 text-sm font-medium">
                  Data de envio confirmada por você
                  <Input
                    type="date"
                    value={editing.appliedAt?.slice(0, 10) ?? ""}
                    onChange={(e) => setEditing({ ...editing, appliedAt: e.target.value })}
                  />
                </label>
                <label className="space-y-2 text-sm font-medium">
                  Data de resposta
                  <Input
                    type="date"
                    min={editing.appliedAt?.slice(0, 10)}
                    value={editing.responseAt?.slice(0, 10) ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, responseAt: e.target.value || undefined })
                    }
                  />
                </label>
                <label className="space-y-2 text-sm font-medium">
                  Próxima entrevista
                  <Input
                    type="datetime-local"
                    value={editing.interviewAt?.slice(0, 16) ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, interviewAt: e.target.value || undefined })
                    }
                  />
                </label>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Simulação vinculada</p>
                  <Select
                    value={editing.interviewId ?? "none"}
                    onValueChange={(v) =>
                      setEditing({ ...editing, interviewId: v === "none" ? undefined : v })
                    }
                  >
                    <SelectTrigger aria-label="Simulação vinculada">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nenhuma</SelectItem>
                      {history.data
                        ?.filter((i) => (i.job_data as unknown as Job).id === editing.jobId)
                        .map((i) => (
                          <SelectItem key={i.id} value={i.id}>
                            {i.job_title} · {i.score ?? "Em andamento"}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {history.isError && (
                    <p className="text-xs text-destructive">
                      Não foi possível carregar entrevistas.
                    </p>
                  )}
                </div>
              </div>
              <label className="block space-y-2 text-sm font-medium">
                Notas
                <Textarea
                  rows={4}
                  value={editing.notes}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                />
              </label>
              {editing.presentation && (
                <label className="block space-y-2 text-sm font-medium">
                  Apresentação
                  <Textarea
                    rows={4}
                    value={editing.presentation}
                    onChange={(e) => setEditing({ ...editing, presentation: e.target.value })}
                  />
                </label>
              )}
              {editing.checklist?.length && (
                <StrategyChecklist
                  items={editing.checklist}
                  onChange={(items) => setEditing({ ...editing, checklist: items })}
                />
              )}
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => void save()}>
                  <Save className="mr-2 h-4 w-4" />
                  {busy ? "Salvando…" : "Salvar alterações"}
                </Button>
                {selectedJob && (
                  <Button asChild variant="outline">
                    <Link to="/interview-simulator" search={{ jobId: selectedJob.id }}>
                      Treinar entrevista
                    </Link>
                  </Button>
                )}
                {editing.resumeId && (
                  <Button asChild variant="outline">
                    <Link to="/resume/$resumeId/edit" params={{ resumeId: editing.resumeId }}>
                      Abrir currículo
                    </Link>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => {
                    deleteApplication(editing.id);
                    setEditing(null);
                  }}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remover
                </Button>
              </div>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Briefcase className="h-3 w-3" />
                Vaga vinculada: {selectedJob?.title ?? editing.jobId}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
