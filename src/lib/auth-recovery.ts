/** Validação pura do retorno do link de recuperação de senha (Supabase Auth). */

export type RecoveryLinkState =
  { kind: "error"; message: string } | { kind: "recovery" } | { kind: "unknown" };

/**
 * Interpreta hash/query do redirect de recuperação sem confiar neles como
 * sessão: quem valida a sessão de verdade é supabase.auth.getSession().
 */
export function parseRecoveryLink(hash: string, search = ""): RecoveryLinkState {
  const params = new URLSearchParams(`${search.replace(/^\?/, "")}&${hash.replace(/^#/, "")}`);
  const errorCode = params.get("error_code") ?? params.get("error") ?? "";
  if (errorCode) {
    if (/expired|otp_expired/i.test(errorCode)) {
      return { kind: "error", message: "Este link de recuperação expirou. Solicite um novo." };
    }
    return {
      kind: "error",
      message: "Este link de recuperação é inválido ou já foi usado. Solicite um novo.",
    };
  }
  if (params.get("type") === "recovery" || params.has("access_token") || params.has("code")) {
    return { kind: "recovery" };
  }
  return { kind: "unknown" };
}

export function validateNewPassword(password: string, confirmation: string): string | null {
  if (password.length < 8) return "Use pelo menos 8 caracteres.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Use letras maiúsculas, minúsculas e números.";
  }
  if (password !== confirmation) return "A confirmação não confere com a nova senha.";
  return null;
}
