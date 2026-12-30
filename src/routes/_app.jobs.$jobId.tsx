import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  MapPin,
  Sparkles,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { MatchScore } from "@/components/match-score";
import { MatchBreakdown } from "@/components/match-breakdown";
import { EmptyState, ErrorState } from "@/components/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { applicationSubmissionLabel, applicationSubmissionState, isDemoJob } from "@/lib/stage5";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeDate } from "@/components/job-card";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { calculateMatch } from "@/services/matching";
import { uid } from "@/lib/profile-utils";

export const Route = createFileRoute("/_app/jobs/$jobId")({
  head: () => ({
    meta: [
      { title: "Detalhes da vaga — Matchfy" },
      {
        name: "description",
        content: "Veja requisitos, empresa e sua análise de compatibilidade.",
      },
      { property: "og:title", content: "Detalhes da vaga — Matchfy" },
      { property: "og:description", content: "Análise completa de compatibilidade com a vaga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JobDetailPage,
});

function JobDetailPage() {
  const { jobId } = Route.useParams();
  const { state, upsertApplication, toggleSavedJob } = useApp();
  const { getJob, getCompany, getJobUrl, isLoading, isError, refetch } = useJobsData();
  const navigate = useNavigate();
  const job = getJob(jobId);
  const [busy, setBusy] = useState(false);
  const application = state.applications.find((a) => a.jobId === jobId);

  const match = useMemo(
    () => (job ? calculateMatch(state.profile, job) : null),
    [job, state.profile],
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title="Não foi possível carregar a vaga"
        description="A fonte de vagas falhou. Nenhuma vaga demo foi exibida no lugar."
        onRetry={refetch}
      />
    );
  }

  if (!job || !match) {
    return (
      <EmptyState
        title="Vaga não encontrada"
        description="Esta vaga pode ter sido removida ou já foi preenchida."
        action={
          <Button asChild>
            <Link to="/jobs">Voltar para vagas</Link>
          </Button>
        }
      />
    );
  }

  const company = getCompany(job.companyId);
  const saved = state.savedJobs.includes(job.id);

  const demo = isDemoJob(job);
  const submission = application ? applicationSubmissionState(application) : null;
  const originalUrl = getJobUrl(job.id);

  async function saveToBoard(nextState: "saved" | "redirected" | "confirmed_manual") {
    if (!job || demo) return;
    setBusy(true);
    const now = new Date().toISOString();
    const ok = await upsertApplication({
      id: application?.id ?? uid("app"),
      jobId: job.id,
      status:
        nextState === "confirmed_manual"
          ? "Currículo enviado"
          : (application?.status ?? "Interessado"),
      appliedAt:
        nextState === "confirmed_manual"
          ? application?.appliedAt || now
          : (application?.appliedAt ?? ""),
      notes: application?.notes ?? "",
      score: match?.score ?? 0,
      jobSnapshot: job,
      companyName: company.name,
      submissionState: nextState,
      submissionConfirmedAt:
        nextState === "confirmed_manual"
          ? (application?.submissionConfirmedAt ?? now)
          : application?.submissionConfirmedAt,
      ...(originalUrl ? { externalUrl: originalUrl } : {}),
      history: application?.history,
    });
    setBusy(false);
    if (!ok) {
      toast.error("Não foi possível salvar no seu quadro.");
      return;
    }
    toast.success(
      nextState === "confirmed_manual"
        ? "Envio confirmado por você e registrado no quadro."
        : nextState === "redirected"
          ? "Salva no quadro como redirecionada. Confirme aqui depois de se candidatar no anúncio."
          : "Vaga salva no seu quadro. Isso ainda não é uma candidatura enviada.",
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={() => void navigate({ to: "/jobs" })}>
        <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
        Voltar
      </Button>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardContent className="space-y-4 py-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
                  <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <Building2 className="h-4 w-4" aria-hidden />
                    {company.name}
                  </p>
                </div>
                <MatchScore score={match.score} size="lg" />
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="gap-1">
                  <MapPin className="h-3 w-3" aria-hidden />
                  {job.location} · {job.workModel}
                </Badge>
                <Badge variant="secondary">{job.seniority}</Badge>
                <Badge variant="secondary" className="gap-1">
                  <Wallet className="h-3 w-3" aria-hidden />
                  {job.salaryMin
                    ? `R$ ${job.salaryMin.toLocaleString("pt-BR")} – R$ ${(job.salaryMax ?? job.salaryMin).toLocaleString("pt-BR")}`
                    : "A combinar"}
                </Badge>
                <Badge variant="outline">{relativeDate(job.publishedAt)}</Badge>
                {demo && <Badge variant="destructive">Demo — não é uma vaga real</Badge>}
                {application && (
                  <Badge variant="outline">{applicationSubmissionLabel(application)}</Badge>
                )}
              </div>

              {demo && (
                <Alert>
                  <AlertTitle>Vaga demo</AlertTitle>
                  <AlertDescription>
                    Exemplo fictício de desenvolvimento. Candidatura bloqueada: ela não existe de
                    verdade.
                  </AlertDescription>
                </Alert>
              )}
              <div className="flex flex-wrap gap-3 pt-2">
                {!application && (
                  <Button onClick={() => void saveToBoard("saved")} disabled={busy || demo}>
                    Salvar no quadro
                  </Button>
                )}
                {originalUrl &&
                  !demo &&
                  submission !== "confirmed_manual" &&
                  submission !== "internal" && (
                    <Button asChild variant={application ? "default" : "secondary"}>
                      <a
                        href={originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => void saveToBoard("redirected")}
                      >
                        Candidatar-se no anúncio original
                      </a>
                    </Button>
                  )}
                {application &&
                  submission !== "confirmed_manual" &&
                  submission !== "internal" &&
                  !demo && (
                    <Button
                      variant="outline"
                      onClick={() => void saveToBoard("confirmed_manual")}
                      disabled={busy}
                    >
                      Já me candidatei — confirmar envio
                    </Button>
                  )}
                {application && (
                  <Button asChild variant="secondary">
                    <Link to="/candidaturas">Acompanhar no quadro</Link>
                  </Button>
                )}
                <Button asChild variant="secondary">
                  <Link to="/resume/create" search={{ jobId: job.id }}>
                    <Sparkles className="mr-2 h-4 w-4" aria-hidden />
                    Gerar currículo para esta vaga
                  </Link>
                </Button>
                <Button variant="outline" onClick={() => toggleSavedJob(job.id)}>
                  {saved ? (
                    <BookmarkCheck className="mr-2 h-4 w-4" aria-hidden />
                  ) : (
                    <Bookmark className="mr-2 h-4 w-4" aria-hidden />
                  )}
                  {saved ? "Salva" : "Salvar vaga"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sobre a vaga</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 text-sm leading-relaxed">
              <p>{job.description}</p>
              <Separator />
              <div>
                <h3 className="mb-2 font-semibold">Responsabilidades</h3>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  {job.responsibilities.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Requisitos obrigatórios</h3>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  {job.requirements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              {job.desirableRequirements.length > 0 && (
                <div>
                  <h3 className="mb-2 font-semibold">Diferenciais</h3>
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {job.desirableRequirements.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sobre a {company.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>{company.description}</p>
              <p>{company.website}</p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <MatchBreakdown match={match} />
        </div>
      </div>
    </div>
  );
}
