import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PasswordRule {
  id: string;
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "length", label: "Pelo menos 8 caracteres", test: (p) => p.length >= 8 },
  { id: "lower", label: "Uma letra minúscula (a-z)", test: (p) => /[a-z]/.test(p) },
  { id: "upper", label: "Uma letra maiúscula (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { id: "number", label: "Um número (0-9)", test: (p) => /[0-9]/.test(p) },
  {
    id: "symbol",
    label: "Um símbolo (!@#$%...)",
    test: (p) => /[^A-Za-z0-9\s]/.test(p),
  },
];

const LEVELS = [
  { min: 0, label: "Muito fraca", bar: "bg-destructive", text: "text-destructive" },
  { min: 2, label: "Fraca", bar: "bg-destructive", text: "text-destructive" },
  { min: 3, label: "Razoável", bar: "bg-yellow-500", text: "text-yellow-600" },
  { min: 4, label: "Boa", bar: "bg-yellow-500", text: "text-yellow-600" },
  { min: 5, label: "Forte", bar: "bg-green-500", text: "text-green-600" },
] as const;

export function passwordScore(password: string): number {
  return PASSWORD_RULES.filter((rule) => rule.test(password)).length;
}

export function PasswordStrength({ password }: { password: string }) {
  const met = passwordScore(password);
  const percent = (met / PASSWORD_RULES.length) * 100;
  const level =
    [...LEVELS].reverse().find((l) => met >= l.min && !(met === 0 && l.min > 0)) ?? LEVELS[0];
  const active = met === 0 ? null : level;

  return (
    <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Força da senha</span>
        <span className={cn("font-medium", active ? active.text : "text-muted-foreground")}>
          {active ? active.label : "Digite sua senha"}
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Força da senha"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            active ? active.bar : "bg-transparent",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      <ul className="space-y-1 pt-1">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <li key={rule.id} className="flex items-center gap-2 text-xs">
              {ok ? (
                <Check className="h-3.5 w-3.5 text-green-600" aria-hidden />
              ) : (
                <X className="h-3.5 w-3.5 text-muted-foreground/60" aria-hidden />
              )}
              <span className={ok ? "text-foreground" : "text-muted-foreground"}>
                {rule.label}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="pt-1 text-xs text-muted-foreground">
        Use uma senha forte: misture letras maiúsculas, minúsculas, números e símbolos. Senhas
        comuns ou já vazadas são bloqueadas automaticamente.
      </p>
    </div>
  );
}
