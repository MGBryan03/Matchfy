import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { decodeAndValidatePdf, safeFetchExternal, sanitizeUntrustedText } from "@/lib/security";
import { recordSecurityEvent } from "@/lib/usage.server";

const pdfSchema = z.object({
  fileName: z.string().min(1).max(200),
  base64: z.string().min(10).max(7_500_000),
});

const urlSchema = z.object({ url: z.string().url().max(2000) });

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

/** Extrai o texto de um currículo em PDF enviado pelo usuário. */
export const extractResumeText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => pdfSchema.parse(data))
  .handler(async ({ data, context }) => {
    const validated = decodeAndValidatePdf(data.base64);
    if (!validated.ok) {
      await recordSecurityEvent({
        userId: context.userId,
        eventType: "invalid_pdf_upload",
        severity: "low",
        endpoint: "extractResumeText",
        details: { fileName: data.fileName.slice(0, 80), reason: validated.error },
      });
      return { ok: false as const, error: validated.error, text: "" };
    }
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(validated.bytes);
      const { text } = await extractText(pdf, { mergePages: true });
      const clean = sanitizeUntrustedText(
        String(text)
          .replace(/\r/g, "")
          .replace(/[ \t]+/g, " ")
          .replace(/\n{3,}/g, "\n\n"),
        40000,
      );
      if (clean.length < 60) {
        return {
          ok: false as const,
          error:
            "Não conseguimos ler o texto deste PDF (parece ser digitalizado como imagem). Cole o conteúdo manualmente.",
          text: "",
        };
      }
      return { ok: true as const, error: "", text: clean.slice(0, 40000) };
    } catch {
      return {
        ok: false as const,
        error: "Não foi possível ler este arquivo. Verifique se é um PDF válido.",
        text: "",
      };
    }
  });

/** Lê o texto público de um perfil (LinkedIn, Indeed, InfoJobs e afins). */
export const fetchProfilePage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => urlSchema.parse(data))
  .handler(async ({ data, context }) => {
    try {
      const res = await safeFetchExternal(data.url, {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
        accept: "text/html,application/xhtml+xml",
        "accept-language": "pt-BR,pt;q=0.9",
      });
      if (!res.ok) {
        if (res.blocked) {
          await recordSecurityEvent({
            userId: context.userId,
            eventType: "ssrf_blocked",
            severity: "high",
            endpoint: "fetchProfilePage",
            details: { reason: res.error },
          });
        }
        return {
          ok: false as const,
          error: res.blocked
            ? res.error
            : `${res.error} Perfis privados exigem login — cole o texto manualmente.`,
          text: "",
        };
      }
      const text = sanitizeUntrustedText(htmlToText(res.text), 40000);
      if (text.length < 200) {
        return {
          ok: false as const,
          error:
            "Não conseguimos ler este perfil (provavelmente exige login). Cole o texto do perfil manualmente.",
          text: "",
        };
      }
      return { ok: true as const, error: "", text };
    } catch {
      return {
        ok: false as const,
        error: "Não foi possível acessar o link. Cole o texto do perfil manualmente.",
        text: "",
      };
    }
  });
