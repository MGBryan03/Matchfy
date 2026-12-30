import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Mic, Loader2, ArrowRight, RotateCcw, History, GitCompare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { JobPicker } from "@/components/ats-pickers";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { useSubscription } from "@/lib/subscription";
import { startInterview, advanceInterview } from "@/lib/interview.functions";
import {
  interviewTypes,
  seniorities,
  type InterviewSession,
  type InterviewType,
} from "@/lib/stage4";
import { supabase } from "@/integrations/supabase/client";
import type { Job } from "@/lib/types";

export const Route = createFileRoute("/_app/interview-simulator")({
  validateSearch: (s) => z.object({ jobId: z.string().optional() }).parse(s),
  head: () => ({
    meta: [
      { title: "Interview Simulator — Matchfy" },
      {
        name: "description",
        content:
          "Treine entrevistas de RH, técnicas, comportamentais e de liderança e acompanhe sua evolução.",
      },
      { property: "og:title", content: "Interview Simulator — Matchfy" },
      {
        property: "og:description",
        content: "Treino personalizado com avaliação e sugestões para suas respostas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InterviewPage,
});

function InterviewPage() {
  const { state } = useApp();
  const { getJob } = useJobsData();
  const { subscription, remaining, reload, promptUpgrade } = useSubscription();
  const search = Route.useSearch();
  const start = useServerFn(startInterview);
  const advance = useServerFn(advanceInterview);
  const qc = useQueryClient();
  const [job, setJob] = useState<Job | null>(null);
  const [seniority, setSeniority] = useState<string>(state.profile.goal.seniority || "Pleno");
  const [type, setType] = useState<InterviewType>("RH");
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("train");
  const [compareId, setCompareId] = useState("");
  useEffect(() => {
    if (search.jobId && !job) {
      const found = getJob(search.jobId);
      if (found) setJob(found);
    }
  }, [search.jobId, getJob, job]);
  const history = useQuery({
    queryKey: ["interviews", state.account?.id],
    enabled: !!state.account,
    queryFn: async () => {
      const { data, error: e } = await supabase
        .from("interview_simulations")
        .select("*")
        .eq("user_id", state.account?.id ?? "")
        .order("created_at", { ascending: false })
        .limit(100);
      if (e) throw e;
      return (data ?? []) as unknown as InterviewSession[];
    },
  });
  async function turn(current: InterviewSession, text: string | null) {
    setBusy(true);
    setError(null);
    try {
      const result = await advance({
        data: { id: current.id, revision: current.revision, answer: text },
      });
      if (!result.ok) setError(result.error);
      else {
        setSession(result.session);
        setAnswer("");
        void qc.invalidateQueries({ queryKey: ["interviews"] });
      }
    } catch {
      setError("Não foi possível continuar agora. Sua resposta continua nesta tela.");
    } finally {
      setBusy(false);
    }
  }
  async function begin() {
    if (!job) return;
    if (remaining("interviews") <= 0) {
      toast.error("Você usou todas as entrevistas deste mês.");
      return promptUpgrade("INTERVIEW_SIMULATOR");
    }
    setBusy(true);
    setError(null);
    try {
      const result = await start({ data: { job, seniority, type } });
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        return;
      }
      setSession(result.session);
      void reload();
      void qc.invalidateQueries({ queryKey: ["interviews"] });
      await turn(result.session, null);
    } catch {
      setError("Não foi possível iniciar a entrevista.");
      setBusy(false);
    }
  }
  function reopen(s: InterviewSession) {
    setSession(s);
    setJob(s.job_data);
    setType(s.interview_type);
    setSeniority(s.seniority);
    setAnswer("");
    setError(null);
    setTab("train");
  }
  function redo(s: InterviewSession) {
    setSession(null);
    setJob(s.job_data);
    setType(s.interview_type);
    setSeniority(s.seniority);
    setAnswer("");
    setError(null);
    setTab("train");
  }
  const pending = session?.transcript.at(-1);
  const answered = session?.transcript.filter((t) => t.answer !== null).length ?? 0;
  const comparison = history.data?.find((s) => s.id === compareId);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-bold">
          <Mic className="h-7 w-7 text-primary" />
          Interview Simulator
        </h1>
        <p className="mt-1 text-muted-foreground">Treine antes da entrevista real.</p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant="secondary">
          {subscription.plan === "free"
            ? "Free · 1 entrevista curta/mês · 3 perguntas"
            : subscription.plan === "pro"
              ? "Pro · até 200 entrevistas/mês"
              : `Premium · ${remaining("interviews")} entrevistas disponíveis neste mês`}
        </Badge>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="train">
            <Mic className="mr-2 h-4 w-4" />
            Treinar
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="mr-2 h-4 w-4" />
            Histórico
          </TabsTrigger>
        </TabsList>
        <TabsContent value="train" className="space-y-6">
          {!session ? (
            <section className="space-y-5 border-y py-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-3">
                  <Label>Vaga</Label>
                  <JobPicker
                    initialJobId={search.jobId}
                    onPick={(j) => {
                      setJob(j);
                      setSeniority(j.seniority);
                    }}
                  />
                  {job && <p className="text-sm font-medium text-primary">{job.title}</p>}
                </div>
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label>Senioridade</Label>
                    <Select value={seniority} onValueChange={setSeniority}>
                      <SelectTrigger aria-label="Senioridade da entrevista">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {seniorities.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Tipo de entrevista</Label>
                    <Select value={type} onValueChange={(v) => setType(v as InterviewType)}>
                      <SelectTrigger aria-label="Tipo de entrevista">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {interviewTypes.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <Button disabled={!job || busy} onClick={() => void begin()}>
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Mic className="mr-2 h-4 w-4" />
                )}
                Iniciar entrevista
              </Button>
            </section>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">{session.job_title}</h2>
                  <p className="text-sm text-muted-foreground">
                    {session.interview_type} · {session.seniority}
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setSession(null);
                    setError(null);
                  }}
                >
                  Nova entrevista
                </Button>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>{session.report ? "Entrevista concluída" : "Progresso"}</span>
                  <span>
                    {answered}/{session.turn_limit}
                  </span>
                </div>
                <Progress value={(answered / session.turn_limit) * 100} />
              </div>
              {session.report ? (
                <>
                  <section className="space-y-4 border-y py-6">
                    <div className="flex flex-wrap items-center gap-4">
                      <p className="text-4xl font-bold text-primary">{session.score}%</p>
                      <h2 className="text-xl font-semibold">Relatório da entrevista</h2>
                    </div>
                    <p className="text-sm leading-relaxed">{session.report.summary}</p>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {session.report.metrics.map((m) => (
                        <div key={m.label} className="space-y-2">
                          <div className="flex justify-between gap-2 text-sm">
                            <span className="font-medium">{m.label}</span>
                            <span>{m.score}%</span>
                          </div>
                          <Progress value={m.score} />
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {m.reason}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section>
                    <h2 className="mb-4 text-xl font-semibold">
                      Como você poderia responder melhor
                    </h2>
                    <Accordion type="multiple">
                      {session.report.answers.map((a, i) => (
                        <AccordionItem key={i} value={String(i)}>
                          <AccordionTrigger>Resposta {i + 1}</AccordionTrigger>
                          <AccordionContent>
                            <div className="space-y-4">
                              {[
                                ["Resposta original", a.original],
                                ["Pontos fortes", a.strengths],
                                ["Pontos de melhoria", a.improvements],
                                ["Estrutura recomendada", a.structure],
                                ["Exemplo de resposta melhorada", a.improved],
                                ["Por que essa mudança ajuda", a.reason],
                              ].map(([title, text]) => (
                                <div key={title}>
                                  <h3 className="font-semibold">{title}</h3>
                                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                                    {text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </section>
                  <section className="space-y-3">
                    <h2 className="text-lg font-semibold">Próximos passos</h2>
                    <ul className="list-disc space-y-2 pl-5 text-sm">
                      {session.report.nextSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    <Button onClick={() => redo(session)}>
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Refazer entrevista
                    </Button>
                  </section>
                  <section className="space-y-4 border-t pt-5">
                    <h2 className="flex items-center gap-2 text-xl font-semibold">
                      <GitCompare className="h-5 w-5" />
                      Comparar evolução
                    </h2>
                    <Select value={compareId} onValueChange={setCompareId}>
                      <SelectTrigger aria-label="Entrevista para comparar">
                        <SelectValue placeholder="Escolha uma entrevista anterior equivalente" />
                      </SelectTrigger>
                      <SelectContent>
                        {history.data
                          ?.filter(
                            (s) =>
                              s.id !== session.id &&
                              s.report &&
                              s.job_title === session.job_title &&
                              s.interview_type === session.interview_type &&
                              s.seniority === session.seniority,
                          )
                          .map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {new Date(s.created_at).toLocaleString("pt-BR")} · {s.score}%
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    {comparison?.report && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b">
                              <th className="p-2 text-left">Critério</th>
                              <th className="p-2">Anterior</th>
                              <th className="p-2">Atual</th>
                              <th className="p-2">Evolução</th>
                            </tr>
                          </thead>
                          <tbody>
                            {session.report.metrics.map((m) => {
                              const prev =
                                comparison.report?.metrics.find((x) => x.label === m.label)
                                  ?.score ?? 0;
                              const diff = m.score - prev;
                              return (
                                <tr className="border-b" key={m.label}>
                                  <td className="p-2">{m.label}</td>
                                  <td className="p-2 text-center">{prev}%</td>
                                  <td className="p-2 text-center">{m.score}%</td>
                                  <td
                                    className={`p-2 text-center ${diff >= 0 ? "text-success" : "text-destructive"}`}
                                  >
                                    {diff > 0 ? "+" : ""}
                                    {diff} p.p.
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              ) : (
                <section className="space-y-5">
                  {answered > 0 && (
                    <Accordion type="single" collapsible>
                      <AccordionItem value="past">
                        <AccordionTrigger>Respostas anteriores ({answered})</AccordionTrigger>
                        <AccordionContent>
                          <div className="space-y-5">
                            {session.transcript
                              .filter((t) => t.answer !== null)
                              .map((t, i) => (
                                <div className="space-y-2" key={i}>
                                  <h3 className="font-medium">{t.question}</h3>
                                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                                    {t.answer}
                                  </p>
                                  <p className="text-sm">{t.feedback}</p>
                                </div>
                              ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  )}
                  {pending?.answer === null && (
                    <>
                      <div className="space-y-3 border-l-4 border-primary bg-accent p-5">
                        <p className="text-xs font-semibold text-primary">
                          PERGUNTA {answered + 1}
                        </p>
                        <p className="text-lg leading-relaxed">{pending.question}</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="interview-answer">Sua resposta</Label>
                        <Textarea
                          id="interview-answer"
                          rows={7}
                          value={answer}
                          maxLength={8000}
                          disabled={busy}
                          onChange={(e) => setAnswer(e.target.value)}
                          placeholder="Conte sua experiência com suas próprias palavras…"
                        />
                      </div>
                    </>
                  )}
                  <Button
                    disabled={busy || (pending?.answer === null && !answer.trim())}
                    onClick={() =>
                      void turn(session, pending?.answer === null ? answer.trim() : null)
                    }
                  >
                    {busy ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowRight className="mr-2 h-4 w-4" />
                    )}
                    {busy
                      ? "Entrevistador avaliando…"
                      : pending?.answer === null
                        ? answered + 1 === session.turn_limit
                          ? "Finalizar e ver relatório"
                          : "Enviar resposta"
                        : "Continuar entrevista"}
                  </Button>
                </section>
              )}
            </>
          )}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
              {error}
            </div>
          )}
        </TabsContent>
        <TabsContent value="history" className="space-y-4">
          {history.isLoading ? (
            <LoadingState />
          ) : history.isError ? (
            <ErrorState onRetry={() => void history.refetch()} />
          ) : !history.data?.length ? (
            <EmptyState
              title="Seu histórico começa no primeiro treino"
              description="Entrevistas, respostas e relatórios ficam salvos na sua conta."
            />
          ) : (
            history.data.map((s) => (
              <article
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5"
              >
                <div>
                  <h2 className="font-semibold">{s.job_title}</h2>
                  <p className="text-sm text-muted-foreground">
                    {s.interview_type} · {s.seniority} ·{" "}
                    {new Date(s.created_at).toLocaleString("pt-BR")}
                  </p>
                  <p className="text-sm">
                    {s.report
                      ? `${s.score}% · Concluída`
                      : s.status === "processing"
                        ? "Em processamento"
                        : "Em andamento"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => reopen(s)}>
                    {s.report ? "Ver relatório" : "Retomar"}
                  </Button>
                  <Button variant="ghost" onClick={() => redo(s)}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Refazer entrevista
                  </Button>
                </div>
              </article>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
