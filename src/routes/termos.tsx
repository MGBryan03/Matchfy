import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de Uso — Matchfy" },
      { name: "description", content: "Condições de uso, planos, política de uso justo e responsabilidades do Matchfy." },
      { property: "og:title", content: "Termos de Uso — Matchfy" },
      { property: "og:description", content: "Termos de uso e política de uso justo do Matchfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TermosPage,
});

function TermosPage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-6">
        <Link to="/" className="font-semibold text-foreground">Matchfy</Link>
        <Button asChild variant="ghost" size="sm">
          <Link to="/settings">Voltar</Link>
        </Button>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16 text-sm leading-relaxed text-foreground">
        <div className="rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
          Versão 2026-12-01 — documento-base para revisão jurídica antes da operação comercial.
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Termos de Uso</h1>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">1. Objeto</h2>
          <p className="text-muted-foreground">
            O Matchfy oferece ferramentas de busca de vagas, análise ATS, criação de currículos e preparação para entrevistas. As vagas exibidas podem ser agregadas de fontes públicas externas.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">2. Planos e uso justo</h2>
          <p className="text-muted-foreground">
            Os planos pagos (Premium e Pro) são ativados somente após confirmação de pagamento ou concessão administrativa auditada. O plano Pro conta com proteções operacionais de uso justo contra automação abusiva.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">3. Responsabilidade do usuário</h2>
          <p className="text-muted-foreground">
            O usuário é responsável pela veracidade das informações profissionais inseridas em seu perfil e currículos, bem como pela guarda de sua senha de acesso.
          </p>
        </section>
      </main>
    </div>
  );
}