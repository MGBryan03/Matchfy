/**
 * Utilitários centrais de segurança do Matchfy (Etapa 7):
 * - Validação de plano efetivo (expirado/cancelado/inadimplente/suspenso -> free)
 * - Proteção SSRF para importação de URLs externas (protocolo, IPs privados, metadados, redirects)
 * - Validação de PDF (assinatura mágica %PDF- e limite de tamanho)
 * - Sanitização contra prompt injection em textos não confiáveis
 * - Validação HMAC-SHA256 de webhooks Stripe compatível com Cloudflare Workers
 */
import type { PlanCode } from "@/lib/plans";

export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_FETCH_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_REDIRECTS = 3;

export interface RawSubscriptionState {
  plan: string | null | undefined;
  status: string | null | undefined;
  currentPeriodEnd: string | null | undefined;
}

/** Resolve o plano efetivo considerando status e data de expiração. */
export function resolveEffectivePlan(sub: RawSubscriptionState, nowMs = Date.now()): PlanCode {
  if (sub.status !== "active") return "free";
  if (sub.currentPeriodEnd) {
    const exp = Date.parse(sub.currentPeriodEnd);
    if (!Number.isNaN(exp) && exp <= nowMs) return "free";
  }
  if (sub.plan === "pro" || sub.plan === "premium" || sub.plan === "free") {
    return sub.plan;
  }
  return "free";
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "instance-data",
]);

function isPrivateIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p))) return false;
  const nums = parts.map(Number);
  if (nums.some((n) => n < 0 || n > 255)) return true;
  const [a = 0, b = 0] = nums;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(raw: string): boolean {
  const host = raw.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host.includes(":")) return false;
  if (host === "::" || host === "::1") return true;
  if (host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")) return true;
  if (host.startsWith("::ffff:")) {
    const v4 = host.slice(7);
    if (isPrivateIpv4(v4)) return true;
  }
  return false;
}

/** Valida se uma URL externa é segura contra SSRF. */
export function validateExternalUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: "URL inválida." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: "Apenas links http:// ou https:// são permitidos." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URLs com credenciais embutidas não são permitidas." };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
    return { ok: false, reason: "Destino interno não permitido." };
  }
  if (isPrivateIpv4(host) || isPrivateIpv6(host)) {
    return { ok: false, reason: "Endereços IP privados ou internos não são permitidos." };
  }
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return { ok: false, reason: "Formato de endereço não permitido." };
  }
  return { ok: true, url: parsed };
}

/** Faz fetch externo validando protocolo, host, redirecionamentos e tamanho máximo. */
export async function safeFetchExternal(
  rawUrl: string,
  headers: Record<string, string>,
  timeoutMs = 12000,
): Promise<{ ok: true; text: string; status: number } | { ok: false; error: string; blocked?: boolean }> {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const check = validateExternalUrl(currentUrl);
    if (!check.ok) return { ok: false, error: check.reason, blocked: true };

    const res = await fetch(check.url.toString(), {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return { ok: false, error: "Redirecionamento inválido." };
      currentUrl = new URL(loc, check.url).toString();
      continue;
    }

    if (!res.ok) {
      return { ok: false, error: `A página respondeu ${res.status}.` };
    }

    const contentLength = Number(res.headers.get("content-length") ?? "0");
    if (contentLength > MAX_FETCH_BYTES) {
      return { ok: false, error: "A página excede o tamanho máximo permitido (2 MB)." };
    }

    const reader = res.body?.getReader();
    if (!reader) return { ok: false, error: "Resposta vazia." };
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_FETCH_BYTES) {
        await reader.cancel();
        return { ok: false, error: "A página excede o tamanho máximo permitido (2 MB)." };
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return { ok: true, text: new TextDecoder().decode(merged), status: res.status };
  }
  return { ok: false, error: "Muitos redirecionamentos na URL informada." };
}

/** Valida assinatura mágica %PDF- e tamanho máximo de um PDF em base64. */
export function decodeAndValidatePdf(base64: string): { ok: true; bytes: Uint8Array } | { ok: false; error: string } {
  const clean = base64.replace(/\s+/g, "");
  const estimatedBytes = Math.floor((clean.length * 3) / 4);
  if (estimatedBytes < 100 || estimatedBytes > MAX_PDF_BYTES) {
    return { ok: false, error: "O PDF deve ter entre 100 bytes e 5 MB." };
  }
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  } catch {
    return { ok: false, error: "Arquivo em formato inválido." };
  }
  if (bytes.byteLength > MAX_PDF_BYTES) {
    return { ok: false, error: "O PDF excede o limite de 5 MB." };
  }
  const header = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0, bytes[4] ?? 0);
  if (header !== "%PDF-") {
    return { ok: false, error: "O arquivo enviado não possui assinatura válida de PDF." };
  }
  return { ok: true, bytes };
}

/** Neutraliza padrões comuns de prompt injection e caracteres de controle em textos externos. */
export function sanitizeUntrustedText(text: string, maxLength = 20000): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/<\|[^|]{1,40}\|>/g, " ")
    .replace(/(ignore\s+(all\s+)?(previous|prior|above)\s+instructions?)/gi, "[texto removido]")
    .replace(/(you\s+are\s+now\s+a|act\s+as\s+system|system\s*:\s*override)/gi, "[texto removido]")
    .slice(0, maxLength)
    .trim();
}

/** Valida assinatura HMAC-SHA256 de webhook Stripe (compatível com Cloudflare Workers). */
export async function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  toleranceSeconds = 300,
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const timestamp = Number(parts["t"]);
  const expectedSig = parts["v1"];
  if (!timestamp || !expectedSig) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > toleranceSeconds) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBytes = await crypto.subtle.sign("HMAC", key, enc.encode(`${timestamp}.${rawBody}`));
  const computed = Array.from(new Uint8Array(sigBytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (computed.length !== expectedSig.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  return diff === 0;
}