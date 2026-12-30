/**
 * Métricas admin de IA/receita — agregação pura sobre linhas REAIS
 * (ai_usage_logs/payments). Sem linhas = estado vazio explícito, nunca
 * número inventado ou estimado fora do custo registrado.
 */
export interface AiUsageRow {
  endpoint: string;
  model?: string | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  estimated_cost_usd?: number | string | null;
  status?: string | null;
  created_at: string;
}

export interface AiMetrics {
  hasData: boolean;
  calls: number;
  errors: number;
  errorRatePercent: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  byEndpoint: { endpoint: string; calls: number; errors: number; costUsd: number }[];
  byDay: { day: string; calls: number; costUsd: number }[];
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

export function aggregateAiUsage(rows: AiUsageRow[]): AiMetrics {
  const byEndpoint = new Map<
    string,
    { endpoint: string; calls: number; errors: number; costUsd: number }
  >();
  const byDay = new Map<string, { day: string; calls: number; costUsd: number }>();
  let errors = 0,
    inputTokens = 0,
    outputTokens = 0,
    costUsd = 0;
  for (const row of rows) {
    const cost = Number(row.estimated_cost_usd ?? 0) || 0;
    const isError = row.status === "error";
    if (isError) errors += 1;
    inputTokens += row.input_tokens ?? 0;
    outputTokens += row.output_tokens ?? 0;
    costUsd += cost;
    const ep = byEndpoint.get(row.endpoint) ?? {
      endpoint: row.endpoint,
      calls: 0,
      errors: 0,
      costUsd: 0,
    };
    ep.calls += 1;
    ep.errors += isError ? 1 : 0;
    ep.costUsd = round4(ep.costUsd + cost);
    byEndpoint.set(row.endpoint, ep);
    const day = row.created_at.slice(0, 10);
    const d = byDay.get(day) ?? { day, calls: 0, costUsd: 0 };
    d.calls += 1;
    d.costUsd = round4(d.costUsd + cost);
    byDay.set(day, d);
  }
  return {
    hasData: rows.length > 0,
    calls: rows.length,
    errors,
    errorRatePercent: rows.length ? Math.round((errors / rows.length) * 1000) / 10 : 0,
    inputTokens,
    outputTokens,
    costUsd: round4(costUsd),
    byEndpoint: [...byEndpoint.values()].sort((a, b) => b.calls - a.calls),
    byDay: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
  };
}

export function aggregateRevenueCents(
  payments: { amount_cents?: number | null; status?: string | null }[],
): number {
  return payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + (p.amount_cents ?? 0), 0);
}
