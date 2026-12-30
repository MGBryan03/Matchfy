import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Redo2, Save, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ATSScore } from "@/components/ats-score";
import {
  ResumeExportButtons,
  ResumePreview,
  ResumeTemplatePicker,
  type ResumeTemplateId,
} from "@/components/resume-preview";
import { EmptyState } from "@/components/states";
import {
  applyApprovedEvidence,
  buildEvidenceReport,
  buildInterviewPlan,
  type EvidenceStatus,
} from "@/lib/evidence";
import { getTemplate } from "@/lib/resume-export";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { analyzeAts } from "@/services/ats";
import type { ResumeContent } from "@/lib/types";

export const Route = createFileRoute("/_app/resume/$resumeId/edit")({
  head: () => ({
    meta: [
      { title: "Editar currículo — Matchfy" },
      { name: "description", content: "Edite o currículo e acompanhe o score ATS em tempo real." },
      { property: "og:title", content: "Editar currículo — Matchfy" },
      { property: "og:description", content: "Editor de currículo com score ATS ao vivo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EditResumePage,
});

interface Snapshot {
  content: ResumeContent;
  name: string;
}

function EditResumePage() {
  const { resumeId } = Route.useParams();
  const { state, saveResume, duplicateResume } = useApp();
  const navigate = useNavigate();
  const resume = state.resumes.find((r) => r.id === resumeId);
  const { getJob } = useJobsData();
  const [content, setContent] = useState<ResumeContent | null>(resume?.content ?? null);
  const [name, setName] = useState(resume?.name ?? "");
  const [templateId, setTemplateId] = useState<ResumeTemplateId>(resume?.mode ?? "ats");
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving">("saved");
  const [decisions, setDecisions] = useState<Record<string, EvidenceStatus>>({});
  const lastPushRef = useRef(0);
  const lastSavedRef = useRef<string>("");
  const hydratedForRef = useRef<string>("");

  // Hidrata quando o currículo chega da biblioteca (carga assíncrona).
  useEffect(() => {
    if (resume && hydratedForRef.current !== resume.id) {
      hydratedForRef.current = resume.id;
      setContent(resume.content);
      setName(resume.name);
      setTemplateId(resume.mode ?? "ats");
      setPast([]);
      setFuture([]);
      lastSavedRef.current = JSON.stringify({ content: resume.content, name: resume.name });
      setSaveState("saved");
    }
  }, [resume]);

  const job = resume?.jobId ? getJob(resume.jobId) : undefined;
  const analysis = useMemo(() => (content ? analyzeAts(content, job) : null), [content, job]);
  const evidence = useMemo(
    () => (content ? buildEvidenceReport(content, decisions) : null),
    [content, decisions],
  );
  const interview = useMemo(
    () => (content ? buildInterviewPlan(content, job) : null),
    [content, job],
  );
  const template = getTemplate(templateId);

  const pushHistory = useCallback(() => {
    if (!content) return;
    const now = Date.now();
    // Agrupa digitação contínua num único passo de desfazer.
    if (now - lastPushRef.current < 900 && past.length > 0) return;
    lastPushRef.current = now;
    setPast((p) => [...p.slice(-49), { content, name }]);
    setFuture([]);
  }, [content, name, past.length]);

  const update = useCallback(
    (patch: Partial<ResumeContent>) => {
      pushHistory();
      setContent((prev) => (prev ? { ...prev, ...patch } : prev));
    },
    [pushHistory],
  );

  const undo = useCallback(() => {
    setPast((p) => {
      const prev = p[p.length - 1];
      if (!prev || !content) return p;
      setFuture((f) => [{ content, name }, ...f]);
      setContent(prev.content);
      setName(prev.name);
      return p.slice(0, -1);
    });
  }, [content, name]);

  const redo = useCallback(() => {
    setFuture((f) => {
      const next = f[0];
      if (!next || !content) return f;
      setPast((p) => [...p, { content, name }]);
      setContent(next.content);
      setName(next.name);
      return f.slice(1);
    });
  }, [content, name]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // Autosave (1,5s após parar de editar), mantendo o status atual.
  useEffect(() => {
    if (!resume || !content || !analysis) return;
    const serialized = JSON.stringify({ content, name });
    if (serialized === lastSavedRef.current) {
      setSaveState("saved");
      return;
    }
    setSaveState("dirty");
    const timer = setTimeout(() => {
      setSaveState("saving");
      saveResume({ ...resume, name, content, atsScore: analysis.total, mode: templateId });
      lastSavedRef.current = serialized;
      setSaveState("saved");
    }, 1500);
    return () => clearTimeout(timer);
    // resume muda a cada save; dependemos só do conteúdo editável.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, name, templateId]);

  if (!resume || !content || !analysis || !evidence || !interview) {
    return (
      <EmptyState
        title="Currículo não encontrado"
        description="Ele pode ter sido excluído da sua biblioteca."
        action={
          <Button asChild>
            <Link to="/resumes">Ver biblioteca</Link>
          </Button>
        }
      />
    );
  }

  function save() {
    if (!resume || !content || !analysis) return;
    saveResume({
      ...resume,
      name,
      content,
      atsScore: analysis.total,
      mode: templateId,
      status: "Pronto",
    });
    lastSavedRef.current = JSON.stringify({ content, name });
    setSaveState("saved");
    toast.success(
      evidence && !evidence.readyToPublish
        ? "Currículo salvo. Atenção: há métricas aguardando sua confirmação nas evidências."
        : "Currículo salvo e marcado como pronto.",
    );
  }

  function moveExperience(index: number, delta: -1 | 1) {
    if (!content) return;
    const target = index + delta;
    if (target < 0 || target >= content.experiences.length) return;
    const experiences = [...content.experiences];
    const [moved] = experiences.splice(index, 1);
    experiences.splice(target, 0, moved!);
    update({ experiences });
  }

  const linesToList = (value: string) =>
    value
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-64 flex-1 space-y-2">
          <Label htmlFor="resume-name">Nome do currículo</Label>
          <Input
            id="resume-name"
            value={name}
            maxLength={100}
            onChange={(e) => {
              pushHistory();
              setName(e.target.value);
            }}
          />
          {job && (
            <p className="text-sm text-muted-foreground">
              Adaptado para {job.title} — {resume.companyName}
            </p>
          )}
          <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
            {saveState === "saved"
              ? "Salvo automaticamente."
              : saveState === "saving"
                ? "Salvando…"
                : "Alterações não salvas — salvando em instantes…"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={undo}
            disabled={past.length === 0}
            aria-label="Desfazer (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={redo}
            disabled={future.length === 0}
            aria-label="Refazer (Ctrl+Shift+Z)"
          >
            <Redo2 className="h-4 w-4" aria-hidden />
          </Button>
          <Button variant="outline" size="sm" onClick={() => void navigate({ to: "/resumes" })}>
            Biblioteca
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const copy = duplicateResume(resume.id);
              if (copy) {
                toast.success("Versão duplicada. Editando a cópia.");
                hydratedForRef.current = "";
                void navigate({ to: "/resume/$resumeId/edit", params: { resumeId: copy.id } });
              }
            }}
          >
            <Copy className="mr-2 h-4 w-4" aria-hidden />
            Duplicar versão
          </Button>
          <Button onClick={save}>
            <Save className="mr-2 h-4 w-4" aria-hidden />
            Salvar como pronto
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ResumeTemplatePicker
          value={templateId}
          onChange={(id) => {
            setTemplateId(id);
            update({ language: id === "international" ? "en" : "pt" });
          }}
        />
        <ResumeExportButtons content={content} fileName={name || "curriculo"} template={template} />
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        Modelo {template.label}: {template.description} PDF direto com texto selecionável; DOCX
        editável; TXT para colar em ATS; JSON com os dados estruturados.
      </p>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cabeçalho</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="c-name">Nome</Label>
                <Input
                  id="c-name"
                  value={content.fullName}
                  onChange={(e) => update({ fullName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-headline">Cargo</Label>
                <Input
                  id="c-headline"
                  value={content.headline}
                  onChange={(e) => update({ headline: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-contact">Contato</Label>
                <Input
                  id="c-contact"
                  value={content.contact}
                  onChange={(e) => update({ contact: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  E-mail · telefone · cidade · LinkedIn, em texto puro.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-summary">Resumo profissional</Label>
                <Textarea
                  id="c-summary"
                  rows={5}
                  maxLength={1200}
                  value={content.summary}
                  onChange={(e) => update({ summary: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Competências</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                aria-label="Competências separadas por vírgula"
                rows={3}
                value={content.skills.join(", ")}
                onChange={(e) =>
                  update({
                    skills: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Separe por vírgulas. Meta: 8–12 reais e relevantes.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Experiências</CardTitle>
              <CardDescription>
                Reordene com os botões ou Alt+↑/Alt+↓ com o foco na experiência.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {content.experiences.map((exp, index) => (
                <div
                  key={exp.id}
                  className="space-y-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  tabIndex={0}
                  aria-label={`Experiência ${index + 1}: ${exp.role || "sem cargo"}. Alt mais setas para reordenar.`}
                  onKeyDown={(e) => {
                    if (e.altKey && e.key === "ArrowUp") {
                      e.preventDefault();
                      moveExperience(index, -1);
                    } else if (e.altKey && e.key === "ArrowDown") {
                      e.preventDefault();
                      moveExperience(index, 1);
                    }
                  }}
                >
                  {index > 0 && <Separator />}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      aria-label="Cargo"
                      placeholder="Cargo"
                      value={exp.role}
                      onChange={(e) =>
                        update({
                          experiences: content.experiences.map((x) =>
                            x.id === exp.id ? { ...x, role: e.target.value } : x,
                          ),
                        })
                      }
                    />
                    <Input
                      aria-label="Empresa"
                      placeholder="Empresa"
                      value={exp.company}
                      onChange={(e) =>
                        update({
                          experiences: content.experiences.map((x) =>
                            x.id === exp.id ? { ...x, company: e.target.value } : x,
                          ),
                        })
                      }
                    />
                  </div>
                  <Input
                    aria-label="Período"
                    placeholder="MM/AAAA — MM/AAAA ou Atual"
                    value={exp.period}
                    onChange={(e) =>
                      update({
                        experiences: content.experiences.map((x) =>
                          x.id === exp.id ? { ...x, period: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <Textarea
                    aria-label="Bullet points, um por linha"
                    rows={4}
                    value={exp.bullets.join("\n")}
                    onChange={(e) =>
                      update({
                        experiences: content.experiences.map((x) =>
                          x.id === exp.id ? { ...x, bullets: e.target.value.split("\n") } : x,
                        ),
                      })
                    }
                    onBlur={() =>
                      update({
                        experiences: content.experiences.map((x) =>
                          x.id === exp.id
                            ? { ...x, bullets: x.bullets.filter((b) => b.trim()) }
                            : x,
                        ),
                      })
                    }
                  />
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={index === 0}
                      onClick={() => moveExperience(index, -1)}
                      aria-label={`Mover ${exp.role || "experiência"} para cima`}
                    >
                      <ArrowUp className="mr-1 h-4 w-4" aria-hidden /> Subir
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={index === content.experiences.length - 1}
                      onClick={() => moveExperience(index, 1)}
                      aria-label={`Mover ${exp.role || "experiência"} para baixo`}
                    >
                      <ArrowDown className="mr-1 h-4 w-4" aria-hidden /> Descer
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        update({ experiences: content.experiences.filter((x) => x.id !== exp.id) })
                      }
                    >
                      <Trash2 className="mr-1 h-4 w-4" aria-hidden /> Remover
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  update({
                    experiences: [
                      ...content.experiences,
                      { id: `exp-${Date.now()}`, role: "", company: "", period: "", bullets: [] },
                    ],
                  })
                }
              >
                <Plus className="mr-2 h-4 w-4" aria-hidden />
                Adicionar experiência
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Formação, certificações e idiomas</CardTitle>
              <CardDescription>Um item por linha.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="c-education">Formação acadêmica</Label>
                <Textarea
                  id="c-education"
                  rows={3}
                  value={content.education.map((e) => e.line).join("\n")}
                  onChange={(e) =>
                    update({
                      education: linesToList(e.target.value).map((line, i) => ({
                        id: content.education[i]?.id ?? `edu-${i}-${Date.now()}`,
                        line,
                      })),
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-certifications">Certificações</Label>
                <Textarea
                  id="c-certifications"
                  rows={2}
                  value={content.certifications.join("\n")}
                  onChange={(e) => update({ certifications: linesToList(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-languages">Idiomas</Label>
                <Textarea
                  id="c-languages"
                  rows={2}
                  value={content.languages.join("\n")}
                  onChange={(e) => update({ languages: linesToList(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-additional">Informações adicionais</Label>
                <Textarea
                  id="c-additional"
                  rows={3}
                  maxLength={800}
                  value={content.additional}
                  onChange={(e) => update({ additional: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Evidências e métricas</CardTitle>
              <CardDescription>
                {evidence.summary} Confirme cada número como real — o Matchfy nunca inventa
                métricas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {evidence.items.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Descreva entregas nas experiências para gerar evidências.
                </p>
              )}
              {evidence.items.map((item) => (
                <div key={item.id} className="space-y-1 rounded-lg border p-3 text-sm">
                  <p className="text-xs font-medium text-muted-foreground">
                    {item.experienceLabel}
                  </p>
                  <p>{item.original}</p>
                  {item.metrics.length > 0 && (
                    <p className="text-xs">
                      Métricas citadas: <strong>{item.metrics.join(", ")}</strong> — status:{" "}
                      {item.status}
                    </p>
                  )}
                  {item.gaps.map((gap) => (
                    <p key={gap} className="text-xs text-muted-foreground">
                      • {gap}
                    </p>
                  ))}
                  {item.suggestion && (
                    <p className="text-xs">
                      Sugestão de escrita (sem fato novo): <em>{item.suggestion}</em>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.status !== "aprovada" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDecisions((d) => ({ ...d, [item.id]: "aprovada" }))}
                      >
                        Confirmo que é real
                      </Button>
                    )}
                    {item.status !== "rejeitada" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDecisions((d) => ({ ...d, [item.id]: "rejeitada" }))}
                      >
                        Não é exato
                      </Button>
                    )}
                    {item.suggestion && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setDecisions((d) => ({ ...d, [item.id]: "aprovada" }));
                          const next = applyApprovedEvidence(
                            content,
                            buildEvidenceReport(content, { ...decisions, [item.id]: "aprovada" }),
                            new Set([item.id]),
                          );
                          pushHistory();
                          setContent(next);
                          toast.success("Sugestão aplicada. Desfaça com Ctrl+Z se quiser voltar.");
                        }}
                      >
                        Aplicar sugestão
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Preparação de entrevista (STAR)</CardTitle>
              <CardDescription>{interview.note}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {interview.stories.map((story) => (
                <details key={story.experienceLabel} className="rounded-lg border p-3">
                  <summary className="cursor-pointer font-medium">{story.experienceLabel}</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                    <li>
                      <strong>Situação:</strong> {story.situacao}
                    </li>
                    <li>
                      <strong>Tarefa:</strong> {story.tarefa}
                    </li>
                    <li>
                      <strong>Ação:</strong> {story.acao}
                    </li>
                    <li>
                      <strong>Resultado:</strong> {story.resultado}
                    </li>
                    {story.lacunas.map((l) => (
                      <li key={l}>Lacuna: {l}</li>
                    ))}
                  </ul>
                </details>
              ))}
              <div>
                <p className="font-medium">Perguntas prováveis</p>
                <ol className="mt-1 list-decimal space-y-1 pl-5 text-muted-foreground">
                  {interview.likelyQuestions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ol>
              </div>
              {interview.studyTopics.length > 0 && (
                <p className="text-muted-foreground">
                  Temas da vaga sem evidência no currículo (estudar, não inventar):{" "}
                  {interview.studyTopics.join(", ")}.
                </p>
              )}
              <div>
                <p className="font-medium">Plano de 3 dias</p>
                {interview.schedule.map((day) => (
                  <div key={day.day} className="mt-2">
                    <p className="text-xs font-semibold uppercase tracking-wide">
                      Dia {day.day} — {day.focus}
                    </p>
                    <ul className="list-disc pl-4 text-muted-foreground">
                      {day.tasks.map((task) => (
                        <li key={task}>{task}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <ATSScore analysis={analysis} content={content} />
        </div>

        <div className="xl:sticky xl:top-20 xl:self-start">
          <ResumePreview content={content} template={template} />
        </div>
      </div>
    </div>
  );
}
