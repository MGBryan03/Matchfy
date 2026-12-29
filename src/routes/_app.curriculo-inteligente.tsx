import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Copy, GitCompare, Loader2, Pencil, Rocket, Star, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { JobPicker, PremiumLock, PROFILE_SOURCE, ResumeSelect, useResumeSource } from "@/components/ats-pickers";
import { ResumePreview } from "@/components/resume-preview";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { useSubscription } from "@/lib/subscription";
import { translateResumeToEnglish } from "@/lib/resume-ai.functions";
import { createResume } from "@/services/ats";
import {
  MODE_INFO,
  analyzeAtsAdvanced,
  applyMode,
  applyOptimization,
  buildOptimizations,
  prioritizeForJob,
  type Optimization,
  type ResumeMode,
} from "@/services/ats-advanced";
import type { Job, Resume, ResumeContent } from "@/lib/types";

const searchSchema = z.object({
  resumeId: z.string().optional(),
  jobId: z.string().optional(),
});

export const Route = createFileRoute("/_app/curriculo-inteligente")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Currículo Inteligente — Matchfy" },
      { name: "description", content: "Crie a melhor versão do seu currículo para cada oportunidade." },
      { property: "og:title", content: "Currículo Inteligente — Matchfy" },
      { property: "og:description", content: "Versões personalizadas do seu currículo para cada vaga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SmartResumePage,
});

const STEPS = ["Currículo base", "Vaga", "Compatibilidade", "Turbinar", "Gerar versão"];

