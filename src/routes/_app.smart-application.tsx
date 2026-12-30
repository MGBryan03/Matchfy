import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Send, ArrowRight, ArrowLeft, Save, Sparkles, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { JobPicker, ResumeSelect, PROFILE_SOURCE, useResumeSource } from "@/components/ats-pickers";
import { ProStrategy, StrategyChecklist } from "@/components/pro-strategy";
import { ResumePreview, exportResumePdf } from "@/components/resume-preview";
import { EmptyState, LoadingState, ErrorState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { useStrategies } from "@/lib/strategies";
import { generateCareerStrategy } from "@/lib/stage5.functions";
import type { Strategy, StrategyData } from "@/lib/stage5";
import type { Application, Job } from "@/lib/types";
import type { Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import {
  analyzeAtsAdvanced,
  buildOptimizations,
  applyOptimization,
  prioritizeForJob,
} from "@/services/ats-advanced";
import { calculateMatch } from "@/services/matching";
import { isDemoJob } from "@/lib/stage5";
import { createResume } from "@/services/ats";
import { uid } from "@/lib/profile-utils";
const steps = [
  "Analisar vaga",
  "Calcular match",
  "Pontos fracos",
  "Otimizar currículo",
  "Currículo personalizado",
  "Apresentação profissional",
  "Simular entrevista",
  "Checklist",
  "Salvar candidatura",
];
export const Route = createFileRoute("/_app/smart-application")({
  validateSearch: (s) => z.object({ jobId: z.string().optional() }).parse(s),
  head: () => ({
    meta: [
      { title: "Smart Application — Matchfy" },
      {
        name: "description",
        content:
          "Prepare sua candidatura com match, ATS, currículo personalizado, apresentação e entrevista.",
      },
      { property: "og:title", content: "Smart Application — Matchfy" },
      { property: "og:description", content: "Uma candidatura conectada do início ao fim." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SmartPage,
});
function SmartPage() {
  const { state, reloadData } = useApp();
  const { getCompany, getJob } = useJobsData();
  const saved = useStrategies("application");
  const generate = useServerFn(generateCareerStrategy);
  const search = Route.useSearch();
  const [job, setJob] = useState<Job | null>(null);
  const [resumeId, setResumeId] = useState(PROFILE_SOURCE);
  const source = useResumeSource(resumeId);
  const [active, setActive] = useState<Strategy | null>(null);
  const [busy, setBusy] = useState(false);
  const [presentation, setPresentation] = useState("");
  const interviews = useQuery({
    queryKey: ["smart-interviews", state.account?.id],
    enabled: !!state.account,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("interview_simulations")
        .select("id,job_title,job_data,status,score,created_at")
        .eq("user_id", state.account?.id ?? "")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const step = active?.data.step ?? 0;
  const selectedJob = job ?? (search.jobId ? getJob(search.jobId) : undefined);
  async function begin() {
    if (!selectedJob || !source) return;
    if (isDemoJob(selectedJob)) {
      toast.error("Vaga demo: preparação de candidatura bloqueada.");
      return;
    }
    setBusy(true);
    try {
      const analysis = analyzeAtsAdvanced(source.content, selectedJob);
      const draft = await saved.save(
        `${selectedJob.title} · ${getCompany(selectedJob.companyId).name}`,
        {
          job: selectedJob,
          company: getCompany(selectedJob.companyId).name,
          sourceResumeId: source.resumeId,
          content: source.content,
          analysis,
          match: calculateMatch(state.profile, selectedJob).score,
          step: 0,
          checklist: [
            {
              id: "cv",
              section: "Currículo",
              text: "Revisar currículo personalizado e contatos.",
              done: false,
            },
            {
              id: "letter",
              section: "Candidatura",
              text: "Revisar a apresentação profissional antes do envio.",
              done: false,
            },
            {
              id: "interview",
              section: "Entrevista",
              text: "Treinar respostas com exemplos reais.",
              done: false,
            },
            {
              id: "send",
              section: "Candidatura",
              text: "Confirmar prazo e canal oficial de candidatura.",
              done: false,
            },
          ],
        },
      );
      setActive(draft);
      setPresentation("");
    } catch {
      toast.error("Não foi possível salvar a preparação.");
    } finally {
      setBusy(false);
    }
  }
  async function persist(data: StrategyData) {
    if (!active) return;
    setBusy(true);
    try {
      setActive(await saved.save(active.title, data, active.id));
    } catch {
      toast.error("Não foi possível salvar o progresso.");
    } finally {
      setBusy(false);
    }
  }
  async function next() {
    if (!active) return;
    if (step === 5 && !presentation.trim()) {
      toast.error("Escreva ou gere a apresentação antes de continuar.");
      return;
    }
    await persist({
      ...active.data,
      step: Math.min(8, step + 1),
      presentation: step === 5 ? presentation : active.data.presentation,
    });
  }
  async function ai() {
    if (!active) return;
    setBusy(true);
    try {
      const result = await generate({
        data: {
          kind: "presentation",
          facts: JSON.stringify({ job: active.data.job, resume: active.data.content }),
        },
      });
      if (!result.ok) throw new Error(result.error);
      const parsed = z.object({ text: z.string().min(1) }).parse(JSON.parse(result.output));
      setPresentation(parsed.text);
      setActive(
        await saved.save(active.title, { ...active.data, presentation: parsed.text }, active.id),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível criar a apresentação.");
    } finally {
      setBusy(false);
    }
  }
  async function finalize() {
    if (!active?.data.job || !active.data.content) return;
    setBusy(true);
    try {
      const resume = createResume({
        name: `${active.data.job.title} — candidatura`,
        content: active.data.content,
        job: active.data.job,
        ...(active.data.company ? { companyName: active.data.company } : {}),
        ...(active.data.sourceResumeId ? { baseResumeId: active.data.sourceResumeId } : {}),
      });
      resume.status = "Pronto";
      const analysis = analyzeAtsAdvanced(resume.content, active.data.job);
      resume.atsScore = analysis.total;
      const now = new Date().toISOString();
      const application: Application = {
        id: uid("app"),
        jobId: active.data.job.id,
        jobSnapshot: active.data.job,
        companyName: active.data.company,
        resumeId: resume.id,
        status: "Interessado",
        submissionState: "saved",
        appliedAt: "",
        notes: "",
        score: active.data.match ?? 0,
        presentation: active.data.presentation,
        checklist: active.data.checklist,
        interviewId: active.data.interviewId,
        history: [{ status: "Interessado", at: now }],
      };
      const { data: finalized, error } = await supabase.rpc("stage5_finalize_application", {
        strategy_id: active.id,
        resume_payload: resume as unknown as Json,
        application_payload: application as unknown as Json,
        ats_payload: analysis as unknown as Json,
      });
      if (error) throw error;
      const ids = z.object({ applicationId: z.string(), resumeId: z.string() }).parse(finalized);
      await reloadData();
      await saved.refetch();
      setActive({
        ...active,
        data: {
          ...active.data,
          completed: true,
          applicationId: ids.applicationId,
          resumeId: ids.resumeId,
        },
      });
      toast.success("Currículo e candidatura salvos. O envio à empresa é feito por você.");
    } catch {
      toast.error("Não foi possível salvar a candidatura. Seu progresso continua salvo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-bold">
          <Send className="h-7 w-7 shrink-0 text-primary" />
          Smart Application
        </h1>
        <p className="mt-2 text-muted-foreground">Prepare sua candidatura do início ao fim.</p>
      </header>
      <ProStrategy
        feature="SMART_APPLICATION"
        benefits={[
          "Match e diagnóstico ATS da vaga escolhida",
          "Currículo personalizado e apresentação profissional",
          "Entrevista e checklist vinculados à candidatura",
        ]}
      >
        {!active ? (
          <section className="space-y-5 border-y py-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <h2 className="font-semibold">Vaga</h2>
                <JobPicker initialJobId={search.jobId} onPick={setJob} />
                {selectedJob && (
                  <p className="text-sm text-primary">
                    {selectedJob.title}
                    {isDemoJob(selectedJob) ? " · Demo — candidatura bloqueada" : ""}
                  </p>
                )}
              </div>
              <div className="space-y-3">
                <h2 className="font-semibold">Currículo</h2>
                <ResumeSelect value={resumeId} onChange={setResumeId} />
              </div>
            </div>
            <Button
              disabled={!selectedJob || !source || busy || isDemoJob(selectedJob)}
              onClick={() => void begin()}
            >
              <ArrowRight className="mr-2 h-4 w-4" />
              Preparar candidatura
            </Button>
          </section>
        ) : active.data.completed ? (
          <section className="space-y-4 border-y py-8">
            <h2 className="text-2xl font-semibold">Candidatura preparada</h2>
            <p>{active.title}</p>
            <p className="text-sm text-muted-foreground">
              Seu currículo personalizado e a preparação foram salvos. A candidatura está em
              Interessado; registre o envio quando se candidatar pelo canal oficial da empresa.
            </p>
            <Button asChild>
              <Link to="/candidaturas">Acompanhar candidatura</Link>
            </Button>
            <Button variant="outline" onClick={() => setActive(null)}>
              Preparar outra vaga
            </Button>
          </section>
        ) : (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">{active.title}</h2>
              <Button variant="ghost" disabled={busy} onClick={() => setActive(null)}>
                Voltar às preparações
              </Button>
            </div>
            <Progress value={((step + 1) / 9) * 100} />
            <p className="text-sm text-muted-foreground">Etapa {step + 1} de 9</p>
            <h3 className="text-2xl font-semibold">{steps[step]}</h3>
            {step === 0 && active.data.job && (
              <div className="space-y-3">
                <p>
                  {active.data.job.title} · {active.data.job.location} · {active.data.job.seniority}
                </p>
                <p className="max-h-72 overflow-auto whitespace-pre-wrap text-sm text-muted-foreground">
                  {active.data.job.description}
                </p>
                <ul className="list-disc space-y-2 pl-5 text-sm">
                  {active.data.job.requirements.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {step === 1 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="border-l-4 border-primary bg-accent p-6">
                  <p>Match com seu perfil</p>
                  <p className="mt-2 text-4xl font-bold">{active.data.match}%</p>
                </div>
                <div className="border-l-4 border-success bg-secondary p-6">
                  <p>Score ATS do currículo</p>
                  <p className="mt-2 text-4xl font-bold">{active.data.analysis?.total}/100</p>
                </div>
              </div>
            )}
            {step === 2 && (
              <div className="space-y-4">
                {active.data.analysis?.issues.length ? (
                  active.data.analysis.issues.map((i, n) => (
                    <article key={n} className="border-l-2 border-warning pl-4">
                      <h4 className="font-medium">{i.problem}</h4>
                      <p className="mt-1 text-sm text-muted-foreground">{i.recommendation}</p>
                    </article>
                  ))
                ) : (
                  <p>Nenhum problema crítico identificado nesta análise.</p>
                )}
                <Button asChild variant="outline">
                  <Link to="/roadmap">Desenvolver lacunas no Roadmap</Link>
                </Button>
              </div>
            )}
            {step === 3 && active.data.content && active.data.job && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Somente competências e experiências que já estão no currículo serão reorganizadas.
                </p>
                {buildOptimizations(active.data.content, active.data.job).map((o) => (
                  <article key={o.id} className="space-y-2 rounded-lg border p-4">
                    <h4 className="font-medium">{o.section}</h4>
                    <p className="text-sm text-muted-foreground">{o.original}</p>
                    <p className="text-sm">{o.suggested}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        if (active.data.content)
                          void persist({
                            ...active.data,
                            content: applyOptimization(active.data.content, o),
                          });
                      }}
                    >
                      Aplicar sugestão
                    </Button>
                  </article>
                ))}
                <Button
                  disabled={busy}
                  onClick={() => {
                    if (active.data.content && active.data.job)
                      void persist({
                        ...active.data,
                        content: prioritizeForJob(active.data.content, active.data.job),
                      });
                  }}
                >
                  Priorizar experiências para esta vaga
                </Button>
              </div>
            )}
            {step === 4 && active.data.content && (
              <div className="space-y-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    if (active.data.content) exportResumePdf(active.data.content, active.title);
                  }}
                >
                  Exportar currículo PDF
                </Button>
                <div className="max-h-[650px] overflow-auto border">
                  <ResumePreview content={active.data.content} />
                </div>
              </div>
            )}
            {step === 5 && (
              <div className="space-y-3">
                <Textarea
                  aria-label="Apresentação profissional"
                  rows={7}
                  value={presentation}
                  onChange={(e) => setPresentation(e.target.value)}
                  placeholder="Escreva sua apresentação com suas experiências reais…"
                />
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy} variant="outline" onClick={() => void ai()}>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Gerar apresentação com IA
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void navigator.clipboard
                        .writeText(presentation)
                        .then(() => toast.success("Apresentação copiada."))
                        .catch(() => toast.error("Não foi possível copiar."))
                    }
                  >
                    <Copy className="mr-2 h-4 w-4" />
                    Copiar
                  </Button>
                </div>
              </div>
            )}
            {step === 6 && (
              <div className="space-y-4">
                <Button asChild variant="outline">
                  <Link to="/interview-simulator" search={{ jobId: active.data.job?.id }}>
                    Treinar entrevista desta vaga
                  </Link>
                </Button>
                <p className="text-sm text-muted-foreground">
                  Seu progresso está salvo. Depois do treino, vincule a entrevista abaixo.
                </p>
                <Select
                  value={active.data.interviewId ?? "none"}
                  onValueChange={(v) =>
                    void persist({ ...active.data, interviewId: v === "none" ? undefined : v })
                  }
                >
                  <SelectTrigger aria-label="Vincular entrevista">
                    <SelectValue placeholder="Escolher entrevista" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Ainda não vincular</SelectItem>
                    {interviews.data
                      ?.filter((i) => (i.job_data as unknown as Job).id === active.data.job?.id)
                      .map((i) => (
                        <SelectItem value={i.id} key={i.id}>
                          {i.job_title} · {i.score ?? "Em andamento"} ·{" "}
                          {new Date(i.created_at).toLocaleDateString("pt-BR")}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Button variant="ghost" onClick={() => void interviews.refetch()}>
                  Atualizar entrevistas
                </Button>
                {interviews.isError && <ErrorState onRetry={() => void interviews.refetch()} />}
              </div>
            )}
            {step === 7 && (
              <StrategyChecklist
                items={active.data.checklist ?? []}
                disabled={busy}
                onChange={(items) => void persist({ ...active.data, checklist: items })}
              />
            )}
            {step === 8 && (
              <div className="space-y-3">
                <p>
                  O currículo personalizado, a análise ATS, a apresentação e seu checklist serão
                  vinculados a uma candidatura.
                </p>
                <p className="text-sm text-muted-foreground">
                  Nada será enviado automaticamente à empresa.
                </p>
                <Button disabled={busy} onClick={() => void finalize()}>
                  {busy ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Salvar candidatura
                </Button>
              </div>
            )}
            <div className="flex justify-between gap-3 border-t pt-5">
              <Button
                variant="outline"
                disabled={step === 0 || busy}
                onClick={() => void persist({ ...active.data, step: Math.max(0, step - 1) })}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Anterior
              </Button>
              {step < 8 && (
                <Button disabled={busy} onClick={() => void next()}>
                  {busy ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="mr-2 h-4 w-4" />
                  )}
                  Continuar
                </Button>
              )}
            </div>
          </section>
        )}
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Preparações salvas</h2>
          {saved.isLoading ? (
            <LoadingState />
          ) : saved.isError ? (
            <ErrorState onRetry={() => void saved.refetch()} />
          ) : !saved.data?.length ? (
            <EmptyState
              title="Nenhuma preparação ainda"
              description="Escolha uma vaga para começar uma candidatura estratégica."
            />
          ) : (
            saved.data.map((s) => (
              <article
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {s.data.completed
                      ? "Candidatura salva"
                      : `Etapa ${(s.data.step ?? 0) + 1} de 9`}
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setActive(s);
                    setPresentation(s.data.presentation ?? "");
                  }}
                >
                  Retomar
                </Button>
              </article>
            ))
          )}
        </section>
      </ProStrategy>
    </div>
  );
}
