import { Link } from "@tanstack/react-router";
import { ArrowRight, Calendar, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useCareerData } from "@/lib/career-data";
import { LoadingState, ErrorState } from "@/components/states";

export function ProDashboard() {
  const career = useCareerData();
  const upcoming = career.state.applications
    .filter((a) => a.interviewAt && Date.parse(a.interviewAt) >= Date.now())
    .sort((a, b) => Date.parse(a.interviewAt ?? "") - Date.parse(b.interviewAt ?? ""));
  const next = upcoming[0];
  const progress = career.roadmap?.steps.length
    ? Math.round(
        career.roadmap.steps.reduce((n, s) => n + s.progress, 0) / career.roadmap.steps.length,
      )
    : 0;
  if (career.loading) return <LoadingState rows={1} />;
  if (career.error) return <ErrorState onRetry={() => void career.reload()} />;
  return (
    <section className="space-y-6 border-y py-6">
      <h2 className="text-2xl font-bold">Seu centro de inteligência de carreira.</h2>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-3">
          <div className="flex justify-between">
            <h3 className="font-semibold">Career Score</h3>
            <strong className="text-primary">{career.score.total}/1000</strong>
          </div>
          <Progress value={career.score.total / 10} />
          <Button asChild variant="ghost" size="sm">
            <Link to="/career-score">
              Ver evolução
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="space-y-3">
          <div className="flex justify-between">
            <h3 className="font-semibold">Progresso do Roadmap</h3>
            <strong>{progress}%</strong>
          </div>
          <Progress value={progress} />
          <Button asChild variant="ghost" size="sm">
            <Link to="/roadmap">
              {career.roadmap ? "Continuar desenvolvimento" : "Criar roadmap"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
      <div className="border-l-4 border-primary bg-accent p-5">
        <h3 className="flex items-center gap-2 font-semibold">
          <Sparkles className="h-5 w-5 text-primary" />
          Próxima melhor ação
        </h3>
        <p className="my-3 text-sm">
          {next
            ? "Você possui uma entrevista próxima. Faça uma simulação baseada nesta vaga."
            : (career.score.actions[0]?.title ??
              "Prepare sua próxima candidatura com uma vaga compatível e um currículo personalizado.")}
        </p>
        <Button asChild>
          {next ? (
            <Link to="/interview-simulator" search={{ jobId: next.jobId }}>
              Começar agora
            </Link>
          ) : (
            <Link to={career.score.actions[0]?.to ?? "/smart-application"}>Começar agora</Link>
          )}
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">
          Sugestão baseada nas suas candidaturas e nos indicadores de carreira.
        </p>
      </div>
      <section className="space-y-3">
        <h3 className="font-semibold">Próximas entrevistas</h3>
        {upcoming.length ? (
          upcoming.slice(0, 3).map((a) => (
            <div key={a.id} className="flex flex-wrap justify-between gap-3 border-b pb-3 text-sm">
              <span>{career.getJob(a.jobId)?.title ?? a.jobSnapshot?.title ?? "Vaga"}</span>
              <span className="flex gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                {new Date(a.interviewAt ?? "").toLocaleString("pt-BR")}
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">Nenhuma entrevista agendada.</p>
        )}
      </section>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link to="/company-intelligence">Preparar empresa</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/salary-intelligence">Estimar pretensão salarial</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/candidaturas">Gerenciar candidaturas</Link>
        </Button>
      </div>
    </section>
  );
}
