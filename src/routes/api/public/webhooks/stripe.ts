/**
 * Webhook oficial do Stripe (/api/public/webhooks/stripe).
 * - Valida assinatura HMAC-SHA256 (stripe-signature) antes de processar
 * - Idempotência por event.id em payment_events, com reprocessamento de
 *   eventos falhos/travados (Stripe reenvia; efeito nunca duplica)
 * - Datas da assinatura vêm do objeto Stripe; cálculo por ciclo de
 *   calendário só como fallback (ver src/lib/billing-webhook.ts)
 * - Erro de persistência marca o evento como failed e responde 500
 *   para o Stripe tentar de novo — nunca finge sucesso.
 */
import { createFileRoute } from "@tanstack/react-router";
import { verifyStripeSignature } from "@/lib/security";
import { recordSecurityEvent } from "@/lib/usage.server";
import {
  extractBillingContext,
  idempotencyDecision,
  mapStripeSubscriptionStatus,
  subscriptionPeriod,
  webhookAction,
  type StripeEventLike,
} from "@/lib/billing-webhook";
import type { Json } from "@/integrations/supabase/types";

export const Route = createFileRoute("/api/public/webhooks/stripe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const webhookSecret = process.env["STRIPE_WEBHOOK_SECRET"];
        if (!webhookSecret) {
          return Response.json({ error: "stripe_webhook_not_configured" }, { status: 503 });
        }
        const rawBody = await request.text();
        const sig = request.headers.get("stripe-signature");
        const valid = await verifyStripeSignature(rawBody, sig, webhookSecret);
        if (!valid) {
          await recordSecurityEvent({
            eventType: "stripe_invalid_signature",
            severity: "high",
            endpoint: "/api/public/webhooks/stripe",
          });
          return Response.json({ error: "invalid_signature" }, { status: 400 });
        }

        let event: StripeEventLike;
        try {
          event = JSON.parse(rawBody) as StripeEventLike;
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        if (!event.id || !event.type) {
          return Response.json({ error: "missing_event_fields" }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const nowIso = new Date().toISOString();

        // Idempotência: reivindica o evento como "processing".
        const { data: existing } = await supabaseAdmin
          .from("payment_events")
          .select("status, processed_at, payload_summary")
          .eq("provider", "stripe")
          .eq("provider_event_id", event.id)
          .maybeSingle();
        const decision = idempotencyDecision(existing);
        if (decision === "duplicate") {
          return Response.json({ received: true, duplicate: true });
        }
        const previousAttempts =
          typeof (existing?.payload_summary as Record<string, unknown> | null)?.["attempts"] ===
          "number"
            ? ((existing?.payload_summary as Record<string, unknown>)["attempts"] as number)
            : 0;
        const summary = {
          type: event.type,
          attempts: previousAttempts + 1,
        } as unknown as NonNullable<Json>;
        const claim = existing
          ? await supabaseAdmin
              .from("payment_events")
              .update({ status: "processing", processed_at: nowIso, payload_summary: summary })
              .eq("provider", "stripe")
              .eq("provider_event_id", event.id)
          : await supabaseAdmin.from("payment_events").insert({
              provider: "stripe",
              provider_event_id: event.id,
              event_type: event.type,
              status: "processing",
              processed_at: nowIso,
              payload_summary: summary,
            });
        if (claim.error) {
          if (claim.error.code === "23505")
            return Response.json({ received: true, duplicate: true });
          return Response.json({ error: "event_log_failed" }, { status: 500 });
        }

        const fail = async (code: string) => {
          await supabaseAdmin
            .from("payment_events")
            .update({ status: "failed", processed_at: new Date().toISOString() })
            .eq("provider", "stripe")
            .eq("provider_event_id", event.id as string);
          return Response.json({ error: code }, { status: 500 });
        };

        try {
          const obj = (event.data?.object ?? {}) as Record<string, unknown>;
          const ctx = extractBillingContext(event);
          const action = webhookAction(event.type);

          // Sem user_id no metadata, tenta resolver pela assinatura já conhecida.
          let userId = ctx.userId;
          if (!userId && ctx.providerSubscriptionId) {
            const { data: known } = await supabaseAdmin
              .from("subscriptions")
              .select("user_id")
              .eq("provider_subscription_id", ctx.providerSubscriptionId)
              .maybeSingle();
            userId = known?.user_id ?? null;
          }

          if (action !== "ignore" && userId) {
            const period = subscriptionPeriod(event, ctx.billingCycle);
            if (action === "activate_subscription" && ctx.plan) {
              const { error } = await supabaseAdmin.from("subscriptions").upsert({
                user_id: userId,
                plan: ctx.plan,
                billing_cycle: ctx.billingCycle,
                status: "active",
                provider: "stripe",
                provider_subscription_id: ctx.providerSubscriptionId,
                current_period_start: period.startIso,
                current_period_end: period.endIso,
                updated_at: nowIso,
              });
              if (error) return fail("subscription_upsert_failed");

              const paymentIntent =
                typeof obj["payment_intent"] === "string" ? obj["payment_intent"] : null;
              const invoiceId =
                event.type.startsWith("invoice.") && typeof obj["id"] === "string"
                  ? obj["id"]
                  : null;
              const amount =
                typeof obj["amount_total"] === "number"
                  ? obj["amount_total"]
                  : typeof obj["amount_paid"] === "number"
                    ? obj["amount_paid"]
                    : null;
              if ((paymentIntent || invoiceId) && amount != null) {
                const { error: payError } = await supabaseAdmin.from("payments").upsert(
                  {
                    user_id: userId,
                    provider: "stripe",
                    provider_payment_id: paymentIntent ?? invoiceId,
                    provider_invoice_id: invoiceId,
                    plan: ctx.plan,
                    billing_cycle: ctx.billingCycle,
                    amount_cents: amount,
                    currency: typeof obj["currency"] === "string" ? obj["currency"] : "brl",
                    status: "paid",
                    paid_at: nowIso,
                  },
                  { onConflict: "provider_payment_id" },
                );
                if (payError) return fail("payment_upsert_failed");
              }
            } else if (action === "mark_past_due") {
              const { error } = await supabaseAdmin
                .from("subscriptions")
                .update({ status: "past_due", updated_at: nowIso })
                .eq("user_id", userId);
              if (error) return fail("subscription_update_failed");
            } else if (action === "cancel_subscription") {
              const { error } = await supabaseAdmin
                .from("subscriptions")
                .update({
                  status: "canceled",
                  plan: "free",
                  current_period_end: period.endIso,
                  updated_at: nowIso,
                })
                .eq("user_id", userId);
              if (error) return fail("subscription_update_failed");
            } else if (action === "sync_subscription") {
              const status = mapStripeSubscriptionStatus(obj["status"]);
              const { error } = await supabaseAdmin
                .from("subscriptions")
                .update({
                  status,
                  ...(ctx.plan ? { plan: status === "canceled" ? "free" : ctx.plan } : {}),
                  billing_cycle: ctx.billingCycle,
                  provider: "stripe",
                  provider_subscription_id: ctx.providerSubscriptionId,
                  current_period_start: period.startIso,
                  current_period_end: period.endIso,
                  updated_at: nowIso,
                })
                .eq("user_id", userId);
              if (error) return fail("subscription_update_failed");
            }
          }

          await supabaseAdmin
            .from("payment_events")
            .update({ status: "processed", processed_at: new Date().toISOString() })
            .eq("provider", "stripe")
            .eq("provider_event_id", event.id);
          return Response.json({ received: true, reprocessed: decision === "reprocess" });
        } catch {
          return fail("webhook_processing_failed");
        }
      },
    },
  },
});
