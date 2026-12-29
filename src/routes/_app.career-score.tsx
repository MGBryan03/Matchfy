import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Award, Bot, CheckCircle2, Clock, Gauge, Lock, Map, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PremiumLock } from "@/components/ats-pickers";
import { supabase } from "@/integrations/supabase/client";
import { useCareerData } from "@/lib/career-data";
import { useSubscription } from "@/lib/subscription";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/career-score")({
  head: () => ({
    meta: [
      { title: "Career Score — Matchfy" },
      { name: "description", content: "Sua pontuação de carreira de 0 a 1000, com explicação e próximos passos." },
      { property: "og:title", content: "Career Score — Matchfy" },
      { property: "og:description", content: "Entenda sua pontuação e descubra como chegar ao próximo nível." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CareerScorePage,
});

function CareerScorePage() {
  const { score, loading, error, state, reload } = useCareerData();
  const { can, promptUpgrade } = useSubscription();
  const full = can("CAREER_SCORE_FULL");
  const saved = useRef<number | null>(null);

  // Persiste um snapshot quando o score muda (histórico de evolução).
  useEffect(() => {
    if (loading || !state.account || saved.current === score.total) return;
    saved.current = score.total;
    void (async () => {
      const { data } = await supabase.from("career_scores").select("score").eq("user_id", state.account!.id).order("created_at", { ascending: false }).limit(1);
      if (data?.[0]?.score === score.total) return;
      await supabase.from("career_scores").insert({ user_id: state.account!.id, score: score.total, breakdown: score.categories.map(({ key, score: s, max }) => ({ key, score: s, max })) as never });
    })();
  }, [loading, score, state.account]);

  if (loading) return <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

  const pct = score.total / 10;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight"><Gauge className="h-6 w-6 text-primary" /> Career Score</h1>
          <p className="text-muted-foreground">Calculado com seu perfil, currículos, análises ATS, vagas e candidaturas.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm"><Link to="/roadmap"><Map className="mr-2 h-4 w-4" />Career Roadmap</Link></Button>
          <Button asChild size="sm"><Link to="/copilot"><Bot className="mr-2 h-4 w-4" />Perguntar ao Copilot</Link></Button>
        </div>
      </div>
      {error && (
        <Card className="border-destructive/40"><CardContent className="flex items-center justify-between p-4 text-sm">Parte dos dados não carregou.<Button size="sm" variant="outline" onClick={() => void reload()}>Tentar de novo</Button></CardContent></Card>
      )}

      <Card className="overflow-hidden">
        <CardContent className="grid gap-6 p-6 md:grid-cols-[220px_1fr] md:items-center">
          <div className="relative mx-auto h-44 w-44">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted" />
              <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" className="text-primary transition-all" strokeDasharray={`${(pct / 100) * 263.9} 263.9`} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold">{score.total}</span>
              <span className="text-xs text-muted-foreground">/ 1000</span>
            </div>
          </div>
          <div className="space-y-3">
            <Badge>{score.level}</Badge>
            <div className="grid gap-3 sm:grid-cols-2">
              {score.categories.map((c, idx) => {
                const locked = !full && idx >= 2;
                return (
                  <div key={c.key} className="space-y-1">
                    <div className="flex justify-between text-sm"><span className="font-medium">{c.label}</span><span className={cn("tabular-nums", locked && "blur-sm")}>{c.score}/{c.max}</span></div>
                    <Progress value={locked ? 0 : (c.score / c.max) * 100} />
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">O que explica cada pontuação</h2>
        <PremiumLock locked={!full} onUnlock={() => promptUpgrade("CAREER_SCORE_FULL")} label="Explicações completas no Premium">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {score.categories.map((c) => (
              <Card key={c.key}>
                <CardHeader className="pb-2"><CardTitle className="flex justify-between text-base">{c.label}<span className="text-primary">{c.score}/{c.max}</span></CardTitle><CardDescription>{c.explanation}</CardDescription></CardHeader>
                <CardContent className="space-y-1 text-sm">
                  {c.tips.length ? c.tips.map((t) => <p key={t} className="flex gap-2"><TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{t}</p>) : <p className="flex gap-2 text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5 text-primary" />Ótimo nesta área.</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </PremiumLock>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Como chegar ao próximo nível?</h2>
        {score.actions.length === 0 && <p className="text-sm text-muted-foreground">Você completou todas as ações recomendadas. 🎯</p>}
        <div className="space-y-2">
          {score.actions.map((a, idx) => {
            const locked = !full && idx >= 1;
            return (
              <Card key={a.id}>
                <CardContent className="flex flex-wrap items-center gap-4 p-4">
                  <span className="w-14 text-2xl font-bold text-primary">+{a.impact}</span>
                  <div className={cn("min-w-0 flex-1", locked && "blur-sm select-none")}>
                    <p className="font-medium">{a.title}</p>
                    <p className="flex flex-wrap gap-3 text-xs text-muted-foreground"><span>Dificuldade: {a.difficulty}</span><span className="flex items-center gap-1"><Clock className="h-3 w-3" />{a.time}</span></p>
                  </div>
                  {locked ? (
                    <Button size="sm" variant="outline" onClick={() => promptUpgrade("CAREER_SCORE_FULL")}><Lock className="mr-1 h-3.5 w-3.5" />Premium</Button>
                  ) : (
                    <Button asChild size="sm"><Link to={a.to}>{a.cta}</Link></Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Badges</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {score.badges.map((b) => (
            <Card key={b.id} className={cn(!b.earned && "opacity-50")}>
              <CardContent className="space-y-1 p-4 text-center">
                <Award className={cn("mx-auto h-8 w-8", b.earned ? "text-primary" : "text-muted-foreground")} />
                <p className="font-semibold">{b.name}</p>
                <p className="text-xs text-muted-foreground">{b.rule}</p>
                <Badge variant={b.earned ? "default" : "outline"}>{b.earned ? "Conquistada" : "Bloqueada"}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
