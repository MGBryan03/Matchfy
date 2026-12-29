import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Crown, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useSubscription } from "@/lib/subscription";
import { FEATURE_MIN_PLAN, PLANS, type Feature } from "@/lib/plans";

export const COMING_SOON: Record<string, { title: string; feature: Feature; description: string }> = {
  "ats-score": {
    title: "ATS Score",
    feature: "ATS_ADVANCED",
    description: "Pontuação ATS avançada com diagnóstico detalhado do seu currículo.",
  },
  "job-hunter": {
    title: "Job Hunter AI",
    feature: "JOB_HUNTER_AI",
    description: "Uma IA que busca vagas para você todos os dias e avisa as melhores.",
  },
  "interview-simulator": {
    title: "Interview Simulator",
    feature: "INTERVIEW_SIMULATOR",
    description: "Treine entrevistas com perguntas da vaga e receba feedback por resposta.",
  },
  "career-roadmap": {
    title: "Career Roadmap",
    feature: "CAREER_ROADMAP",
    description: "Um plano passo a passo para chegar ao cargo que você quer.",
  },
  "career-score": {
    title: "Career Score",
    feature: "CAREER_SCORE_PARTIAL",
    description: "Uma nota da sua empregabilidade, com o que melhorar primeiro.",
  },
  copilot: {
    title: "Matchfy Copilot",
    feature: "COPILOT",
    description: "Converse com sua IA de carreira sobre vagas, currículo e entrevistas.",
  },
  "company-intelligence": {
    title: "Company Intelligence",
    feature: "COMPANY_INTELLIGENCE",
    description: "Cultura, processo seletivo e perfil de contratação de cada empresa.",
  },
  "salary-intelligence": {
    title: "Salary Intelligence",
    feature: "SALARY_INTELLIGENCE",
    description: "Faixas salariais reais e argumentos para negociar.",
  },
  "smart-application": {
    title: "Smart Application",
    feature: "SMART_APPLICATION",
    description: "Candidaturas otimizadas automaticamente para cada vaga.",
  },
};

export const Route = createFileRoute("/_app/em-breve/$slug")({
  loader: ({ params }) => {
    if (params.slug === "company-intelligence") throw redirect({ to: "/company-intelligence" });
    if (params.slug === "salary-intelligence") throw redirect({ to: "/salary-intelligence" });
    if (params.slug === "smart-application") throw redirect({ to: "/smart-application" });
    if (params.slug === "job-hunter") throw redirect({ to: "/job-hunter" });
    if (params.slug === "interview-simulator") throw redirect({ to: "/interview-simulator" });
    const item = COMING_SOON[params.slug];
    if (!item) throw notFound();
    return item;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Em breve"} — Matchfy` },
      { name: "description", content: loaderData?.description ?? "Novidade em breve no Matchfy." },
      { property: "og:title", content: `${loaderData?.title ?? "Em breve"} — Matchfy` },
      { property: "og:description", content: loaderData?.description ?? "Novidade em breve." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  notFoundComponent: () => <p className="p-6 text-muted-foreground">Área não encontrada.</p>,
  errorComponent: () => <p className="p-6 text-destructive">Não foi possível carregar esta área.</p>,
  component: ComingSoonPage,
});

function ComingSoonPage() {
  const item = Route.useLoaderData();
  const { can } = useSubscription();
  const required = PLANS[FEATURE_MIN_PLAN[item.feature]];
  const unlocked = can(item.feature);

  return (
    <div className="mx-auto max-w-2xl py-10">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Rocket className="h-7 w-7" aria-hidden />
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{item.title}</h1>
            <Badge variant="secondary">EM BREVE</Badge>
          </div>
          <p className="max-w-md text-muted-foreground">{item.description}</p>
          {unlocked ? (
            <p className="text-sm text-primary">Seu plano já inclui esta funcionalidade.</p>
          ) : (
            <Button asChild>
              <Link to="/planos">
                <Crown className="mr-2 h-4 w-4" aria-hidden />
                Disponível no {required.name}
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
