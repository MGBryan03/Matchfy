import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PlanCode } from "@/lib/plans";
import { aggregateAiUsage, aggregateRevenueCents } from "@/lib/admin-metrics";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type AdminContext = { supabase: SupabaseClient<Database>; userId: string };

async function assertAdmin(context: AdminContext): Promise<void> {
  const { data: isAdmin, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !isAdmin) throw new Error("Acesso restrito ao administrador.");
}

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const adminCheck = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: Boolean(isAdmin) };
  });

export interface AdminUserRow {
  userId: string;
  email: string;
  name: string;
  createdAt: string;
  lastSignInAt: string | null;
  plan: PlanCode;
  billingCycle: string;
  status: string;
  currentPeriodEnd: string | null;
  resumes: number;
  applications: number;
  interviews: number;
}

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as AdminContext);
    const admin = await adminClient();

    const { data: authData, error: authError } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (authError) throw new Error("Não foi possível listar os usuários.");

    const ids = authData.users.map((u) => u.id);
    const [subs, profiles, resumes, applications, interviews] = ids.length
      ? await Promise.all([
          admin
            .from("subscriptions")
            .select("user_id, plan, billing_cycle, status, current_period_end")
            .in("user_id", ids),
          admin.from("profiles").select("user_id, data").in("user_id", ids),
          admin.from("resumes").select("user_id").in("user_id", ids),
          admin.from("applications").select("user_id").in("user_id", ids),
          admin.from("interview_simulations").select("user_id").in("user_id", ids),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

    const countBy = (rows: { user_id: string }[] | null) => {
      const map = new Map<string, number>();
      for (const row of rows ?? []) map.set(row.user_id, (map.get(row.user_id) ?? 0) + 1);
      return map;
    };
    const subBy = new Map((subs.data ?? []).map((s) => [s.user_id, s]));
    const profileBy = new Map(
      (profiles.data ?? []).map((p) => [p.user_id, p.data as Record<string, unknown>]),
    );
    const resumeCount = countBy(resumes.data);
    const applicationCount = countBy(applications.data);
    const interviewCount = countBy(interviews.data);

    const users: AdminUserRow[] = authData.users.map((u) => {
      const sub = subBy.get(u.id);
      const profile = profileBy.get(u.id) ?? {};
      const first = typeof profile["firstName"] === "string" ? profile["firstName"] : "";
      const last = typeof profile["lastName"] === "string" ? profile["lastName"] : "";
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      const metaName = [meta["first_name"], meta["last_name"]].filter(Boolean).join(" ");
      return {
        userId: u.id,
        email: u.email ?? "",
        name: `${first} ${last}`.trim() || metaName || "—",
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        plan: (sub?.plan as PlanCode) ?? "free",
        billingCycle: sub?.billing_cycle ?? "monthly",
        status: sub?.status ?? "active",
        currentPeriodEnd: sub?.current_period_end ?? null,
        resumes: resumeCount.get(u.id) ?? 0,
        applications: applicationCount.get(u.id) ?? 0,
        interviews: interviewCount.get(u.id) ?? 0,
      };
    });

    users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { users };
  });

const setSubscriptionSchema = z.object({
  userId: z.string().uuid(),
  plan: z.enum(["free", "premium", "pro"]),
  billingCycle: z.enum(["monthly", "yearly"]),
  status: z.enum(["active", "canceled", "past_due", "suspended"]),
});

export const adminSetSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => setSubscriptionSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as AdminContext);
    const admin = await adminClient();

    const days = data.billingCycle === "yearly" ? 365 : 30;
    const now = new Date();
    const periodEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

    const { data: existing } = await admin
      .from("subscriptions")
      .select("current_period_end")
      .eq("user_id", data.userId)
      .maybeSingle();

    const { error } = await admin.from("subscriptions").upsert({
      user_id: data.userId,
      plan: data.plan,
      billing_cycle: data.billingCycle,
      status: data.status,
      current_period_start: now.toISOString(),
      current_period_end:
        data.status === "active" ? periodEnd : (existing?.current_period_end ?? now.toISOString()),
      updated_at: now.toISOString(),
    });
    if (error) throw new Error("Não foi possível atualizar a assinatura.");
    await admin.from("admin_audit_logs").insert({
      admin_user_id: context.userId,
      target_user_id: data.userId,
      action: "set_subscription",
      details: { plan: data.plan, billingCycle: data.billingCycle, status: data.status },
    });
    return { ok: true as const };
  });

