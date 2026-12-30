/**
 * Serviço centralizado server-side de autorização, controle operacional de uso
 * e monitoramento de custos de IA (Etapa 7).
 */
import type { Json } from "@/integrations/supabase/types";
import { resolveEffectivePlan } from "@/lib/security";
import type { PlanCode } from "@/lib/plans";
import { AI_CONSENT_REQUIRED_MESSAGE, isAiConsentGranted } from "@/lib/ai-privacy";

export { AI_CONSENT_REQUIRED_MESSAGE };

const OPERATIONAL_WINDOW_MINUTES = 5;
const MAX_REQUESTS_PER_WINDOW: Record<string, number> = {
  copilot: 25,
  translate: 10,
  interview: 20,
  stage5: 15,
  import: 15,
};

export async function getServerEffectivePlan(userId: string): Promise<PlanCode> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("subscriptions")
    .select("plan, status, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return "free";
  return resolveEffectivePlan({
    plan: data.plan,
    status: data.status,
    currentPeriodEnd: data.current_period_end,
  });
}

/** Verifica limite operacional por janela (5 min) baseado em ai_usage_logs. */
export async function checkOperationalRateLimit(
  userId: string,
  endpoint: string,
): Promise<{ allowed: boolean; count: number; limit: number }> {
  const limit = MAX_REQUESTS_PER_WINDOW[endpoint] ?? 20;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - OPERATIONAL_WINDOW_MINUTES * 60 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from("ai_usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("endpoint", endpoint)
    .gte("created_at", since);
  const used = count ?? 0;
  return { allowed: used < limit, count: used, limit };
}

/** Registra consumo estimado de tokens e custo de IA. */
export async function recordAiUsage(params: {
  userId: string;
  endpoint: string;
  model: string;
  inputChars: number;
  outputChars: number;
  status: "ok" | "error" | "rate_limited" | "quota_exceeded";
  latencyMs: number;
}): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const inputTokens = Math.max(1, Math.ceil(params.inputChars / 4));
  const outputTokens = Math.max(0, Math.ceil(params.outputChars / 4));
  // Estimativa conservadora (USD): $0.002 / 1k input, $0.008 / 1k output
  const estimatedCostUsd = Number((inputTokens * 0.000002 + outputTokens * 0.000008).toFixed(6));
  await supabaseAdmin.from("ai_usage_logs").insert({
    user_id: params.userId,
    endpoint: params.endpoint,
    model: params.model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    estimated_cost_usd: estimatedCostUsd,
    status: params.status,
    latency_ms: Math.max(0, Math.round(params.latencyMs)),
  });
}

/** Registra evento de segurança para auditoria no painel admin. */
export async function recordSecurityEvent(params: {
  userId?: string | null;
  eventType: string;
  severity?: "low" | "medium" | "high" | "critical";
  endpoint: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("security_events").insert({
    user_id: params.userId ?? null,
    event_type: params.eventType,
    severity: params.severity ?? "medium",
    endpoint: params.endpoint,
    details: (params.details ?? {}) as unknown as NonNullable<Json>,
  });
}
/**
 * Gate de consentimento de IA no servidor (opt-in, fail-closed).
 * Sem registro, com erro de leitura ou consentimento falso, nega.
 * Deve ser chamado ANTES de consumir quota ou enviar qualquer dado para IA.
 */
export async function requireAiConsent(
  userId: string,
): Promise<{ allowed: true } | { allowed: false; error: string }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("user_consents")
      .select("ai_processing_consent")
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !isAiConsentGranted(data)) {
      return { allowed: false, error: AI_CONSENT_REQUIRED_MESSAGE };
    }
    return { allowed: true };
  } catch {
    return { allowed: false, error: AI_CONSENT_REQUIRED_MESSAGE };
  }
}
