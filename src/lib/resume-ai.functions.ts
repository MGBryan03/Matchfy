import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  checkOperationalRateLimit,
  getServerEffectivePlan,
  recordAiUsage,
  recordSecurityEvent,
  requireAiConsent,
} from "@/lib/usage.server";

const contentSchema = z.object({
  fullName: z.string(),
  headline: z.string(),
  contact: z.string(),
  summary: z.string(),
  skills: z.array(z.string()),
  experiences: z.array(
    z.object({
      id: z.string(),
      company: z.string(),
      role: z.string(),
      period: z.string(),
      bullets: z.array(z.string()),
    }),
  ),
  education: z.array(z.object({ id: z.string(), line: z.string() })),
  certifications: z.array(z.string()),
  languages: z.array(z.string()),
  additional: z.string(),
});

/** Traduz o currículo para inglês sem adicionar nenhuma informação nova. */
export const translateResumeToEnglish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ content: contentSchema }).parse(data))
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    const plan = await getServerEffectivePlan(userId);
    if (plan === "free") {
      await recordSecurityEvent({
        userId,
        eventType: "plan_denied",
        severity: "low",
        endpoint: "translateResumeToEnglish",
      });
      return {
        ok: false as const,
        error: "A tradução internacional está disponível nos planos Premium e Pro.",
      };
    }
    const consent = await requireAiConsent(userId);
    if (!consent.allowed) return { ok: false as const, error: consent.error };
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { ok: false as const, error: "Tradução indisponível no momento." };
    const rl = await checkOperationalRateLimit(userId, "translate");
    if (!rl.allowed) {
      await recordAiUsage({
        userId,
        endpoint: "translate",
        model: "openai/gpt-6-astra",
        inputChars: 0,
        outputChars: 0,
        status: "rate_limited",
        latencyMs: 0,
      });
      return {
        ok: false as const,
        error: "Muitas traduções em poucos minutos. Aguarde um instante.",
      };
    }
    const { data: quotaData } = await context.supabase.rpc("consume_feature_quota", {
      _feature: "translations",
      _amount: 1,
      _metadata: { endpoint: "translateResumeToEnglish" },
    });
    const quota = quotaData as { allowed?: boolean } | null;
    if (!quota?.allowed) {
      await recordAiUsage({
        userId,
        endpoint: "translate",
        model: "openai/gpt-6-astra",
        inputChars: 0,
        outputChars: 0,
        status: "quota_exceeded",
        latencyMs: 0,
      });
      return { ok: false as const, error: "Limite mensal de traduções atingido." };
    }

    const startedAt = Date.now();
    // Minimização: nome e contato não vão para a IA; são restaurados localmente.
    const serialized = JSON.stringify({
      ...data.content,
      fullName: "__FULL_NAME__",
      contact: "__CONTACT__",
    });
    const str = { type: "string" };
    const strArr = { type: "array", items: str };
    const obj = (props: Record<string, unknown>) => ({
      type: "object",
      properties: props,
      required: Object.keys(props),
      additionalProperties: false,
    });
    const schema = obj({
      fullName: str,
      headline: str,
      contact: str,
      summary: str,
      skills: strArr,
      experiences: {
        type: "array",
        items: obj({ id: str, company: str, role: str, period: str, bullets: strArr }),
      },
      education: { type: "array", items: obj({ id: str, line: str }) },
      certifications: strArr,
      languages: strArr,
      additional: str,
    });
    const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        stream: true,
        store: false,
        reasoning: { effort: "low" },
        instructions:
          "You translate resumes from Portuguese to professional English for international recruiters. Keep the same structure and ids. Translate faithfully. NEVER add, remove or invent experiences, companies, skills, degrees, certifications, numbers or results. Keep proper names, company names, emails, phones and URLs unchanged. 'Atual' in dates becomes 'Present'.",
        input: `Translate this resume JSON:\n${serialized}`,
        text: { format: { type: "json_schema", name: "resume", strict: true, schema } },
      }),
    });
    if (!res.ok || !res.body) {
      await recordAiUsage({
        userId,
        endpoint: "translate",
        model: "openai/gpt-6-astra",
        inputChars: serialized.length,
        outputChars: 0,
        status: "error",
        latencyMs: Date.now() - startedAt,
      });
    }
    if (res.status === 429)
      return { ok: false as const, error: "Muitas solicitações. Tente em instantes." };
    if (res.status === 402) return { ok: false as const, error: "Créditos de IA esgotados." };
    if (!res.ok || !res.body)
      return { ok: false as const, error: "Não foi possível traduzir agora." };
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let raw = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const ev = JSON.parse(payload) as { type?: string; delta?: string };
          if (ev.type === "response.output_text.delta" && ev.delta) raw += ev.delta;
        } catch {
          /* ignora linhas parciais */
        }
      }
    }
    try {
      const parsed = contentSchema.parse(JSON.parse(raw));
      parsed.fullName = data.content.fullName;
      parsed.contact = data.content.contact;
      await recordAiUsage({
        userId,
        endpoint: "translate",
        model: "openai/gpt-6-astra",
        inputChars: serialized.length,
        outputChars: raw.length,
        status: "ok",
        latencyMs: Date.now() - startedAt,
      });
      return { ok: true as const, content: parsed };
    } catch {
      await recordAiUsage({
        userId,
        endpoint: "translate",
        model: "openai/gpt-6-astra",
        inputChars: serialized.length,
        outputChars: raw.length,
        status: "error",
        latencyMs: Date.now() - startedAt,
      });
      return { ok: false as const, error: "A tradução veio em formato inválido. Tente novamente." };
    }
  });
