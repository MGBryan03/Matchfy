import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Minus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApp } from "@/lib/store";
import { useSubscription } from "@/lib/subscription";
import { PLANS, PLAN_ORDER, formatBRL, yearlySavingsPercent, type PlanCode } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos — Matchfy, sua IA de carreira" },
      {
        name: "description",
        content:
          "Compare os planos Free, Premium e Pro do Matchfy e tenha uma IA trabalhando pela sua carreira.",
      },
      { property: "og:title", content: "Planos — Matchfy" },
      {
        property: "og:description",
        content: "Free, Premium e Pro: escolha a experiência ideal para sua carreira.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlanosPage,
});

function PlanosPage() {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const { state } = useApp();
  const { effectivePlan } = useSubscription();
  const navigate = useNavigate();

  function choose(code: PlanCode) {
    if (!state.account) {
      void navigate({ to: "/signup" });
      return;
    }
    if (code === effectivePlan) return;
    toast.info(
      "Pagamentos online estão em ativação. A liberação de planos pagos ocorre somente após confirmação de pagamento ou concessão administrativa.",
    );
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          Matchfy
        </Link>
        <Button asChild variant="ghost">
          <Link to={state.account ? "/dashboard" : "/login"}>
            {state.account ? "Voltar ao painel" : "Entrar"}
          </Link>
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20">
        <section className="mx-auto max-w-3xl py-10 text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Matchfy — sua IA pessoal para conquistar sua próxima vaga
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
            Tenha uma IA trabalhando pela sua carreira.
          </h1>
          <p className="mt-4 text-muted-foreground sm:text-lg">
            Analise vagas, descubra suas chances reais, adapte seu currículo automaticamente, treine
            entrevistas e descubra exatamente o que falta para conquistar sua próxima oportunidade.
          </p>
          <Tabs
            value={cycle}
            onValueChange={(v) => setCycle(v as "monthly" | "yearly")}
            className="mt-8 inline-flex"
          >
            <TabsList>
              <TabsTrigger value="monthly">Mensal</TabsTrigger>
              <TabsTrigger value="yearly">
                Anual
                <Badge variant="secondary" className="ml-2">
                  -{yearlySavingsPercent(PLANS.premium)}%
                </Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </section>

        <div className="grid gap-6 md:grid-cols-3">
          {PLAN_ORDER.map((code) => {
            const plan = PLANS[code];
            const featured = code === "premium";
            const current = state.account && effectivePlan === code;
            const price = cycle === "monthly" ? plan.priceMonthlyCents : plan.priceYearlyCents;
            const savings = (plan.priceMonthlyCents * 12 - plan.priceYearlyCents) / 100;
            return (
              <Card
                key={code}
                className={cn(
                  "relative flex flex-col",
                  featured && "border-primary shadow-lg md:-translate-y-2",
                  code === "pro" && "bg-foreground text-background",
                )}
              >
                {plan.badge && (
                  <Badge
                    className={cn(
                      "absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap",
                      code === "pro" && "bg-background text-foreground hover:bg-background",
                    )}
                  >
                    {plan.badge}
                  </Badge>
                )}
                <CardHeader>
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  <p
                    className={cn(
                      "text-sm",
                      code === "pro" ? "opacity-70" : "text-muted-foreground",
                    )}
                  >
                    {plan.tagline}
                  </p>
                  <div className="pt-4">
                    <span className="text-4xl font-bold">
                      {price ? formatBRL(price) : "Grátis"}
                    </span>
                    {price > 0 && (
                      <span className="text-sm opacity-70">
                        /{cycle === "monthly" ? "mês" : "ano"}
                      </span>
                    )}
                  </div>
                  {cycle === "yearly" && price > 0 && (
                    <p className="text-xs font-medium text-primary">
                      Economize {formatBRL(savings * 100)} por ano
                    </p>
                  )}
                </CardHeader>
                <CardContent className="flex-1 space-y-4">
                  <ul className="space-y-2">
                    {plan.highlights.map((h) => (
                      <li key={h} className="flex gap-2 text-sm">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                        {h}
                      </li>
                    ))}
                  </ul>
                  {plan.limitations.length > 0 && (
                    <ul className="space-y-2 border-t pt-4">
                      {plan.limitations.map((l) => (
                        <li key={l} className="flex gap-2 text-sm opacity-60">
                          <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                          {l}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
                <CardFooter>
                  <Button
                    className="w-full"
                    variant={featured ? "default" : code === "pro" ? "secondary" : "outline"}
                    disabled={!!current}
                    onClick={() => choose(code)}
                  >
                    {current ? "Plano atual" : plan.cta}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
        <p className="mt-8 text-center text-xs text-muted-foreground">
          Todos os planos têm limites mensais finitos, exibidos em cada card. Pagamentos online
          estão desativados neste momento: nenhum plano pago é cobrado ou liberado sem confirmação
          de pagamento ou concessão administrativa auditada.
        </p>
      </main>
    </div>
  );
}
