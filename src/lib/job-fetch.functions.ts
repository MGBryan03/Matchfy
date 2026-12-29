import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { safeFetchExternal, sanitizeUntrustedText } from "@/lib/security";
import { recordSecurityEvent } from "@/lib/usage.server";

const schema = z.object({ url: z.string().url().max(2000) });

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Lê o conteúdo textual público de uma página de vaga. */
export const fetchJobPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data, context }) => {
    try {
      const res = await safeFetchExternal(data.url, {
        "user-agent":
          "Mozilla/5.0 (compatible; MatchfyBot/1.0; +https://matchfy.app)",
        accept: "text/html,application/xhtml+xml",
      });
      if (!res.ok) {
        if (res.blocked) {
          await recordSecurityEvent({
            userId: context.userId,
            eventType: "ssrf_blocked",
            severity: "high",
            endpoint: "fetchJobPage",
            details: { reason: res.error },
          });
        }
        return { ok: false as const, error: res.error, text: "" };
      }
      const html = res.text;
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const text = sanitizeUntrustedText(htmlToText(html), 20000);
      if (text.length < 200) {
        return {
          ok: false as const,
          error: "Não conseguimos ler o conteúdo desta página (provavelmente exige login).",
          text: "",
        };
      }
      return {
        ok: true as const,
        error: "",
        title: sanitizeUntrustedText(titleMatch?.[1]?.trim() ?? "", 200),
        text,
      };
    } catch {
      return {
        ok: false as const,
        error: "Não foi possível acessar o link. Cole o texto da vaga manualmente.",
        text: "",
      };
    }
  });
