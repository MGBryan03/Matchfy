import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — Matchfy" },
      { name: "description", content: "Como o Matchfy coleta, utiliza, armazena e protege seus dados pessoais (LGPD)." },
      { property: "og:title", content: "Política de Privacidade — Matchfy" },
      { property: "og:description", content: "Política de privacidade e direitos do titular no Matchfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacidadePage,
});

function PrivacidadePage() {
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
          Documento-base elaborado para conformidade com a LGPD (Lei nº 13.709/2018). Versão 2026-12-01 — sujeito a revisão jurídica antes do lançamento comercial.
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Política de Privacidade</h1>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">1. Dados coletados</h2>
          <p className="text-muted-foreground">
            Coletamos apenas os dados necessários para o funcionamento do Matchfy: nome, e-mail, informações profissionais inseridas por você (perfil, currículos, candidaturas, análises ATS e simulações de entrevista) e registros técnicos mínimos de segurança e uso.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">2. Uso de Inteligência Artificial</h2>
          <p className="text-muted-foreground">
            Recursos de IA processam apenas o contexto necessário para gerar análises, traduções, entrevistas ou recomendações. O Matchfy nunca inventa experiências profissionais e você pode revogar o consentimento de processamento por IA em Configurações.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">3. Retenção e exclusão</h2>
          <p className="text-muted-foreground">
            Seus dados permanecem armazenados enquanto sua conta estiver ativa. Você pode exportar todos os seus dados em JSON, apagar currículos e históricos ou excluir sua conta definitivamente a qualquer momento em Configurações.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">4. Direitos do titular (LGPD)</h2>
          <p className="text-muted-foreground">
            Você tem direito à confirmação de tratamento, acesso, correção, portabilidade, revogação de consentimento e eliminação dos dados pessoais, exercíveis diretamente no painel ou pelo canal de Suporte.
          </p>
        </section>
      </main>
    </div>
  );
}