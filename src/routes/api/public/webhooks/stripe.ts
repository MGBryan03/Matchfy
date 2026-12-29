/**
 * Webhook oficial do Stripe (/api/public/webhooks/stripe).
 * - Valida assinatura HMAC-SHA256 (stripe-signature) antes de processar
 * - Garante idempotência por event.id na tabela payment_events
 * - Reconcilia pagamentos (payments) e assinaturas (subscriptions)
 */
import { createFileRoute } from "@tanstack/react-router";
import { verifyStripeSignature } from "@/lib/security";
import { recordSecurityEvent } from "@/lib/usage.server";
import type { Json } from "@/integrations/supabase/types";

interface StripeEventPayload {
  id?: string;
  type?: string;
  data?: { object?: Record<string, unknown> };
}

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

        let event: StripeEventPayload;
        try {
          event = JSON.parse(rawBody) as StripeEventPayload;
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        if (!event.id || !event.type) {
          return Response.json({ error: "missing_event_fields" }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Idempotência: insere o event.id; conflito indica evento já processado
        const { error: insertEventErr } = await supabaseAdmin.from("payment_events").insert({
          provider: "stripe",
          provider_event_id: event.id,
          event_type: event.type,
          status: "processed",
          payload_summary: { type: event.type } as unknown as NonNullable<Json>,
        });
        if (insertEventErr) {
          if (insertEventErr.code === "23505") {
            return Response.json({ received: true, duplicate: true });
          }
          return Response.json({ error: "event_log_failed" }, { status: 500 });
        }

        const obj = event.data?.object ?? {};
        const meta = (obj["metadata"] as Record<string, unknown> | undefined) ?? {};
        const userId = typeof meta["user_id"] === "string" ? meta["user_id"] : null;
        const plan = meta["plan"] === "pro" || meta["plan"] === "premium" ? meta["plan"] : null;
        const billingCycle = meta["billing_cycle"] === "yearly" ? "yearly" : "monthly";
        const nowIso = new Date().toISOString();

        if (event.type === "checkout.session.completed" && userId && plan) {
          const days = billingCycle === "yearly" ? 365 : 30;
          const endIso = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
          await supabaseAdmin.from("subscriptions").upsert({
            user_id: userId,
            plan,
            billing_cycle: billingCycle,
            status: "active",
            provider: "stripe",
            provider_subscription_id: typeof obj["subscription"] === "string" ? obj["subscription"] : null,
            current_period_start: nowIso,
            current_period_end: endIso,
            updated_at: nowIso,
          });
          if (typeof obj["payment_intent"] === "string") {
            await supabaseAdmin.from("payments").upsert(
              {
                user_id: userId,
                provider: "stripe",
                provider_payment_id: obj["payment_intent"],
                plan,
                billing_cycle: billingCycle,
                amount_cents: typeof obj["amount_total"] === "number" ? obj["amount_total"] : 0,
                currency: typeof obj["currency"] === "string" ? obj["currency"] : "brl",
                status: "paid",
                paid_at: nowIso,
              },
              { onConflict: "provider_payment_id" },
            );
          }
        } else if (event.type === "invoice.payment_failed" && userId) {
          await supabaseAdmin
            .from("subscriptions")
            .update({ status: "past_due", updated_at: nowIso })
            .eq("user_id", userId);
        } else if (event.type === "customer.subscription.deleted" && userId) {
          await supabaseAdmin
            .from("subscriptions")
            .update({ status: "canceled", plan: "free", updated_at: nowIso })
            .eq("user_id", userId);
        }

        return Response.json({ received: true });
      },
    },
  },
});