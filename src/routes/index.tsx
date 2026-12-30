import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  FileCheck2,
  History,
  KeyRound,
  Sparkles,
  Target,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Matchfy — Vagas compatíveis e currículo pronto para ATS" },
      {
        name: "description",
        content:
          "Compare seu perfil com os requisitos de cada vaga, veja seu Match e gere um currículo otimizado para ATS.",
      },
      { property: "og:title", content: "Matchfy — Vagas compatíveis e currículo pronto para ATS" },
      {
        property: "og:description",
        content:
          "Conecte seu perfil às melhores oportunidades e gere uma versão do seu currículo personalizada para cada vaga.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const steps = [
  {
    number: "01",
    title: "Crie seu perfil",
    description: "Cadastre experiências, competências, formação e objetivos profissionais.",
    icon: Sparkles,
  },
  {
    number: "02",
    title: "Encontre seu Match",
    description: "Compare automaticamente seu perfil com os requisitos das vagas.",
    icon: Target,
  },
  {
    number: "03",
    title: "Otimize seu currículo",
    description: "Gere uma versão personalizada e preparada para sistemas ATS.",
    icon: Wand2,
  },
];

const benefits = [
  {
    title: "Match inteligente",
    description: "Um score claro de 0 a 100 para cada vaga.",
    icon: Target,
  },
  {
    title: "Análise de compatibilidade",
    description: "Veja exatamente o que você atende e o que falta.",
    icon: BarChart3,
  },
  {
    title: "Palavras-chave ATS",
    description: "Descubra os termos que os sistemas de triagem procuram.",
    icon: KeyRound,
  },
  {
    title: "Currículo personalizado",
    description: "Uma versão do seu currículo feita para cada vaga.",
    icon: FileCheck2,
  },
  {
    title: "Histórico de versões",
    description: "Cada versão independente e organizada.",
    icon: History,
  },
  {
    title: "Acompanhamento de candidaturas",
    description: "Do interesse à oferta, tudo em um quadro só.",
    icon: ArrowRight,
  },
];

function Landing() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            <span className="text-lg font-semibold tracking-tight">Matchfy</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/vagas">Vagas</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/login">Entrar</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">Criar conta</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="secondary" className="mb-6">
              Match de vagas + currículo ATS
            </Badge>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              Encontre vagas que combinam com você.{" "}
              <span className="text-primary">Crie currículos que passam pelo ATS.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Conecte seu perfil às melhores oportunidades e gere uma versão do seu currículo
              personalizada para cada vaga.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/signup">
                  Encontrar minha vaga
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/signup">Criar meu currículo</Link>
              </Button>
            </div>
          </div>

          <div className="ink-panel mx-auto mt-16 max-w-4xl rounded-2xl p-8 shadow-raised">
            <div className="grid gap-6 sm:grid-cols-3">
              {[
                { value: "0–100", label: "Score de compatibilidade explicado por requisito" },
                { value: "ATS", label: "Palavras-chave da vaga conferidas no seu currículo" },
                {
                  value: "Você decide",
                  label: "O envio é sempre seu, pelo canal oficial da empresa",
                },
              ].map((stat) => (
                <div key={stat.label} className="text-center">
                  <p className="text-3xl font-bold text-primary">{stat.value}</p>
                  <p className="mt-1 text-sm text-ink-foreground/70">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t bg-secondary/40 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-3xl font-bold">Como funciona</h2>
            <p className="mt-2 text-muted-foreground">Três passos do perfil ao currículo pronto.</p>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {steps.map((step) => (
                <Card key={step.number} className="card-hover">
                  <CardHeader>
                    <span className="text-sm font-semibold text-primary">{step.number}</span>
                    <CardTitle className="flex items-center gap-2 text-xl">
                      <step.icon className="h-5 w-5 text-primary" aria-hidden />
                      {step.title}
                    </CardTitle>
                    <CardDescription>{step.description}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-3xl font-bold">
              Tudo o que você precisa para se candidatar melhor
            </h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {benefits.map((benefit) => (
                <Card key={benefit.title} className="card-hover">
                  <CardContent className="p-6">
                    <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                      <benefit.icon className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className="font-semibold">{benefit.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{benefit.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="ink-panel rounded-2xl px-8 py-14 text-center">
              <h2 className="mx-auto max-w-2xl text-3xl font-bold sm:text-4xl">
                Seu próximo emprego começa com um currículo feito para a vaga certa.
              </h2>
              <Button asChild size="lg" className="mt-8">
                <Link to="/signup">
                  Começar agora
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <span>© {new Date().getFullYear()} Matchfy</span>
          <span>Feito para quem busca a vaga certa.</span>
        </div>
      </footer>
    </div>
  );
}
