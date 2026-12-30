/**
 * Lógica pura do webhook Stripe: extração, datas da assinatura e
 * idempotência/reprocessamento. Sem credenciais ou IDs de preço, o
 * checkout permanece desativado — nenhum preço é inventado aqui.
 */
export interface StripeEventLike {
  id?: string;
  type?: string;
  created?: number;
  data?: { object?: Record<string, unknown> };
}

export type BillingPlan = "premium" | "pro";
export type BillingCycle = "monthly" | "yearly";

export interface BillingContext {
  userId: string | null;
  plan: BillingPlan | null;
  billingCycle: BillingCycle;
  providerSubscriptionId: string | null;
  providerCustomerId: string | null;
}

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}
function asString(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

export function extractBillingContext(event: StripeEventLike): BillingContext {
  const obj = asRecord(event.data?.object);
  const lines = asRecord(
    asRecord(obj["lines"])["data"] && (obj["lines"] as Record<string, unknown>)["data"],
  );
  const firstLine = Array.isArray((obj["lines"] as Record<string, unknown> | undefined)?.["data"])
    ? asRecord(((obj["lines"] as Record<string, unknown>)["data"] as unknown[])[0])
    : lines;
  const metaCandidates = [
    asRecord(obj["metadata"]),
    asRecord(asRecord(obj["subscription_details"])["metadata"]),
    asRecord(firstLine["metadata"]),
  ];
  const meta = metaCandidates.find((m) => asString(m["user_id"])) ?? metaCandidates[0] ?? {};
  const planRaw = asString(meta["plan"]);
  return {
    userId: asString(meta["user_id"]),
    plan: planRaw === "pro" || planRaw === "premium" ? planRaw : null,
    billingCycle: asString(meta["billing_cycle"]) === "yearly" ? "yearly" : "monthly",
    providerSubscriptionId:
      asString(obj["subscription"]) ??
      (String(event.type ?? "").startsWith("customer.subscription") ? asString(obj["id"]) : null),
    providerCustomerId: asString(obj["customer"]),
  };
}

function unixToIso(v: unknown): string | null {
  return typeof v === "number" && v > 0 ? new Date(v * 1000).toISOString() : null;
}

/** Soma meses de calendário (não 30/365 dias fixos), preservando o dia quando possível. */
export function addBillingCycle(startIso: string, cycle: BillingCycle): string {
  const d = new Date(startIso);
  const months = cycle === "yearly" ? 12 : 1;
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d.toISOString();
}

export interface SubscriptionPeriod {
  startIso: string;
  endIso: string;
  source: "stripe" | "computed";
}

/**
 * Datas reais da assinatura: prioriza current_period_start/end do objeto
 * Stripe (assinatura ou linha da fatura); só calcula a partir de
 * event.created quando o Stripe não enviou o período.
 */
export function subscriptionPeriod(
  event: StripeEventLike,
  cycle: BillingCycle,
): SubscriptionPeriod {
  const obj = asRecord(event.data?.object);
  const firstLine = Array.isArray((obj["lines"] as Record<string, unknown> | undefined)?.["data"])
    ? asRecord(((obj["lines"] as Record<string, unknown>)["data"] as unknown[])[0])
    : {};
  const linePeriod = asRecord(firstLine["period"]);
  const start =
    unixToIso(obj["current_period_start"]) ??
    unixToIso(linePeriod["start"]) ??
    unixToIso(obj["period_start"]);
  const end =
    unixToIso(obj["current_period_end"]) ??
    unixToIso(linePeriod["end"]) ??
    unixToIso(obj["period_end"]);
  if (start && end && end > start) return { startIso: start, endIso: end, source: "stripe" };
  const fallbackStart = start ?? unixToIso(event.created) ?? new Date().toISOString();
  return {
    startIso: fallbackStart,
    endIso: end && end > fallbackStart ? end : addBillingCycle(fallbackStart, cycle),
    source: "computed",
  };
}

export type WebhookAction =
  | "activate_subscription"
  | "mark_past_due"
  | "cancel_subscription"
  | "sync_subscription"
  | "ignore";

export function webhookAction(eventType: string | undefined): WebhookAction {
  switch (eventType) {
    case "checkout.session.completed":
    case "invoice.paid":
    case "invoice.payment_succeeded":
      return "activate_subscription";
    case "invoice.payment_failed":
      return "mark_past_due";
    case "customer.subscription.deleted":
      return "cancel_subscription";
    case "customer.subscription.updated":
      return "sync_subscription";
    default:
      return "ignore";
  }
}

/** Status Stripe → status interno. Desconhecido não concede plano pago. */
export function mapStripeSubscriptionStatus(
  status: unknown,
): "active" | "past_due" | "canceled" | "suspended" {
  switch (status) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    default:
      return "suspended";
  }
}

export type IdempotencyDecision = "process" | "duplicate" | "reprocess";

/**
 * payment_events: processado = duplicado (200, sem repetir efeito);
 * falho ou "processing" travado há >10min = reprocessar (Stripe reenvia);
 * processing recente = duplicado em andamento (200 para não duplicar).
 */
export function idempotencyDecision(
  existing: { status: string; processed_at?: string | null } | null,
  now: Date = new Date(),
  staleMs = 10 * 60 * 1000,
): IdempotencyDecision {
  if (!existing) return "process";
  if (existing.status === "processed") return "duplicate";
  if (existing.status === "failed") return "reprocess";
  if (existing.status === "processing") {
    const at = existing.processed_at ? new Date(existing.processed_at).getTime() : 0;
    return now.getTime() - at > staleMs ? "reprocess" : "duplicate";
  }
  return "reprocess";
}

/** Backoff exponencial com teto, para reprocessamento manual/agendado. */
export function retryDelayMs(attempt: number): number {
  const n = Math.max(0, Math.floor(attempt));
  return Math.min(60 * 60 * 1000, 30_000 * 2 ** n);
}

export const STRIPE_PRICE_ENV: Record<BillingPlan, Record<BillingCycle, string>> = {
  premium: { monthly: "STRIPE_PRICE_PREMIUM_MONTHLY", yearly: "STRIPE_PRICE_PREMIUM_YEARLY" },
  pro: { monthly: "STRIPE_PRICE_PRO_MONTHLY", yearly: "STRIPE_PRICE_PRO_YEARLY" },
};

/** Lista NOMES de variáveis faltantes (nunca valores). Vazia = checkout pode abrir. */
export function missingCheckoutConfig(
  env: Record<string, string | undefined>,
  plan: BillingPlan,
  cycle: BillingCycle,
): string[] {
  const required = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", STRIPE_PRICE_ENV[plan][cycle]];
  return required.filter((name) => !env[name]);
}
