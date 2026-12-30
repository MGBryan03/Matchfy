import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { STRIPE_PRICE_ENV, missingCheckoutConfig } from "@/lib/billing-webhook";

export const getBillingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const stripeConfigured = Boolean(
      process.env["STRIPE_SECRET_KEY"] && process.env["STRIPE_WEBHOOK_SECRET"],
    );
    const { data: payments } = await context.supabase
      .from("payments")
      .select(
        "id, plan, billing_cycle, amount_cents, currency, payment_method, status, paid_at, created_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return {
      stripeConfigured,
      payments: payments ?? [],
    };
  });

const checkoutSchema = z.object({
  plan: z.enum(["premium", "pro"]),
  billingCycle: z.enum(["monthly", "yearly"]),
});

/**
 * Checkout Stripe: DESATIVADO enquanto faltar qualquer peça (chave,
 * segredo do webhook ou ID de preço do plano/ciclo). Nenhum preço é
 * inventado no código — o valor vive no produto/preço do Stripe.
 * Com a configuração completa, cria a sessão real via API do Stripe
 * com metadata user_id/plan/billing_cycle para o webhook reconciliar.
 */
export const requestCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => checkoutSchema.parse(data))
  .handler(async ({ data, context }) => {
    const missing = missingCheckoutConfig(process.env, data.plan, data.billingCycle);
    if (missing.length > 0) {
      return {
        available: false as const,
        message:
          "Checkout Stripe desativado neste ambiente. A liberação de planos pagos ocorre somente após ativação do Stripe e confirmação do pagamento, ou por concessão administrativa auditada.",
        missingConfig: missing,
      };
    }

    const secretKey = process.env["STRIPE_SECRET_KEY"] as string;
    const priceId = process.env[STRIPE_PRICE_ENV[data.plan][data.billingCycle]] as string;
    const origin = new URL(getRequest().url).origin;
    const form = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      success_url: `${origin}/planos?checkout=success`,
      cancel_url: `${origin}/planos?checkout=canceled`,
      client_reference_id: context.userId,
      "metadata[user_id]": context.userId,
      "metadata[plan]": data.plan,
      "metadata[billing_cycle]": data.billingCycle,
      "subscription_data[metadata][user_id]": context.userId,
      "subscription_data[metadata][plan]": data.plan,
      "subscription_data[metadata][billing_cycle]": data.billingCycle,
    });

    // Idempotência de clique duplo: mesma sessão dentro da janela de 10 min.
    const bucket = Math.floor(Date.now() / (10 * 60 * 1000));
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${secretKey}`,
        "content-type": "application/x-www-form-urlencoded",
        "idempotency-key": `matchfy-checkout-${context.userId}-${data.plan}-${data.billingCycle}-${bucket}`,
      },
      body: form.toString(),
    });
    if (!response.ok) {
      return {
        available: false as const,
        message:
          "Não foi possível iniciar o checkout agora. Nenhuma cobrança foi feita; tente novamente.",
        missingConfig: [] as string[],
      };
    }
    const session = (await response.json()) as { url?: string };
    if (!session.url) {
      return {
        available: false as const,
        message: "O Stripe não retornou a página de pagamento. Nenhuma cobrança foi feita.",
        missingConfig: [] as string[],
      };
    }
    return { available: true as const, url: session.url, missingConfig: [] as string[] };
  });
