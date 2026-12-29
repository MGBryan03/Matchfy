import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ATSScore } from "@/components/ats-score";
import { ResumePreview, exportResumePdf } from "@/components/resume-preview";
import { EmptyState } from "@/components/states";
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

function EditResumePage() {
  const { resumeId } = Route.useParams();
  const { state, saveResume } = useApp();
  const navigate = useNavigate();
  const resume = state.resumes.find((r) => r.id === resumeId);
  const { getJob } = useJobsData();
  const [content, setContent] = useState<ResumeContent | null>(resume?.content ?? null);
  const [name, setName] = useState(resume?.name ?? "");

  const job = resume?.jobId ? getJob(resume.jobId) : undefined;
  const analysis = useMemo(
    () => (content ? analyzeAts(content, job) : null),
    [content, job],
  );

  if (!resume || !content || !analysis) {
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

  const update = (patch: Partial<ResumeContent>) =>
    setContent((prev) => (prev ? { ...prev, ...patch } : prev));

  function save() {
    if (!resume || !content || !analysis) return;
    saveResume({ ...resume, name, content, atsScore: analysis.total, status: "Pronto" });
    toast.success("Currículo salvo.");
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-64 flex-1 space-y-2">
          <Label htmlFor="resume-name">Nome do currículo</Label>
          <Input
            id="resume-name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
          {job && (
            <p className="text-sm text-muted-foreground">
              Adaptado para {job.title} — {resume.companyName}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void navigate({ to: "/resumes" })}>
            Biblioteca
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (!exportResumePdf(content, name || "curriculo"))
                toast.error("Permita pop-ups para exportar o PDF.");
            }}
          >
            <Download className="mr-2 h-4 w-4" aria-hidden />
            Exportar PDF
          </Button>
          <Button onClick={save}>
            <Save className="mr-2 h-4 w-4" aria-hidden />
            Salvar
          </Button>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cabeçalho</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="c-name">Nome</Label>
                <Input id="c-name" value={content.fullName} onChange={(e) => update({ fullName: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-headline">Cargo</Label>
                <Input id="c-headline" value={content.headline} onChange={(e) => update({ headline: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-contact">Contato</Label>
                <Input id="c-contact" value={content.contact} onChange={(e) => update({ contact: e.target.value })} />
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
              <p className="mt-2 text-xs text-muted-foreground">Separe por vírgulas.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Experiências</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {content.experiences.map((exp, index) => (
                <div key={exp.id} className="space-y-3">
                  {index > 0 && <Separator />}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      aria-label="Cargo"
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
                    aria-label="Bullet points"
                    rows={4}
                    value={exp.bullets.join("\n")}
                    onChange={(e) =>
                      update({
                        experiences: content.experiences.map((x) =>
                          x.id === exp.id
                            ? { ...x, bullets: e.target.value.split("\n").filter(Boolean) }
                            : x,
                        ),
                      })
                    }
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      update({ experiences: content.experiences.filter((x) => x.id !== exp.id) })
                    }
                  >
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                    Remover
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  update({
                    experiences: [
                      ...content.experiences,
                      {
                        id: `exp-${Date.now()}`,
                        role: "",
                        company: "",
                        period: "",
                        bullets: [],
                      },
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
              <CardTitle className="text-base">Informações adicionais</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                aria-label="Informações adicionais"
                rows={3}
                maxLength={800}
                value={content.additional}
                onChange={(e) => update({ additional: e.target.value })}
              />
            </CardContent>
          </Card>

          <ATSScore analysis={analysis} />
        </div>

        <div className="xl:sticky xl:top-20 xl:self-start">
          <ResumePreview content={content} />
        </div>
      </div>
    </div>
  );
}
