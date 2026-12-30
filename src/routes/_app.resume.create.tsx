import { useSubscription } from "@/lib/subscription";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MatchBreakdown } from "@/components/match-breakdown";
import {
  ResumePreview,
  ResumeTemplatePicker,
  type ResumeTemplateId,
} from "@/components/resume-preview";
import { getTemplate } from "@/lib/resume-export";
import { analyzeReadability } from "@/lib/readability";
import { buildEvidenceReport } from "@/lib/evidence";
import { EmptyState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { buildBaseResume, createResume, generateAtsResume } from "@/services/ats";
import { rankJobs } from "@/services/matching";

export const Route = createFileRoute("/_app/resume/create")({
  validateSearch: (search: Record<string, unknown>) => ({
    jobId: typeof search["jobId"] === "string" ? search["jobId"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Gerar currículo ATS — Matchfy" },
      {
        name: "description",
        content: "Crie uma versão do currículo adaptada aos requisitos da vaga.",
      },
      { property: "og:title", content: "Gerar currículo ATS — Matchfy" },
      { property: "og:description", content: "Currículo adaptado à vaga, sem inventar dados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CreateResumePage,
});

function CreateResumePage() {
  const { jobId } = Route.useSearch();
  const { state, saveResume } = useApp();
  const { jobs, getJob, getCompany } = useJobsData();
  const navigate = useNavigate();
  const { remaining, promptUpgrade } = useSubscription();
  const [generating, setGenerating] = useState(false);
  const [templateId, setTemplateId] = useState<ResumeTemplateId>("ats");

  const job = jobId ? getJob(jobId) : undefined;
  const suggestions = useMemo(
    () => rankJobs(state.profile, jobs).slice(0, 5),
    [state.profile, jobs],
  );
  const result = useMemo(
    () => (job ? generateAtsResume(state.profile, job, buildBaseResume(state.profile)) : null),
    [job, state.profile],
  );

  useEffect(() => {
    if (!generating) return;
    if (remaining("resumes") <= 0) {
      setGenerating(false);
      toast.error("Você atingiu o limite de currículos do seu plano.");
      promptUpgrade("RESUME_TAILORING");
      return;
    }
    const timer = setTimeout(() => {
      if (!job || !result) return;
      const company = getCompany(job.companyId);
      const resume = createResume({
        name: `${job.title} — ${company.name}`,
        content: {
          ...result.content,
          language: templateId === "international" ? ("en" as const) : ("pt" as const),
        },
        mode: templateId,
        job,
        companyName: company.name,
      });
      saveResume(resume);
      setGenerating(false);
      toast.success("Currículo adaptado gerado.");
      void navigate({ to: "/resume/$resumeId/edit", params: { resumeId: resume.id } });
    }, 900);
    return () => clearTimeout(timer);
  }, [
    generating,
    job,
    result,
    saveResume,
    navigate,
    templateId,
    getCompany,
    remaining,
    promptUpgrade,
  ]);

  if (!job || !result) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">Gerar currículo ATS</h1>
          <p className="mt-1 text-muted-foreground">Escolha a vaga que servirá de referência.</p>
        </header>
        {suggestions.length === 0 ? (
          <EmptyState title="Nenhuma vaga disponível" description="Volte para a busca de vagas." />
        ) : (
          <div className="grid gap-3">
            {suggestions.map((match) => {
              const suggestion = getJob(match.jobId);
              if (!suggestion) return null;
              return (
                <Card key={suggestion.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div>
                      <p className="font-medium">{suggestion.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {getCompany(suggestion.companyId).name} · {match.score}% de compatibilidade
                      </p>
                    </div>
                    <Button asChild size="sm">
                      <Link to="/resume/create" search={{ jobId: suggestion.id }}>
                        Selecionar
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const company = getCompany(job.companyId);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Gerar currículo ATS</h1>
        <p className="mt-1 text-muted-foreground">
          Vaga de referência: {job.title} — {company.name}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">O que faremos</CardTitle>
            <CardDescription>
              Reorganizamos e priorizamos apenas as informações que você já cadastrou. Nada é
              inventado — o que faltar aparece como recomendação.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Priorizar competências e experiências aderentes à vaga</li>
              <li>• Ajustar o resumo profissional à linguagem do anúncio</li>
              <li>• Estruturar tudo em formato legível por sistemas ATS</li>
            </ul>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Recomendações identificadas</h3>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                {result.recommendations.map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ol>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold">Modelo linear</p>
              <ResumeTemplatePicker value={templateId} onChange={setTemplateId} />
              <p className="text-xs text-muted-foreground">{getTemplate(templateId).description}</p>
            </div>
            <p className="text-xs text-muted-foreground">
              Legibilidade de extração estimada: {analyzeReadability(result.content).score}/100.{" "}
              {buildEvidenceReport(result.content).summary}
            </p>
            <details>
              <summary className="cursor-pointer text-sm font-medium">
                Pré-visualizar a versão gerada
              </summary>
              <div className="mt-3 overflow-x-auto">
                <ResumePreview content={result.content} template={getTemplate(templateId)} />
              </div>
            </details>
            <Button size="lg" disabled={generating} onClick={() => setGenerating(true)}>
              {generating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" aria-hidden />
              )}
              {generating ? "Gerando currículo..." : "Gerar currículo adaptado"}
            </Button>
          </CardContent>
        </Card>

        <MatchBreakdown match={result.match} />
      </div>
    </div>
  );
}
