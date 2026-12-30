import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ExternalLink,
  MapPin,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CommuteCalculator } from "@/components/commute-calculator";
import { ReportJobButton } from "@/components/report-job";
import { getPublicJob } from "@/lib/public-jobs.functions";
import { jobIdFromSlug, jobPostingJsonLd, publicJobMeta, publicJobSlug } from "@/lib/public-portal";

export const Route = createFileRoute("/vagas/$slug")({
  loader: async ({ params }) => {
    const { job, source } = await getPublicJob({ data: { id: jobIdFromSlug(params.slug) } });
    if (!job) throw notFound();
    return { job, source };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Vaga — Matchfy" }, { name: "robots", content: "noindex" }] };
    const { job } = loaderData;
    // Origem relativa nas metas; JSON-LD usa caminho público estável.
    const meta = publicJobMeta(job, "");
    return {
      meta: [
        { title: meta.title },
        { name: "description", content: meta.description },
        { property: "og:title", content: meta.title },
        { property: "og:description", content: meta.description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "index, follow" },
      ],
      links: [{ rel: "canonical", href: `/vagas/${publicJobSlug(job)}` }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(jobPostingJsonLd(job, "")).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  component: PublicJobPage,
});

function PublicJobPage() {
  const { job } = Route.useLoaderData();
  const salary =
    job.salaryMin == null && job.salaryMax == null
      ? "Salário não informado na fonte"
      : [job.salaryMin, job.salaryMax]
          .filter((v): v is number => v != null)
          .map((v) =>
            v.toLocaleString("pt-BR", {
              style: "currency",
              currency: job.salaryCurrency ?? "BRL",
              maximumFractionDigits: 0,
            }),
          )
          .join(" – ") +
        (job.salaryPeriod === "hour" ? "/h" : job.salaryPeriod === "year" ? "/ano" : "/mês");

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            Matchfy
          </Link>
          <Button asChild variant="ghost">
            <Link to="/login">Entrar</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/vagas">
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden /> Todas as vagas
          </Link>
        </Button>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{job.workModel}</Badge>
            <Badge variant="outline">{job.seniority}</Badge>
            {job.area && <Badge variant="outline">{job.area}</Badge>}
            {job.scamRiskLevel === "medium" && (
              <Badge variant="outline" className="text-amber-600">
                <ShieldAlert className="mr-1 h-3 w-3" aria-hidden /> Sinais de atenção — verifique a
                fonte antes de enviar dados
              </Badge>
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{job.title}</h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Building2 className="h-4 w-4" aria-hidden />
              {job.companyName}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden />
              {job.location}
            </span>
            <span className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" aria-hidden />
              Publicada em {new Date(job.publishedAt).toLocaleDateString("pt-BR")}
            </span>
          </p>
          <p className="font-medium">{salary}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild>
              <Link to="/signup">Calcular meu Match e criar currículo ATS</Link>
            </Button>
            {job.sourceUrl && (
              <Button asChild variant="outline">
                <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
                  Ver na fonte original <ExternalLink className="ml-1.5 h-4 w-4" aria-hidden />
                </a>
              </Button>
            )}
            <ReportJobButton job={job} />
          </div>
          <p className="text-xs text-muted-foreground">
            Nunca pague taxa para se candidatar nem compartilhe senha/código de verificação.
            Desconfie de contato fora dos canais oficiais da empresa.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Descrição da vaga</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed">
            <p className="whitespace-pre-line">
              {job.description || "A fonte não trouxe descrição detalhada para esta vaga."}
            </p>
            {job.responsibilities.length > 0 && (
              <div>
                <h2 className="mb-2 font-semibold">Responsabilidades</h2>
                <ul className="list-disc space-y-1 pl-5">
                  {job.responsibilities.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {job.requirements.length > 0 && (
              <div>
                <h2 className="mb-2 font-semibold">Requisitos</h2>
                <ul className="list-disc space-y-1 pl-5">
                  {job.requirements.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {job.desirableRequirements.length > 0 && (
              <div>
                <h2 className="mb-2 font-semibold">Diferenciais</h2>
                <ul className="list-disc space-y-1 pl-5">
                  {job.desirableRequirements.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {job.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {job.keywords.map((k) => (
                  <Badge key={k} variant="secondary">
                    {k}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <CommuteCalculator
          defaultDaysPerWeek={job.workModel === "Remoto" ? 0 : job.workModel === "Híbrido" ? 3 : 5}
        />
      </main>
    </div>
  );
}
