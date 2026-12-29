import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { JobCard } from "@/components/job-card";
import { EmptyState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { rankJobs } from "@/services/matching";

export const Route = createFileRoute("/_app/matches")({
  head: () => ({
    meta: [
      { title: "Meus matches — Matchfy" },
      { name: "description", content: "Vagas com maior compatibilidade e vagas salvas." },
      { property: "og:title", content: "Meus matches — Matchfy" },
      { property: "og:description", content: "Suas melhores compatibilidades no Matchfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MatchesPage,
});

function MatchesPage() {
  const { state } = useApp();
  const { jobs, getJob } = useJobsData();
  const ranked = useMemo(() => rankJobs(state.profile, jobs), [state.profile, jobs]);
  const top = ranked.filter((m) => m.score >= 60);
  const saved = state.savedJobs
    .map((id) => ranked.find((m) => m.jobId === id))
    .filter((m): m is (typeof ranked)[number] => Boolean(m));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Meus matches</h1>
        <p className="mt-1 text-muted-foreground">
          Vagas em que seu perfil atende à maior parte dos requisitos.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Alta compatibilidade</h2>
        {top.length === 0 ? (
          <EmptyState
            title="Nenhum match acima de 60%"
            description="Adicione mais competências e experiências ao seu perfil para melhorar o cálculo."
            action={
              <Button asChild>
                <Link to="/profile">Atualizar perfil</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4">
            {top.map((match) => {
              const job = getJob(match.jobId);
              return job ? <JobCard key={job.id} job={job} score={match.score} /> : null;
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Vagas salvas</h2>
        {saved.length === 0 ? (
          <EmptyState
            title="Nenhuma vaga salva"
            description="Salve vagas interessantes para acompanhar depois."
          />
        ) : (
          <div className="grid gap-4">
            {saved.map((match) => {
              const job = getJob(match.jobId);
              return job ? <JobCard key={job.id} job={job} score={match.score} /> : null;
            })}
          </div>
        )}
      </section>
    </div>
  );
}
