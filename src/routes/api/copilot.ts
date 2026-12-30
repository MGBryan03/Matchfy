import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { sanitizeUntrustedText } from "@/lib/security";
import {
  checkOperationalRateLimit,
  getServerEffectivePlan,
  recordAiUsage,
  recordSecurityEvent,
  requireAiConsent,
} from "@/lib/usage.server";

const bodySchema = z.object({
  context: z.string().max(12000),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) }))
    .min(1)
    .max(60),
});

const SYSTEM = `Você é o Matchfy Copilot, uma IA pessoal de carreira em português do Brasil.
Use o CONTEXTO DO USUÁRIO abaixo (perfil, currículo, objetivo, análises ATS, Career Score, roadmap e candidaturas) para dar respostas específicas e acionáveis.
Regras:
- Nunca invente experiências, empresas, números ou formações que não estejam no contexto. Se faltar informação, diga o que falta e sugira onde preencher no Matchfy (Meu Perfil, ATS Score, Currículo Inteligente, Career Score, Career Roadmap, Candidaturas).
- Ao explicar o Career Score, cite as categorias e pontuações do contexto.
- Seja direto: use listas curtas, priorize por impacto e termine com 1–3 próximos passos.
- Formate em markdown.`;

export const Route = createFileRoute("/api/copilot")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
        const url = process.env["SUPABASE_URL"];
        const anon = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
        if (!token || !url || !anon) return new Response("Não autorizado", { status: 401 });
        const sb = createClient(url, anon, { auth: { persistSession: false } });
        const { data: userData, error: authErr } = await sb.auth.getUser(token);
        if (authErr || !userData.user) return new Response("Não autorizado", { status: 401 });
        const userId = userData.user.id;

        let body: z.infer<typeof bodySchema>;
        try {
          body = bodySchema.parse(await request.json());
        } catch {
          return new Response("Requisição inválida", { status: 400 });
        }

        const plan = await getServerEffectivePlan(userId);
        if (plan === "free") {
          await recordSecurityEvent({
            userId,
            eventType: "plan_denied",
            severity: "low",
            endpoint: "/api/copilot",
          });
          return new Response("O Matchfy Copilot está disponível nos planos Premium e Pro.", {
            status: 403,
          });
        }

        const consent = await requireAiConsent(userId);
        if (!consent.allowed) return new Response(consent.error, { status: 403 });

        const key = process.env["LOVABLE_API_KEY"];
        if (!key) return new Response("Copilot indisponível no momento.", { status: 500 });

        const rl = await checkOperationalRateLimit(userId, "copilot");
        if (!rl.allowed) {
          await recordAiUsage({
            userId,
            endpoint: "copilot",
            model: "openai/gpt-6-astra",
            inputChars: 0,
            outputChars: 0,
            status: "rate_limited",
            latencyMs: 0,
          });
          return new Response(
            "Muitas mensagens em poucos minutos. Aguarde um instante e tente novamente.",
            { status: 429 },
          );
        }

        // Reserva/consumo atômico só depois de validar tudo; idempotente por envio.
        const idempotencyKey = request.headers.get("x-idempotency-key")?.slice(0, 120) || undefined;
        const userSb = createClient(url, anon, {
          auth: { persistSession: false },
          global: { headers: { Authorization: `Bearer ${token}`, apikey: anon } },
        });
        const { data: quotaData } = await userSb.rpc("consume_feature_quota", {
          _feature: "copilot_messages",
          _amount: 1,
          ...(idempotencyKey ? { _idempotency_key: idempotencyKey } : {}),
          _metadata: { endpoint: "/api/copilot" },
        });
        const quota = quotaData as { allowed?: boolean; reason?: string } | null;
        if (!quota?.allowed) {
          await recordAiUsage({
            userId,
            endpoint: "copilot",
            model: "openai/gpt-6-astra",
            inputChars: 0,
            outputChars: 0,
            status: "quota_exceeded",
            latencyMs: 0,
          });
          return new Response("Limite mensal de mensagens do Copilot atingido.", { status: 429 });
        }

        const startedAt = Date.now();
        const safeContext = sanitizeUntrustedText(body.context, 12000);
        const inputChars =
          safeContext.length + body.messages.reduce((sum, m) => sum + m.content.length, 0);

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
          method: "POST",
          signal: request.signal,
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
            instructions: `${SYSTEM}\n\n=== CONTEXTO DO USUÁRIO ===\n${safeContext}`,
            input: body.messages.slice(-20).map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        if (!upstream.ok || !upstream.body) {
          await recordAiUsage({
            userId,
            endpoint: "copilot",
            model: "openai/gpt-6-astra",
            inputChars,
            outputChars: 0,
            status: "error",
            latencyMs: Date.now() - startedAt,
          });
          const msg =
            upstream.status === 429
              ? "Muitas solicitações. Aguarde alguns instantes."
              : upstream.status === 402
                ? "Os créditos de IA acabaram. Adicione créditos para continuar."
                : upstream.status === 403
                  ? "Acesso à IA bloqueado no momento."
                  : "Não foi possível responder agora.";
          return new Response(msg, { status: upstream.status >= 400 ? upstream.status : 502 });
        }
        void recordAiUsage({
          userId,
          endpoint: "copilot",
          model: "openai/gpt-6-astra",
          inputChars,
          outputChars: 1200,
          status: "ok",
          latencyMs: Date.now() - startedAt,
        });

        const decoder = new TextDecoder();
        const encoder = new TextEncoder();
        let buffer = "";
        const stream = upstream.body.pipeThrough(
          new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, controller) {
              buffer += decoder.decode(chunk, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() ?? "";
              for (const line of lines) {
                if (!line.startsWith("data:")) continue;
                const payload = line.slice(5).trim();
                if (!payload || payload === "[DONE]") continue;
                try {
                  const ev = JSON.parse(payload) as { type?: string; delta?: string };
                  if (ev.type === "response.output_text.delta" && ev.delta)
                    controller.enqueue(encoder.encode(ev.delta));
                } catch {
                  /* frame parcial */
                }
              }
            },
          }),
        );
        return new Response(stream, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
          },
        });
      },
    },
  },
});
