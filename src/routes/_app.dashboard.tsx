import { PlanUsageCard } from "@/components/plan-usage";
import { ProDashboard } from "@/components/pro-dashboard";
import { useSubscription } from "@/lib/subscription";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Briefcase, FileText, Target, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { JobCard } from "@/components/job-card";
import { EmptyState } from "@/components/states";
import { useApp } from "@/lib/store";
import { profileCompletion } from "@/lib/profile-utils";
import { rankJobs } from "@/services/matching";
import { useJobsData } from "@/lib/jobs";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Matchfy" },
      { name: "description", content: "Acompanhe matches, candidaturas e currículos ATS." },
      { property: "og:title", content: "Dashboard — Matchfy" },
      { property: "og:description", content: "Seu painel de matches e candidaturas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { subscription } = useSubscription();
  const { state } = useApp();
  const { jobs, getJob } = useJobsData();
  const { profile, applications, resumes } = state;
  const completion = profileCompletion(profile);
  const ranked = rankJobs(profile, jobs).slice(0, 3);
  const strongMatches = rankJobs(profile, jobs).filter((m) => m.score >= 70).length;

  const stats = [
    { label: "Matches acima de 70%", value: strongMatches, icon: Target },
    { label: "Candidaturas ativas", value: applications.length, icon: Briefcase },
    { label: "Currículos ATS", value: resumes.length, icon: FileText },
    { label: "Perfil completo", value: `${completion.percent}%`, icon: TrendingUp },
  ];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">
          Olá, {state.account?.firstName ?? "candidato"}.
        </h1>
        <p className="mt-1 text-muted-foreground">
          Veja como seu perfil se compara às vagas disponíveis hoje.
        </p>
      </header>

      <PlanUsageCard />
      {subscription.plan === "pro" && <ProDashboard />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-4 py-6">
              <span className="rounded-lg bg-primary/10 p-2.5 text-primary">
                <stat.icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-2xl font-bold tabular-nums">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {completion.percent < 100 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Complete seu perfil</CardTitle>
            <CardDescription>
              Quanto mais completo, mais preciso é o cálculo de compatibilidade.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={completion.percent} aria-label={`Perfil ${completion.percent}% completo`} />
            <ul className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
              {completion.missing.slice(0, 6).map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
            <Button asChild variant="outline">
              <Link to="/profile">Completar perfil</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Vagas recomendadas</h2>
          <Button asChild variant="ghost">
            <Link to="/jobs">
              Ver todas
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
        {ranked.length === 0 ? (
          <EmptyState
            title="Nenhuma recomendação ainda"
            description="Complete seu perfil para receber vagas compatíveis."
          />
        ) : (
          <div className="grid gap-4">
            {ranked.map((match) => {
              const job = getJob(match.jobId);
              return job ? <JobCard key={job.id} job={job} score={match.score} /> : null;
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Candidaturas recentes</h2>
        {applications.length === 0 ? (
          <EmptyState
            title="Nenhuma candidatura registrada"
            description="Ao se candidatar a uma vaga, ela aparece aqui e no quadro de candidaturas."
            action={
              <Button asChild>
                <Link to="/jobs">Encontrar vagas</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3">
            {applications.slice(0, 4).map((application) => {
              const job = getJob(application.jobId);
              return (
                <Card key={application.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div>
                      <p className="font-medium">{job?.title ?? "Vaga"}</p>
                      <p className="text-sm text-muted-foreground">{application.status}</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/applications">Ver quadro</Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
