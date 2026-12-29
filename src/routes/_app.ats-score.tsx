import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, CircleDashed, History, Info, Loader2, ScanSearch, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { JobPicker, PremiumLock, ResumeSourcePicker, type ResumeSource } from "@/components/ats-pickers";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/store";
import { useSubscription } from "@/lib/subscription";
import { analyzeAtsAdvanced, type AdvancedAnalysis, type KeywordInsight } from "@/services/ats-advanced";
import type { Job } from "@/lib/types";
import { useJobsData } from "@/lib/jobs";
import { z } from "zod";

export const Route = createFileRoute("/_app/ats-score")({
  validateSearch: (s) => z.object({ jobId: z.string().optional() }).parse(s),
  head: () => ({
    meta: [
      { title: "ATS Advanced Score — Matchfy" },
      { name: "description", content: "Descubra exatamente como seu currículo se compara aos requisitos da vaga." },
      { property: "og:title", content: "ATS Advanced Score — Matchfy" },
      { property: "og:description", content: "Score 0-100 por hard skills, soft skills, experiência, formação e palavras-chave." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AtsScorePage,
});

interface StoredResult extends AdvancedAnalysis {
  resumeLabel: string;
  jobId?: string | undefined;
  resumeId?: string | undefined;
}

interface HistoryRow {
  id: string;
  score: number | null;
  created_at: string;
  result: StoredResult;
}

function AtsScorePage() {
  const search = Route.useSearch();
  const { getJob } = useJobsData();
  const { state } = useApp();
  const { can, consume, remaining, promptUpgrade } = useSubscription();
  const advanced = can("ATS_ADVANCED");
  const [resume, setResume] = useState<ResumeSource | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  useEffect(() => { if (search.jobId && !job) { const selected = getJob(search.jobId); if (selected) setJob(selected); } }, [search.jobId, getJob, job]);
  const [result, setResult] = useState<StoredResult | null>(null);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState("analyze");
  const [history, setHistory] = useState<HistoryRow[] | null>(null);
  const [historyError, setHistoryError] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!state.account) return;
    setHistoryError(false);
    const { data, error } = await supabase
      .from("ats_analyses")
      .select("id, score, created_at, result")
      .eq("user_id", state.account.id)
      .order("created_at", { ascending: false })
      .limit(advanced ? 100 : 5);
    if (error) return setHistoryError(true);
    setHistory((data ?? []) as unknown as HistoryRow[]);
  }, [state.account, advanced]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function runAnalysis() {
    if (!resume || !job) return;
    if (remaining("analyses") <= 0) {
      toast.error("Você usou todas as análises deste mês.");
      return promptUpgrade("ATS_ADVANCED");
    }
    setRunning(true);
    await new Promise((r) => setTimeout(r, 500));
    const analysis = analyzeAtsAdvanced(resume.content, job);
    const stored: StoredResult = { ...analysis, resumeLabel: resume.label, jobId: job.id, resumeId: resume.resumeId };
    setResult(stored);
    setRunning(false);
    await consume("analyses", { type: "ats_advanced", job: job.title });
    if (state.account) {
      const { error } = await supabase.from("ats_analyses").insert({
        user_id: state.account.id,
        resume_id: resume.resumeId ?? null,
        score: analysis.total,
        result: stored as never,
      });
      if (error) toast.error("Análise feita, mas não foi possível salvar no histórico.");
      else void loadHistory();
    }
  }

  return (
    <TooltipProvider>
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
              <ScanSearch className="h-7 w-7 text-primary" aria-hidden />
              ATS Advanced Score
            </h1>
            {!advanced && <Badge variant="secondary">Análise básica no Free</Badge>}
          </div>
          <p className="text-muted-foreground">
            Descubra exatamente como seu currículo se compara aos requisitos da vaga.
          </p>
        </header>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="analyze">Nova análise</TabsTrigger>
            <TabsTrigger value="history">
              <History className="mr-1.5 h-4 w-4" aria-hidden />
              Histórico
            </TabsTrigger>
          </TabsList>

          <TabsContent value="analyze" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">1. Currículo</CardTitle>
                  <CardDescription>{resume ? `Selecionado: ${resume.label}` : "Escolha ou cole seu currículo."}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResumeSourcePicker onPick={(s) => { setResume(s); toast.success("Currículo selecionado."); }} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">2. Vaga</CardTitle>
                  <CardDescription>{job ? `Selecionada: ${job.title}` : "Escolha uma vaga ou cole a descrição."}</CardDescription>
                </CardHeader>
                <CardContent>
                  <JobPicker onPick={(j) => { setJob(j); toast.success("Vaga selecionada."); }} />
                </CardContent>
              </Card>
            </div>

            <Button size="lg" className="w-full sm:w-auto" disabled={!resume || !job || running} onClick={() => void runAnalysis()}>
              {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              {running ? "Analisando..." : "Analisar compatibilidade"}
            </Button>

            {running && <Skeleton className="h-64 w-full" />}
            {!running && result && <AnalysisView result={result} advanced={advanced} onUpgrade={() => promptUpgrade("ATS_ADVANCED")} />}
          </TabsContent>

          <TabsContent value="history">
            <HistoryView
              rows={history}
              error={historyError}
              limited={!advanced}
              onRetry={() => void loadHistory()}
              onOpen={(r) => { setResult(r.result); setTab("analyze"); }}
            />
          </TabsContent>
        </Tabs>
      </div>
    </TooltipProvider>
  );
}

function AnalysisView({ result, advanced, onUpgrade }: { result: StoredResult; advanced: boolean; onUpgrade: () => void }) {
  const [showWhere, setShowWhere] = useState<string | null>(null);
  const groups = useMemo(() => {
    const by = (s: KeywordInsight["status"]) => result.keywords.filter((k) => k.status === s);
    return { present: by("present"), partial: by("partial"), absent: by("absent") };
  }, [result.keywords]);
  const visibleCategories = advanced ? result.categories : result.categories.slice(0, 2);
  const hiddenCategories = advanced ? [] : result.categories.slice(2);
  const tailorSearch = { resumeId: result.resumeId, jobId: result.jobId };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="grid gap-6 py-6 md:grid-cols-[220px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-xl bg-primary/5 p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Compatibilidade geral</p>
            <p className="mt-2 text-5xl font-bold tabular-nums text-primary">
              {result.total}
              <span className="text-xl text-muted-foreground">/100</span>
            </p>
            <p className="mt-1 text-sm font-medium">{result.label}</p>
            <p className="mt-2 text-xs text-muted-foreground">{result.resumeLabel} × {result.jobTitle}</p>
          </div>
          <div className="space-y-3">
            {visibleCategories.map((c) => <CategoryBar key={c.key} c={c} />)}
            {hiddenCategories.length > 0 && (
              <PremiumLock locked onUnlock={onUpgrade} label="Detalhamento completo no Premium">
                <div className="space-y-3">{hiddenCategories.map((c) => <CategoryBar key={c.key} c={c} />)}</div>
              </PremiumLock>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-primary/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-primary" aria-hidden />
            O que está impedindo você de chegar a 90%?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {result.issues.length === 0 && <p className="text-sm text-muted-foreground">Nenhum problema crítico encontrado. Ótimo trabalho!</p>}
          {result.issues.map((issue, i) => {
            const card = (
              <div className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{issue.problem}</p>
                  <Badge variant={issue.impact === "Alto" ? "default" : "secondary"}>Impacto {issue.impact}</Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground"><strong className="text-foreground">Recomendação:</strong> {issue.recommendation}</p>
                <div className="mt-3">
                  {issue.action === "keywords" ? (
                    <Button size="sm" variant="outline" onClick={() => document.getElementById("keywords")?.scrollIntoView({ behavior: "smooth" })}>
                      Adicionar palavras-chave naturalmente
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/curriculo-inteligente" search={tailorSearch}>
                        {issue.action === "experience" ? "Melhorar esta experiência" : "Otimizar para ATS"}
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            );
            return advanced || i === 0 ? <div key={issue.id}>{card}</div> : (
              <PremiumLock key={issue.id} locked onUnlock={onUpgrade}>{card}</PremiumLock>
            );
          })}
        </CardContent>
      </Card>

      <Card id="keywords">
        <CardHeader>
          <CardTitle>Palavras-chave</CardTitle>
          <CardDescription>{groups.present.length} presentes · {groups.partial.length} parciais · {groups.absent.length} ausentes</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <KeywordColumn title="Presentes" icon={<CheckCircle2 className="h-4 w-4 text-primary" />} items={groups.present} />
          <PremiumLock locked={!advanced} onUnlock={onUpgrade}>
            <KeywordColumn title="Parcialmente presentes" icon={<CircleDashed className="h-4 w-4" />} items={groups.partial} />
          </PremiumLock>
          <PremiumLock locked={!advanced} onUnlock={onUpgrade}>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><XCircle className="h-4 w-4 text-destructive" /> Ausentes</p>
              <ul className="space-y-2">
                {groups.absent.length === 0 && <li className="text-sm text-muted-foreground">Nenhuma.</li>}
                {groups.absent.map((k) => (
                  <li key={k.term} className="rounded-md border p-2 text-sm">
                    <p className="font-medium">{k.term}</p>
                    <p className="text-xs text-muted-foreground">{k.reason}</p>
                    <button type="button" className="mt-1 text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={() => setShowWhere(showWhere === k.term ? null : k.term)}>
                      Ver onde posso adicionar
                    </button>
                    {showWhere === k.term && <p className="mt-1 text-xs">{k.whereToAdd} Só adicione se você realmente tem essa experiência.</p>}
                  </li>
                ))}
              </ul>
            </div>
          </PremiumLock>
        </CardContent>
      </Card>

      {result.suggestedSkills.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Skills sugeridas para desenvolvimento</CardTitle>
            <CardDescription>Não foram adicionadas ao seu currículo — são oportunidades de aprendizado.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {result.suggestedSkills.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}
          </CardContent>
        </Card>
      )}

      <Button asChild size="lg">
        <Link to="/curriculo-inteligente" search={tailorSearch}>Criar currículo para esta vaga</Link>
      </Button>
    </div>
  );
}

function CategoryBar({ c }: { c: AdvancedAnalysis["categories"][number] }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="flex items-center gap-1.5">
          {c.label}
          <Tooltip>
            <TooltipTrigger aria-label={`Sobre ${c.label}`}><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
            <TooltipContent className="max-w-xs">{c.explanation}</TooltipContent>
          </Tooltip>
        </span>
        <span className="tabular-nums font-medium">{c.score}%</span>
      </div>
      <Progress value={c.score} aria-label={`${c.label}: ${c.score}%`} />
    </div>
  );
}

function KeywordColumn({ title, icon, items }: { title: string; icon: React.ReactNode; items: KeywordInsight[] }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">{icon} {title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.length === 0 && <span className="text-sm text-muted-foreground">Nenhuma.</span>}
        {items.map((k) => <Badge key={k.term} variant="secondary">{k.term}</Badge>)}
      </div>
    </div>
  );
}

function HistoryView({ rows, error, limited, onRetry, onOpen }: { rows: HistoryRow[] | null; error: boolean; limited: boolean; onRetry: () => void; onOpen: (r: HistoryRow) => void }) {
  if (error)
    return (
      <Card><CardContent className="flex items-center justify-between gap-4 py-6">
        <p className="text-sm text-destructive">Não foi possível carregar o histórico.</p>
        <Button size="sm" variant="outline" onClick={onRetry}>Tentar de novo</Button>
      </CardContent></Card>
    );
  if (!rows) return <Skeleton className="h-40 w-full" />;
  if (rows.length === 0)
    return <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Você ainda não fez nenhuma análise.</CardContent></Card>;
  const best = Math.max(...rows.map((r) => r.score ?? 0));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">Vagas analisadas</p><p className="text-2xl font-bold">{rows.length}</p></CardContent></Card>
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">Melhor score</p><p className="text-2xl font-bold text-primary">{best}</p></CardContent></Card>
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">Última análise</p><p className="text-sm font-medium">{new Date(rows[0]!.created_at).toLocaleString("pt-BR")}</p></CardContent></Card>
      </div>
      {limited && <p className="text-xs text-muted-foreground">No Free você vê as 5 análises mais recentes. O histórico completo faz parte do Premium.</p>}
      <div className="space-y-2">
        {rows.map((r) => (
          <button key={r.id} type="button" onClick={() => onOpen(r)} className="flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50">
            <div className="min-w-0">
              <p className="truncate font-medium">{r.result.jobTitle}</p>
              <p className="truncate text-xs text-muted-foreground">{r.result.resumeLabel} · {new Date(r.created_at).toLocaleDateString("pt-BR")}</p>
            </div>
            <span className="text-lg font-bold tabular-nums text-primary">{r.score}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
