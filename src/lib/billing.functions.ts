import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getBillingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const stripeConfigured = Boolean(process.env["STRIPE_SECRET_KEY"] && process.env["STRIPE_WEBHOOK_SECRET"]);
    const { data: payments } = await context.supabase
      .from("payments")
      .select("id, plan, billing_cycle, amount_cents, currency, payment_method, status, paid_at, created_at")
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

export const requestCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => checkoutSchema.parse(data))
  .handler(async () => {
    const stripeKey = process.env["STRIPE_SECRET_KEY"];
    if (!stripeKey) {
      return {
        available: false as const,
        message:
          "Checkout Stripe desativado neste ambiente. A liberação de planos pagos ocorre somente após ativação do Stripe e confirmação do pagamento, ou por concessão administrativa auditada.",
      };
    }
    return {
      available: false as const,
      message: "Configure os IDs de preço do Stripe (STRIPE_PRICE_*) para iniciar sessões de checkout.",
    };
  });