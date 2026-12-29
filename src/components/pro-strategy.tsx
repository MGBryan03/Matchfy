import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Crown, Check, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { LoadingState, ErrorState } from "@/components/states";
import { useSubscription } from "@/lib/subscription";
import type { Feature } from "@/lib/plans";
import type { ChecklistItem } from "@/lib/stage5";

export function ProStrategy({
  feature,
  benefits,
  children,
}: {
  feature: Feature;
  benefits: string[];
  children: ReactNode;
}) {
  const { can, loading, error, reload } = useSubscription();
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={() => void reload()} />;
  if (can(feature)) return <>{children}</>;
  return (
    <section className="space-y-6 border-y py-8">
      <div className="flex items-center gap-2 text-primary">
        <Crown className="h-5 w-5" />
        <span className="text-sm font-semibold">MATCHFY PRO</span>
      </div>
      <h2 className="text-2xl font-bold">Você já sabe como melhorar seu currículo.</h2>
      <p className="max-w-2xl text-muted-foreground">
        Com o Pro, transforme toda essa informação em uma estratégia completa de candidatura.
      </p>
      <div className="relative overflow-hidden rounded-lg border p-5">
        <div aria-hidden className="pointer-events-none select-none space-y-4 blur-sm">
          <p className="text-xl font-semibold">Sua estratégia personalizada</p>
          {benefits.map((b) => (
            <div className="flex gap-3" key={b}>
              <Check className="h-5 w-5 text-success" />
              {b}
            </div>
          ))}
          <Progress value={68} />
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-background/40">
          <Crown className="h-10 w-10 text-primary" />
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {benefits.map((b) => (
          <li key={b} className="flex gap-2">
            <Check className="h-4 w-4 shrink-0 text-success" />
            {b}
          </li>
        ))}
      </ul>
      <Button asChild>
        <Link to="/planos">
          Desbloquear Matchfy Pro
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </Button>
    </section>
  );
}
export function StrategyChecklist({
  items,
  onChange,
  disabled = false,
}: {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm">
          {items.filter((i) => i.done).length}/{items.length} concluídos
        </p>
        <Progress
          value={items.length ? (items.filter((i) => i.done).length / items.length) * 100 : 0}
        />
      </div>
      {Array.from(new Set(items.map((i) => i.section))).map((section) => (
        <section key={section} className="space-y-3">
          <h3 className="text-sm font-semibold uppercase">{section}</h3>
          {items
            .filter((i) => i.section === section)
            .map((item) => (
              <label key={item.id} className="flex items-start gap-3 text-sm leading-relaxed">
                <Checkbox
                  disabled={disabled}
                  className="mt-1"
                  checked={item.done}
                  onCheckedChange={(checked) =>
                    onChange(
                      items.map((i) => (i.id === item.id ? { ...i, done: checked === true } : i)),
                    )
                  }
                />
                {item.text}
              </label>
            ))}
        </section>
      ))}
    </div>
  );
}
