/**
 * Privacidade de IA (opt-in, fail-closed) e minimização de dados.
 * Funções puras, sem acesso a banco/rede, para serem testáveis isoladamente.
 */

export const AI_CONSENT_REQUIRED_MESSAGE =
  "Recurso de IA desativado: autorize o processamento por IA em Configurações > Privacidade para continuar. Sem essa autorização, nenhum dado é enviado para IA.";

/** Só `true` explícito autoriza. Ausência de registro, erro ou null = negado. */
export function isAiConsentGranted(
  row: { ai_processing_consent?: boolean | null } | null | undefined,
): boolean {
  return row?.ai_processing_consent === true;
}

const CONTACT_KEYS = new Set([
  "email",
  "phone",
  "telefone",
  "linkedin",
  "portfolio",
  "github",
  "contact",
  "fullName",
  "full_name",
]);

/**
 * Remove contato direto (e-mail, telefone, links pessoais, nome completo) de qualquer estrutura antes de enviar
 * para IA ou persistir como contexto de IA. Mantém o conteúdo profissional.
 */
export function minimizeForAi<T>(value: T, depth = 0): T {
  if (depth > 8 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => minimizeForAi(item, depth + 1)) as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (CONTACT_KEYS.has(key)) continue;
    out[key] = minimizeForAi(item, depth + 1);
  }
  return out as T;
}

/** Perfil sem nome/contato/links, só o necessário para análise de carreira. */
export function minimizeProfileForAi(profile: unknown): unknown {
  return minimizeForAi(profile);
}
