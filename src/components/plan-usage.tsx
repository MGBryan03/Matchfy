import { Link } from "@tanstack/react-router";
import { AlertTriangle, Crown } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useSubscription } from "@/lib/subscription";
import { LIMIT_LABEL, PLANS, isUnlimited, type LimitKey } from "@/lib/plans";

const KEYS: LimitKey[] = ["analyses", "resumes", "interviews", "copilot_messages"];

export function PlanUsageCard() {
  const { loading, error, subscription, usage, limit, reload } = useSubscription();
  const plan = PLANS[subscription.plan];

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Não foi possível carregar seu plano</AlertTitle>
        <AlertDescription className="flex items-center justify-between gap-2">
          Tente novamente em instantes.
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            Recarregar
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const rows = KEYS.map((key) => {
    const max = limit(key);
    const used = usage[key] ?? 0;
    const pct = isUnlimited(max) ? 0 : max === 0 ? 100 : Math.min(100, (used / max) * 100);
    return { key, max, used, pct };
  });
  const nearLimit = rows.some((r) => r.max > 0 && r.pct >= 80);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-primary" aria-hidden />
            Seu plano
          </CardTitle>
          <CardDescription>Uso no ciclo mensal atual.</CardDescription>
        </div>
        <Badge variant={subscription.plan === "free" ? "secondary" : "default"}>
          {plan.name.toUpperCase()}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {nearLimit && subscription.plan !== "pro" && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Você está perto do limite do seu plano.</AlertTitle>
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.key} className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span>{LIMIT_LABEL[r.key]}</span>
                <span className="tabular-nums text-muted-foreground">
                  {isUnlimited(r.max)
                    ? `${r.used} / ilimitado`
                    : r.max === 0
                      ? "Não incluso"
                      : `${r.used} / ${r.max}`}
                </span>
              </div>
              <Progress value={isUnlimited(r.max) ? 100 : r.pct} />
            </div>
          ))}
        </div>
        {subscription.plan !== "pro" && (
          <Button asChild className="w-full sm:w-auto">
            <Link to="/planos">
              {subscription.plan === "free" ? "Conhecer Premium" : "Conhecer Pro"}
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
