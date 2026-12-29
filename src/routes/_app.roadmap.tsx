import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Bot, CheckCircle2, CircleDashed, Loader2, Map, Target, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PremiumLock } from "@/components/ats-pickers";
import { useCareerData } from "@/lib/career-data";
import { useSubscription } from "@/lib/subscription";
import { buildRoadmap, progressOf, type RoadmapResult, type RoadmapTarget } from "@/services/career";
import type { Seniority } from "@/lib/types";

export const Route = createFileRoute("/_app/roadmap")({
  head: () => ({
    meta: [
      { title: "Career Roadmap — Matchfy" },
      { name: "description", content: "Defina seu próximo objetivo e siga um plano de etapas com progresso." },
      { property: "og:title", content: "Career Roadmap — Matchfy" },
      { property: "og:description", content: "Compare seu perfil atual com o objetivo e acompanhe sua evolução." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RoadmapPage,
});

const SENIORITIES: Seniority[] = ["Estágio", "Júnior", "Pleno", "Sênior", "Especialista", "Liderança"];
const DEADLINES = ["3 meses", "6 meses", "12 meses", "24 meses"];

function RoadmapPage() {
  const career = useCareerData();
  const { can, promptUpgrade } = useSubscription();
  const full = can("CAREER_ROADMAP");
  const g = career.state.profile.goal;
  const [target, setTarget] = useState<RoadmapTarget>({ role: g.targetRole, seniority: g.seniority, area: g.area, deadline: "6 meses" });
  const [result, setResult] = useState<RoadmapResult | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (career.roadmap && !result) {
      setTarget(career.roadmap.target);
      setResult(buildRoadmap(career.roadmap.target, career.state.profile, career.jobs, career.score, career.roadmap.steps));
    }
  }, [career.roadmap, career.state.profile, career.jobs, career.score, result]);

  const groups = useMemo(() => {
    const s = result?.skills ?? [];
    return { ready: s.filter((x) => x.status === "ready"), developing: s.filter((x) => x.status === "developing"), missing: s.filter((x) => x.status === "missing") };
  }, [result]);

  const generate = async () => {
    if (!target.role.trim()) { toast.error("Informe o cargo desejado."); return; }
    const r = buildRoadmap(target, career.state.profile, career.jobs, career.score, career.roadmap?.steps);
    setResult(r);
    if (!full) return;
    setSaving(true);
    const ok = await career.saveRoadmap(r);
    setSaving(false);
    if (ok) toast.success("Roadmap salvo.");
    else toast.error("Não foi possível salvar o roadmap.");
  };

  const toggle = async (stepId: string, skill: string) => {
    if (!result || !full) return;
    const steps = result.steps.map((s) => {
      if (s.id !== stepId) return s;
      const done = s.done.includes(skill) ? s.done.filter((d) => d !== skill) : [...s.done, skill];
      return { ...s, done, ...progressOf(s.skills, done) };
    });
    const next = buildRoadmap(result.target, career.state.profile, career.jobs, career.score, steps);
    setResult(next);
    if (!(await career.saveRoadmap(next))) toast.error("Não foi possível salvar o progresso.");
  };

  if (career.loading) return <div className="space-y-4"><Skeleton className="h-48" /><Skeleton className="h-64" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight"><Map className="h-6 w-6 text-primary" /> Career Roadmap</h1>
          <p className="text-muted-foreground">Baseado nas vagas reais da plataforma e no seu Career Score ({career.score.total}/1000).</p>
        </div>
        <Button asChild size="sm" variant="outline"><Link to="/copilot"><Bot className="mr-2 h-4 w-4" />Tirar dúvidas no Copilot</Link></Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Target className="h-5 w-5 text-primary" />Qual é o seu próximo objetivo?</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-5 md:items-end">
          <div className="space-y-1.5 md:col-span-2"><Label>Cargo desejado</Label><Input value={target.role} onChange={(e) => setTarget({ ...target, role: e.target.value })} placeholder="Ex.: Desenvolvedor Front-end" /></div>
          <div className="space-y-1.5"><Label>Senioridade</Label>
            <Select value={target.seniority} onValueChange={(v) => setTarget({ ...target, seniority: v as Seniority })}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>{SENIORITIES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Área</Label><Input value={target.area} onChange={(e) => setTarget({ ...target, area: e.target.value })} placeholder="Ex.: Tecnologia" /></div>
          <div className="space-y-1.5"><Label>Prazo</Label>
            <Select value={target.deadline} onValueChange={(v) => setTarget({ ...target, deadline: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{DEADLINES.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button className="md:col-span-5" onClick={() => void generate()} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{result ? "Atualizar roadmap" : "Criar roadmap"}</Button>
        </CardContent>
      </Card>

      {result && (
        <>
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="space-y-2 p-5">
              <p className="text-lg font-semibold">Você está <span className="text-primary">{result.readiness}%</span> preparado para este objetivo.</p>
              <Progress value={result.readiness} />
            </CardContent>
          </Card>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Perfil atual vs. perfil objetivo</h2>
            {result.skills.length === 0 && <p className="text-sm text-muted-foreground">Não encontramos vagas suficientes para esse cargo. Tente um título mais comum ou outra área.</p>}
            <div className="grid gap-3 md:grid-cols-3">
              <SkillColumn title="Pronto" icon={<CheckCircle2 className="h-4 w-4 text-primary" />} items={groups.ready.map((s) => s.name)} />
              <SkillColumn title="Em desenvolvimento" icon={<CircleDashed className="h-4 w-4 text-muted-foreground" />} items={groups.developing.map((s) => s.name)} />
              <SkillColumn title="Precisa desenvolver" icon={<XCircle className="h-4 w-4 text-destructive" />} items={groups.missing.map((s) => s.name)} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Etapas</h2>
            <PremiumLock locked={!full} onUnlock={() => promptUpgrade("CAREER_ROADMAP")} label="Etapas e acompanhamento no Premium">
              <div className="space-y-3">
                {result.steps.map((s, i) => (
                  <Card key={s.id}>
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-base">Etapa {i + 1} · {s.title}</CardTitle>
                        <div className="flex gap-2"><Badge variant={s.priority === "Alta" ? "default" : "outline"}>Prioridade {s.priority}</Badge><Badge variant="secondary">{s.status}</Badge></div>
                      </div>
                      <CardDescription>{s.objective}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap gap-3">
                        {s.skills.map((sk) => (
                          <label key={sk} className="flex items-center gap-2 rounded-md border px-2 py-1 text-sm">
                            <Checkbox checked={s.done.includes(sk)} onCheckedChange={() => void toggle(s.id, sk)} />{sk}
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center gap-3"><Progress value={s.progress} className="flex-1" /><span className="w-10 text-right text-xs tabular-nums">{s.progress}%</span></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </PremiumLock>
          </section>
        </>
      )}
    </div>
  );
}

function SkillColumn({ title, icon, items }: { title: string; icon: React.ReactNode; items: string[] }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm">{icon}{title} <span className="text-muted-foreground">({items.length})</span></CardTitle></CardHeader>
      <CardContent className="flex flex-wrap gap-1.5">{items.length ? items.map((s) => <Badge key={s} variant="outline">{s}</Badge>) : <span className="text-xs text-muted-foreground">—</span>}</CardContent>
    </Card>
  );
}
