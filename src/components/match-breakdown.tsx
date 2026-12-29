import { AlertTriangle, Check, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { MatchResult } from "@/lib/types";

export function MatchBreakdown({ match }: { match: MatchResult }) {
  return (
    <div className="grid gap-6 sm:grid-cols-3">
      <div>
        <h4 className="mb-3 text-sm font-semibold">Você atende</h4>
        <ul className="space-y-2">
          {match.matched.length === 0 && (
            <li className="text-sm text-muted-foreground">Nenhum requisito identificado ainda.</li>
          )}
          {match.matched.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="mb-3 text-sm font-semibold">Você não atende</h4>
        <ul className="space-y-2">
          {match.missing.length === 0 && (
            <li className="text-sm text-muted-foreground">Você atende a todos os requisitos.</li>
          )}
          {match.missing.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="mb-3 text-sm font-semibold">Diferenciais</h4>
        <ul className="space-y-2">
          {match.differentials.length === 0 && (
            <li className="text-sm text-muted-foreground">
              Nenhum diferencial identificado no seu perfil para esta vaga.
            </li>
          )}
          {match.differentials.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <Plus className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="sm:col-span-3">
        <Separator className="mb-4" />
        <h4 className="mb-3 text-sm font-semibold">Palavras-chave importantes</h4>
        <div className="flex flex-wrap gap-2">
          {match.keywords.map((k) => (
            <Badge key={k} variant="outline">
              {k}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}
