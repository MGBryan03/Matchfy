/**
 * Privacidade e proteção de dados (LGPD — Etapa 7):
 * - Consentimentos e preferências de comunicação
 * - Exportação completa dos dados pessoais do titular
 * - Exclusão seletiva de históricos/currículos/entrevistas
 * - Exclusão completa da conta e dos dados
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getPrivacyState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [consentRes, reqRes] = await Promise.all([
      context.supabase
        .from("user_consents")
        .select(
          "terms_accepted_at, privacy_accepted_at, policy_version, marketing_emails, product_updates, ai_processing_consent, updated_at",
        )
        .eq("user_id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("privacy_requests")
        .select("id, request_type, status, notes, created_at, completed_at")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    return {
      consent: consentRes.data ?? {
        terms_accepted_at: null,
        privacy_accepted_at: null,
        policy_version: "2026-12-01",
        marketing_emails: false,
        product_updates: false,
        // Opt-in: sem registro explícito, IA fica desativada (fail-closed).
        ai_processing_consent: false,
        updated_at: null,
      },
      requests: reqRes.data ?? [],
    };
  });

const consentSchema = z.object({
  marketingEmails: z.boolean(),
  productUpdates: z.boolean(),
  aiProcessingConsent: z.boolean(),
  acceptPolicies: z.boolean().optional(),
});

export const updatePrivacyConsents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => consentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const payload: Record<string, unknown> = {
      user_id: context.userId,
      marketing_emails: data.marketingEmails,
      product_updates: data.productUpdates,
      ai_processing_consent: data.aiProcessingConsent,
      updated_at: now,
    };
    if (data.acceptPolicies) {
      payload["terms_accepted_at"] = now;
      payload["privacy_accepted_at"] = now;
    }
    const { error } = await context.supabase
      .from("user_consents")
      .upsert(payload as never, { onConflict: "user_id" });
    if (error) throw new Error("Não foi possível salvar suas preferências de privacidade.");
    return { ok: true as const };
  });

export const exportPersonalData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const uid = context.userId;
    const [
      profile,
      resumes,
      applications,
      ats,
      interviews,
      copilot,
      strategies,
      alerts,
      consents,
      payments,
    ] = await Promise.all([
      context.supabase.from("profiles").select("*").eq("user_id", uid).maybeSingle(),
      context.supabase.from("resumes").select("*").eq("user_id", uid),
      context.supabase.from("applications").select("*").eq("user_id", uid),
      context.supabase.from("ats_analyses").select("*").eq("user_id", uid),
      context.supabase.from("interview_simulations").select("*").eq("user_id", uid),
      context.supabase.from("copilot_conversations").select("*").eq("user_id", uid),
      context.supabase.from("career_strategies").select("*").eq("user_id", uid),
      context.supabase.from("job_alerts").select("*").eq("user_id", uid),
      context.supabase.from("user_consents").select("*").eq("user_id", uid).maybeSingle(),
      context.supabase.from("payments").select("*").eq("user_id", uid),
    ]);

    const now = new Date().toISOString();
    await context.supabase.from("privacy_requests").insert({
      user_id: uid,
      request_type: "export",
      status: "completed",
      notes: "Exportação de dados pessoais pelo titular (LGPD).",
      completed_at: now,
    });

    return {
      exportedAt: now,
      userId: uid,
      profile: profile.data ?? null,
      resumes: resumes.data ?? [],
      applications: applications.data ?? [],
      atsAnalyses: ats.data ?? [],
      interviewSimulations: interviews.data ?? [],
      copilotConversations: copilot.data ?? [],
      careerStrategies: strategies.data ?? [],
      jobAlerts: alerts.data ?? [],
      consents: consents.data ?? null,
      payments: payments.data ?? [],
    };
  });

export const deletePersonalRecords = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const uid = context.userId;
    await Promise.all([
      context.supabase.from("resumes").delete().eq("user_id", uid),
      context.supabase.from("resume_versions").delete().eq("user_id", uid),
      context.supabase.from("applications").delete().eq("user_id", uid),
      context.supabase.from("ats_analyses").delete().eq("user_id", uid),
      context.supabase.from("interview_simulations").delete().eq("user_id", uid),
      context.supabase.from("copilot_conversations").delete().eq("user_id", uid),
      context.supabase.from("career_strategies").delete().eq("user_id", uid),
      context.supabase.from("career_roadmaps").delete().eq("user_id", uid),
      context.supabase.from("career_scores").delete().eq("user_id", uid),
      context.supabase.from("job_alerts").delete().eq("user_id", uid),
      context.supabase.from("job_alert_events").delete().eq("user_id", uid),
      context.supabase.from("saved_jobs").delete().eq("user_id", uid),
    ]);
    await context.supabase.from("privacy_requests").insert({
      user_id: uid,
      request_type: "delete_records",
      status: "completed",
      notes: "Exclusão de currículos, entrevistas e históricos pelo titular.",
      completed_at: new Date().toISOString(),
    });
    return { ok: true as const };
  });

export const deleteAccountCompletely = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ confirm: z.literal("EXCLUIR") }).parse(data))
  .handler(async ({ context }) => {
    const uid = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await Promise.all([
      supabaseAdmin.from("profiles").delete().eq("user_id", uid),
      supabaseAdmin.from("resumes").delete().eq("user_id", uid),
      supabaseAdmin.from("resume_versions").delete().eq("user_id", uid),
      supabaseAdmin.from("applications").delete().eq("user_id", uid),
      supabaseAdmin.from("ats_analyses").delete().eq("user_id", uid),
      supabaseAdmin.from("interview_simulations").delete().eq("user_id", uid),
      supabaseAdmin.from("copilot_conversations").delete().eq("user_id", uid),
      supabaseAdmin.from("career_strategies").delete().eq("user_id", uid),
      supabaseAdmin.from("career_roadmaps").delete().eq("user_id", uid),
      supabaseAdmin.from("career_scores").delete().eq("user_id", uid),
      supabaseAdmin.from("job_alerts").delete().eq("user_id", uid),
      supabaseAdmin.from("job_alert_events").delete().eq("user_id", uid),
      supabaseAdmin.from("job_hunter_preferences").delete().eq("user_id", uid),
      supabaseAdmin.from("saved_jobs").delete().eq("user_id", uid),
      supabaseAdmin.from("user_consents").delete().eq("user_id", uid),
      supabaseAdmin.from("usage_limits").delete().eq("user_id", uid),
      supabaseAdmin.from("usage_history").delete().eq("user_id", uid),
      supabaseAdmin.from("subscriptions").delete().eq("user_id", uid),
    ]);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(uid);
    if (error) throw new Error("Não foi possível concluir a exclusão da conta.");
    return { ok: true as const };
  });