function SmartResumePage() {
  const search = Route.useSearch();
  const { state, saveResume } = useApp();
  const { getJob, getCompany } = useJobsData();
  const { can, promptUpgrade, remaining } = useSubscription();
  const translate = useServerFn(translateResumeToEnglish);
  const navigate = useNavigate();
  const premium = can("RESUME_TAILORING");

  const [step, setStep] = useState(0);
  const [baseId, setBaseId] = useState(search.resumeId ?? PROFILE_SOURCE);
  const base = useResumeSource(baseId);
  const [job, setJob] = useState<Job | null>(null);
  const [content, setContent] = useState<ResumeContent | null>(null);
  const [decisions, setDecisions] = useState<Record<string, "applied" | "kept">>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [mode, setMode] = useState<ResumeMode>("ats");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (search.jobId && !job) {
      const j = getJob(search.jobId);
      if (j) setJob(j);
    }
  }, [search.jobId, getJob, job]);

  const prioritized = useMemo(() => (base && job ? prioritizeForJob(base.content, job) : null), [base, job]);
  const original = useMemo(() => (base && job ? analyzeAtsAdvanced(base.content, job) : null), [base, job]);
  const optimizations = useMemo(() => (prioritized && job ? buildOptimizations(prioritized, job) : []), [prioritized, job]);
  const working = content ?? prioritized;
  const current = useMemo(() => (working && job ? analyzeAtsAdvanced(working, job) : null), [working, job]);

  function go(next: number) {
    if (next === 1 && !base) return toast.error("Escolha um currículo base.");
    if (next === 2 && !job) return toast.error("Escolha uma vaga.");
    if (next >= 3 && !premium) return promptUpgrade("RESUME_TAILORING");
    if (next === 4 && job && !name) setName(`${job.title} — ${getCompany(job.companyId).name}`);
    setStep(next);
  }

  function apply(opt: Optimization, value?: string) {
    if (!working) return;
    setContent(applyOptimization(working, opt, value));
    setDecisions((d) => ({ ...d, [opt.id]: "applied" }));
    setEditing(null);
  }

  function applyAll() {
    if (!working) return;
    let c = working;
    const next = { ...decisions };
    for (const o of optimizations) {
      if (next[o.id]) continue;
      c = applyOptimization(c, o);
      next[o.id] = "applied";
    }
    setContent(c);
    setDecisions(next);
    toast.success("Todas as sugestões foram aplicadas.");
  }

  async function save() {
    if (!working || !job) return;
    if (remaining("resumes") <= 0) {
      toast.error("Você atingiu o limite de currículos do seu plano.");
      return promptUpgrade("RESUME_TAILORING");
    }
    setSaving(true);
    let final = applyMode(working, mode);
    if (mode === "international") {
      const res = await translate({ data: { content: working } });
      if (!res.ok) {
        setSaving(false);
        return toast.error(res.error);
      }
      final = { ...res.content, language: "en" };
    }
    const resume: Resume = {
      ...createResume({
        name: name || job.title,
        content: final,
        job,
        companyName: getCompany(job.companyId).name,
        ...(base?.resumeId ? { baseResumeId: base.resumeId } : {}),
      }),
      mode,
    };
    saveResume(resume);
    if (state.account) {
      await supabase.from("resume_versions").insert({
        user_id: state.account.id,
        resume_id: resume.id,
        label: `${MODE_INFO[mode].label} · ${job.title}`,
        data: resume as never,
      });
    }
    setSaving(false);
    toast.success("Versão personalizada salva.");
    void navigate({ to: "/resume/$resumeId/edit", params: { resumeId: resume.id } });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
          <Wand2 className="h-7 w-7 text-primary" aria-hidden />
          Currículo Inteligente
        </h1>
        <p className="text-muted-foreground">Crie a melhor versão do seu currículo para cada oportunidade.</p>
      </header>

      <Tabs defaultValue="create">
        <TabsList>
          <TabsTrigger value="create">Criar versão</TabsTrigger>
          <TabsTrigger value="versions">Minhas versões</TabsTrigger>
        </TabsList>

        <TabsContent value="create" className="space-y-6">
          <ol className="grid grid-cols-5 gap-2" aria-label="Etapas">
            {STEPS.map((s, i) => (
              <li key={s} className="space-y-1">
                <div className={`h-1.5 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`} />
                <p className={`hidden text-xs sm:block ${i === step ? "font-semibold" : "text-muted-foreground"}`}>{i + 1}. {s}</p>
              </li>
            ))}
          </ol>

          {step === 0 && (
            <Card>
              <CardHeader><CardTitle>Passo 1 — Selecione o currículo base</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <ResumeSelect value={baseId} onChange={setBaseId} />
                <Button onClick={() => go(1)}>Continuar <ArrowRight className="ml-2 h-4 w-4" /></Button>
              </CardContent>
            </Card>
          )}

          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Passo 2 — Selecione a vaga</CardTitle>
                {job && <CardDescription>Selecionada: {job.title}</CardDescription>}
              </CardHeader>
              <CardContent className="space-y-4">
                <JobPicker initialJobId={search.jobId} onPick={(j) => { setJob(j); setContent(null); setDecisions({}); toast.success("Vaga selecionada."); }} />
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setStep(0)}><ArrowLeft className="mr-2 h-4 w-4" />Voltar</Button>
                  <Button onClick={() => go(2)}>Analisar compatibilidade <ArrowRight className="ml-2 h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 2 && original && (
            <Card>
              <CardHeader>
                <CardTitle>Passo 3 — Compatibilidade atual</CardTitle>
                <CardDescription>{base?.label} × {job?.title}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-4xl font-bold text-primary">{original.total}<span className="text-lg text-muted-foreground">/100</span></p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {original.categories.slice(0, premium ? 7 : 2).map((c) => (
                    <div key={c.key}>
                      <div className="mb-1 flex justify-between text-sm"><span>{c.label}</span><span>{c.score}%</span></div>
                      <Progress value={c.score} />
                    </div>
                  ))}
                </div>
                <PremiumLock locked={!premium} onUnlock={() => promptUpgrade("RESUME_TAILORING")} label="Recomendações e versão personalizada no Premium">
                  <div className="space-y-2 rounded-lg border p-4 text-sm">
                    {original.issues.slice(0, 3).map((i) => <p key={i.id}>• {i.problem}</p>)}
                    <p>• {optimizations.length} melhorias prontas para aplicar</p>
                  </div>
                </PremiumLock>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft className="mr-2 h-4 w-4" />Voltar</Button>
                  <Button onClick={() => go(3)}>Gerar recomendações <ArrowRight className="ml-2 h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 3 && current && original && (
            <div className="space-y-4">
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                  <div>
                    <CardTitle className="flex items-center gap-2"><Rocket className="h-5 w-5 text-primary" />Turbinar meu currículo</CardTitle>
                    <CardDescription>Score: {original.total} → <strong className="text-primary">{current.total}</strong> (experiências já reordenadas por relevância)</CardDescription>
                  </div>
                  <Button onClick={applyAll} disabled={optimizations.every((o) => decisions[o.id])}>Aplicar todas</Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {optimizations.length === 0 && <p className="text-sm text-muted-foreground">Seu currículo já está bem escrito para esta vaga. Siga para gerar a versão.</p>}
                  {optimizations.map((o) => (
                    <div key={o.id} className="rounded-lg border p-4">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{o.section}</p>
                        <div className="flex gap-2">
                          <Badge variant="outline">Impacto {o.impact}</Badge>
                          {decisions[o.id] && <Badge>{decisions[o.id] === "applied" ? "Aplicada" : "Original mantido"}</Badge>}
                        </div>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-md bg-muted/50 p-3 text-sm"><p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Antes</p>{o.original}</div>
                        <div className="rounded-md bg-primary/5 p-3 text-sm"><p className="mb-1 text-xs font-semibold uppercase text-primary">Depois</p>{o.suggested}</div>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground"><strong>Motivo:</strong> {o.reason}</p>
                      {editing === o.id ? (
                        <div className="mt-3 space-y-2">
                          <Textarea value={editValue} onChange={(e) => setEditValue(e.target.value)} rows={3} />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => apply(o, editValue)}>Salvar edição</Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
                          </div>
                        </div>
                      ) : !decisions[o.id] && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => setDecisions((d) => ({ ...d, [o.id]: "kept" }))}>Manter original</Button>
                          <Button size="sm" onClick={() => apply(o)}><Check className="mr-1 h-4 w-4" />Aplicar alteração</Button>
                          <Button size="sm" variant="ghost" onClick={() => { setEditing(o.id); setEditValue(o.suggested); }}><Pencil className="mr-1 h-4 w-4" />Editar manualmente</Button>
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
              {current.suggestedSkills.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Skills sugeridas para desenvolvimento</CardTitle><CardDescription>Não foram adicionadas ao currículo.</CardDescription></CardHeader>
                  <CardContent className="flex flex-wrap gap-2">{current.suggestedSkills.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}</CardContent>
                </Card>
              )}
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setStep(2)}><ArrowLeft className="mr-2 h-4 w-4" />Voltar</Button>
                <Button onClick={() => go(4)}>Escolher formato <ArrowRight className="ml-2 h-4 w-4" /></Button>
              </div>
            </div>
          )}

          {step === 4 && working && (
            <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
              <Card>
                <CardHeader><CardTitle>Passo 5 — Gerar versão</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="version-name">Nome da versão</Label>
                    <Input id="version-name" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <RadioGroup value={mode} onValueChange={(v) => setMode(v as ResumeMode)} className="space-y-2">
                    {(Object.keys(MODE_INFO) as ResumeMode[]).map((m) => (
                      <Label key={m} htmlFor={`mode-${m}`} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal has-[:checked]:border-primary">
                        <RadioGroupItem id={`mode-${m}`} value={m} className="mt-0.5" />
                        <span><span className="block font-medium">{MODE_INFO[m].label}</span><span className="text-xs text-muted-foreground">{MODE_INFO[m].description}</span></span>
                      </Label>
                    ))}
                  </RadioGroup>
                  <Button className="w-full" size="lg" disabled={saving} onClick={() => void save()}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {saving ? (mode === "international" ? "Traduzindo..." : "Salvando...") : "Criar currículo para esta vaga"}
                  </Button>
                  <Button variant="ghost" className="w-full" onClick={() => setStep(3)}><ArrowLeft className="mr-2 h-4 w-4" />Voltar</Button>
                </CardContent>
              </Card>
              <div className="min-w-0 overflow-x-auto"><ResumePreview content={applyMode(working, mode)} /></div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="versions">
          <VersionsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function VersionsPanel() {
  const { state, saveResume, deleteResume, duplicateResume } = useApp();
  const [compare, setCompare] = useState<string[]>([]);
  const resumes = state.resumes;
  const groups = useMemo(() => {
    const map = new Map<string, Resume[]>();
    for (const r of resumes) {
      const key = r.baseResumeId && resumes.some((x) => x.id === r.baseResumeId) ? r.baseResumeId : "__root__";
      map.set(key, [...(map.get(key) ?? []), r]);
    }
    return map;
  }, [resumes]);

  if (resumes.length === 0)
    return (
      <Card><CardContent className="space-y-3 py-10 text-center">
        <p className="text-sm text-muted-foreground">Você ainda não tem versões salvas.</p>
        <Button asChild variant="outline"><Link to="/resume">Ir para meu currículo</Link></Button>
      </CardContent></Card>
    );

  function setPrimary(id: string) {
    for (const r of resumes) {
      const isPrimary = r.id === id;
      if (!!r.isPrimary !== isPrimary) saveResume({ ...r, isPrimary });
    }
    toast.success("Currículo principal definido.");
  }

  const [a, b] = compare.map((id) => resumes.find((r) => r.id === id));
  const renderRow = (r: Resume, child: boolean) => (
    <div key={r.id} className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${child ? "ml-4 sm:ml-8" : ""}`}>
      <Checkbox
        aria-label="Selecionar para comparar"
        checked={compare.includes(r.id)}
        onCheckedChange={(v) => setCompare((c) => (v ? [...c, r.id].slice(-2) : c.filter((x) => x !== r.id)))}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{r.isPrimary && <Star className="mr-1 inline h-4 w-4 fill-primary text-primary" />}{r.name}</p>
        <p className="text-xs text-muted-foreground">
          ATS {r.atsScore}{r.mode ? ` · ${MODE_INFO[r.mode].label}` : ""}{r.jobTitle ? ` · Vaga: ${r.jobTitle}` : ""} · {new Date(r.updatedAt).toLocaleDateString("pt-BR")}
        </p>
      </div>
      <div className="flex gap-1">
        <Button size="icon" variant="ghost" aria-label="Definir como principal" onClick={() => setPrimary(r.id)}><Star className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" asChild aria-label="Editar"><Link to="/resume/$resumeId/edit" params={{ resumeId: r.id }}><Pencil className="h-4 w-4" /></Link></Button>
        <Button size="icon" variant="ghost" aria-label="Duplicar" onClick={() => { duplicateResume(r.id); toast.success("Versão duplicada."); }}><Copy className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => { if (confirm("Excluir esta versão?")) deleteResume(r.id); }}><Trash2 className="h-4 w-4" /></Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Currículo base → versões personalizadas → vaga associada. Marque duas versões para comparar.</p>
      <div className="space-y-2">
        {(groups.get("__root__") ?? []).map((r) => (
          <div key={r.id} className="space-y-2">
            {renderRow(r, false)}
            {(groups.get(r.id) ?? []).map((c) => renderRow(c, true))}
          </div>
        ))}
      </div>
      {a && b && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><GitCompare className="h-5 w-5" />Comparar versões</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {[a, b].map((r) => (
              <div key={r.id} className="space-y-2 text-sm">
                <p className="font-semibold">{r.name}</p>
                <p>Score ATS: <strong className="text-primary">{r.atsScore}</strong></p>
                <p className="text-muted-foreground">{r.content.summary || "(sem resumo)"}</p>
                <p><strong>Competências:</strong> {r.content.skills.join(", ") || "—"}</p>
                <p><strong>Experiências:</strong> {r.content.experiences.map((e) => e.role).join(" → ") || "—"}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
