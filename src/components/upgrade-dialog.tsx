import { Link } from "@tanstack/react-router";
import { Crown, Lock, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FEATURE_LABEL,
  FEATURE_MIN_PLAN,
  PLANS,
  formatBRL,
  type Feature,
  type PlanCode,
} from "@/lib/plans";

const PREVIEWS: Partial<Record<Feature, string[]>> = {
  ATS_ADVANCED: [
    "Compatibilidade ATS: 87% — faltam 3 palavras-chave críticas",
    "Seu resumo profissional está 40% mais curto que o ideal",
    "Sugestão: reescrever 2 experiências no formato ação + resultado",
  ],
  INTERVIEW_SIMULATOR: [
    "Simulação: entrevista técnica — 12 perguntas personalizadas",
    "Feedback por resposta: clareza, estrutura STAR e evidências",
  ],
  COPILOT: [
    "Copilot: “Como destacar minha transição de área nesta vaga?”",
    "Resposta com 3 argumentos prontos para usar na entrevista",
  ],
  CAREER_SCORE_FULL: [
    "Career Score 72/100 — evolução mês a mês",
    "O que mais pesa contra você hoje e como corrigir",
  ],
  COMPANY_INTELLIGENCE: [
    "Cultura, processo seletivo e perfil de contratação da empresa",
    "Pessoas que já ocuparam o cargo e trajetórias comuns",
  ],
  SALARY_INTELLIGENCE: [
    "Faixa salarial estimada para o cargo na sua região",
    "Argumentos de negociação baseados no seu perfil",
  ],
  SMART_APPLICATION: [
    "Candidatura otimizada com currículo e carta gerados para a vaga",
    "Melhor momento para aplicar e follow-up sugerido",
  ],
};

export function UpgradeDialog({
  feature,
  currentPlan,
  onOpenChange,
}: {
  feature: Feature | null;
  currentPlan: PlanCode;
  onOpenChange: (open: boolean) => void;
}) {
  const required: PlanCode = feature ? FEATURE_MIN_PLAN[feature] : "premium";
  const plan = PLANS[required];
  const preview = feature ? (PREVIEWS[feature] ?? []) : [];

  return (
    <Dialog open={feature !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Crown className="h-5 w-5" aria-hidden />
          </span>
          <DialogTitle className="text-xl">Desbloqueie sua vantagem competitiva</DialogTitle>
          <DialogDescription>
            {feature ? `${FEATURE_LABEL[feature]} faz parte do plano ${plan.name}. ` : ""}
            Descubra exatamente o que está impedindo seu currículo de alcançar uma
            compatibilidade maior.
          </DialogDescription>
        </DialogHeader>

        {preview.length > 0 && (
          <div className="relative overflow-hidden rounded-lg border bg-muted/40 p-4">
            <ul className="space-y-2 blur-[3px] select-none" aria-hidden>
              {preview.map((line) => (
                <li key={line} className="flex gap-2 text-sm text-foreground">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {line}
                </li>
              ))}
            </ul>
            <div className="absolute inset-0 flex items-center justify-center bg-background/30">
              <Badge variant="secondary" className="gap-1">
                <Lock className="h-3 w-3" aria-hidden />
                Prévia bloqueada
              </Badge>
            </div>
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          {plan.name} por {formatBRL(plan.priceMonthlyCents)}/mês — cancele quando quiser.
        </p>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Agora não
          </Button>
          <Button asChild>
            <Link to="/planos" onClick={() => onOpenChange(false)}>
              {currentPlan === "free" ? "Desbloquear Premium" : `Conhecer ${plan.name}`}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