export const adminResetUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as AdminContext);
    const admin = await adminClient();
    const now = new Date();
    const periodStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
    const { error } = await admin
      .from("usage_limits")
      .delete()
      .eq("user_id", data.userId)
      .eq("period_start", periodStart);
    if (error) throw new Error("Não foi possível zerar o uso do mês.");
    await admin.from("admin_audit_logs").insert({
      admin_user_id: context.userId,
      target_user_id: data.userId,
      action: "reset_usage",
      details: { periodStart },
    });
    return { ok: true as const };
  });

export const adminListFeedback = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as AdminContext);
    const admin = await adminClient();
    const { data, error } = await admin
      .from("feedback")
      .select("id, type, subject, message, user_email, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Não foi possível carregar as mensagens de suporte.");
    return { feedback: data ?? [] };
  });

export const adminGetOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as AdminContext);
    const admin = await adminClient();
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [paymentsRes, aiRes, secRes, auditRes, syncRes, paymentEventsRes, subsRes, reportsRes] =
      await Promise.all([
        admin.from("payments").select("amount_cents, status, paid_at").gte("created_at", since30d),
        admin
          .from("ai_usage_logs")
          .select(
            "endpoint, model, input_tokens, output_tokens, estimated_cost_usd, status, created_at",
          )
          .gte("created_at", since30d)
          .order("created_at", { ascending: false })
          .limit(2000),
        admin
          .from("security_events")
          .select("id, event_type, severity, endpoint, details, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        admin
          .from("admin_audit_logs")
          .select("id, admin_user_id, target_user_id, action, details, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        admin
          .from("job_sync_state")
          .select("paused, last_run_at, last_result, lease_expires_at")
          .eq("id", 1)
          .maybeSingle(),
        admin
          .from("payment_events")
          .select("event_type, status, processed_at")
          .order("processed_at", { ascending: false })
          .limit(50),
        admin.from("subscriptions").select("plan, status"),
        admin
          .from("feedback")
          .select("id, subject, created_at")
          .eq("type", "job_report")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    // Somente dados reais registrados; sem linhas, métricas ficam vazias
    // (hasData=false) e a UI mostra estado vazio em vez de número inventado.
    const ai = aggregateAiUsage(aiRes.data ?? []);
    const confirmedRevenueCents = aggregateRevenueCents(paymentsRes.data ?? []);
    const subscriptionCounts: Record<string, number> = {};
    for (const sub of subsRes.data ?? []) {
      const key = `${sub.plan}:${sub.status}`;
      subscriptionCounts[key] = (subscriptionCounts[key] ?? 0) + 1;
    }

    return {
      stripeConfigured: Boolean(
        process.env["STRIPE_SECRET_KEY"] && process.env["STRIPE_WEBHOOK_SECRET"],
      ),
      confirmedRevenueCents,
      paymentsCount30d: (paymentsRes.data ?? []).filter((p) => p.status === "paid").length,
      aiHasData: ai.hasData,
      aiCalls30d: ai.calls,
      aiErrors30d: ai.errors,
      aiErrorRatePercent: ai.errorRatePercent,
      aiInputTokens30d: ai.inputTokens,
      aiOutputTokens30d: ai.outputTokens,
      aiCostUsd30d: ai.costUsd,
      aiByEndpoint: ai.byEndpoint,
      aiByDay: ai.byDay,
      paymentEvents: paymentEventsRes.data ?? [],
      subscriptionCounts,
      jobReports: reportsRes.data ?? [],
      securityEvents: secRes.data ?? [],
      auditLogs: auditRes.data ?? [],
      jobSync: syncRes.data ?? null,
    };
  });

export const adminToggleJobSync = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ paused: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as AdminContext);
    const admin = await adminClient();
    const { error } = await admin
      .from("job_sync_state")
      .update({ paused: data.paused })
      .eq("id", 1);
    if (error) throw new Error("Não foi possível atualizar o estado da sincronização.");
    await admin.from("admin_audit_logs").insert({
      admin_user_id: context.userId,
      target_user_id: null,
      action: data.paused ? "pause_job_sync" : "resume_job_sync",
      details: { paused: data.paused },
    });
    return { ok: true as const };
  });
