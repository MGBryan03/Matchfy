/**
 * Job Scam Detector — Matchfy Etapa 8.
 * Identifica sinais de atenção em anúncios de vagas sem classificar automaticamente
 * nenhuma empresa como fraudulenta sem evidências suficientes.
 */

export type ScamRiskLevel = "low" | "medium" | "high";

export interface ScamSignal {
  code: string;
  severity: "info" | "warning" | "high";
  title: string;
  evidence: string;
  recommendation: string;
}

export interface ScamAssessment {
  riskLevel: ScamRiskLevel;
  signals: ScamSignal[];
  summary: string;
}

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "cutt.ly",
  "is.gd",
  "shorturl.at",
  "wa.me",
]);

const UPFRONT_PAYMENT_PATTERNS = [
  /taxa\s+de\s+(?:inscricao|cadastro|adesao|treinamento|exame)/i,
  /pix\s+para\s+(?:cadastro|vaga|inscricao|garantir)/i,
  /pague\s+para\s+(?:se\s+candidatar|participar|trabalhar)/i,
  /curso\s+obrigatorio\s+pago/i,
  /deposito\s+antecipado/i,
  /upfront\s+(?:fee|payment)|pay\s+to\s+apply/i,
];

const BANKING_PREMATURE_PATTERNS = [
  /(?:envie|informe)\s+(?:sua\s+)?senha\s+bancaria/i,
  /foto\s+do\s+cartao\s+de\s+credito/i,
  /codigo\s+de\s+seguranca\s+do\s+cartao|cvv/i,
  /dados\s+bancarios\s+antes\s+da\s+entrevista/i,
];

const SUSPICIOUS_PROMISE_PATTERNS = [
  /ganhe\s+r\$\s*(?:[2-9]\d\.000|[1-9]\d{2}\.000).*sem\s+experiencia/i,
  /dinheiro\s+facil|renda\s+garantida\s+sem\s+esforco/i,
  /trabalhe\s+1\s+hora\s+por\s+dia\s+e\s+ganhe/i,
];

function normalizeHost(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function assessJobScamRisk(input: {
  title: string;
  companyName: string;
  description: string;
  url?: string | undefined;
  companyWebsite?: string | undefined;
  salaryMin?: number | undefined;
  salaryMax?: number | undefined;
  salaryCurrency?: string | undefined;
  sourceReliability?: number | undefined;
}): ScamAssessment {
  const signals: ScamSignal[] = [];
  const text = `${input.title}\n${input.description}`;

  // 1. Solicitação de pagamento antecipado
  for (const rx of UPFRONT_PAYMENT_PATTERNS) {
    const m = text.match(rx);
    if (m) {
      signals.push({
        code: "upfront_payment",
        severity: "high",
        title: "Menção a pagamento ou taxa antecipada",
        evidence: `Trecho identificado: "${m[0]}"`,
        recommendation: "Processos seletivos legítimos não cobram taxa de inscrição ou Pix para candidatura.",
      });
      break;
    }
  }

  // 2. Solicitação prematura de dados bancários/cartão
  for (const rx of BANKING_PREMATURE_PATTERNS) {
    const m = text.match(rx);
    if (m) {
      signals.push({
        code: "premature_banking",
        severity: "high",
        title: "Pedido prematuro de dados bancários ou cartão",
        evidence: `Trecho identificado: "${m[0]}"`,
        recommendation: "Nunca envie senhas, fotos de cartão ou dados bancários antes da contratação formal.",
      });
      break;
    }
  }

  // 3. Promessas salariais inconsistentes
  for (const rx of SUSPICIOUS_PROMISE_PATTERNS) {
    const m = text.match(rx);
    if (m) {
      signals.push({
        code: "unrealistic_promise",
        severity: "warning",
        title: "Promessa de ganho fora do padrão de mercado",
        evidence: `Trecho identificado: "${m[0]}"`,
        recommendation: "Pesquise a faixa salarial média do cargo e confirme a vaga no site oficial da empresa.",
      });
      break;
    }
  }

  // 4. Salário extremo incompatível (ex.: > R$ 150.000/mês em BRL)
  const maxSal = input.salaryMax ?? input.salaryMin ?? 0;
  if ((input.salaryCurrency ?? "BRL") === "BRL" && maxSal > 150000) {
    signals.push({
      code: "salary_outlier",
      severity: "warning",
      title: "Valor salarial muito acima do padrão mensal",
      evidence: `Valor informado: R$ ${maxSal.toLocaleString("pt-BR")}`,
      recommendation: "Verifique se o valor corresponde a remuneração anual ou se há erro de digitação no anúncio.",
    });
  }

  // 5. Link suspeito (encurtador ou HTTP inseguro)
  if (input.url) {
    const host = normalizeHost(input.url);
    if (input.url.startsWith("http://")) {
      signals.push({
        code: "insecure_http",
        severity: "warning",
        title: "Link de candidatura sem criptografia HTTPS",
        evidence: `URL utiliza http:// (${host ?? "origem externa"})`,
        recommendation: "Prefira se candidatar diretamente pelo portal oficial HTTPS da empresa.",
      });
    }
    if (host && SHORTENER_HOSTS.has(host)) {
      signals.push({
        code: "shortened_url",
        severity: "warning",
        title: "Link encurtado ou redirecionamento direto",
        evidence: `Domínio encurtado: ${host}`,
        recommendation: "Confira o destino final do link antes de enviar currículo ou documentos.",
      });
    }
  }

  // 6. Fonte com baixa confiabilidade
  if (typeof input.sourceReliability === "number" && input.sourceReliability < 0.5) {
    signals.push({
      code: "low_source_reliability",
      severity: "info",
      title: "Fonte com confiabilidade reduzida",
      evidence: `Índice de confiabilidade da fonte: ${Math.round(input.sourceReliability * 100)}%`,
      recommendation: "Confirme a existência da vaga na página oficial de carreiras da empresa.",
    });
  }

  const hasHigh = signals.some((s) => s.severity === "high");
  const warningCount = signals.filter((s) => s.severity === "warning").length;
  const riskLevel: ScamRiskLevel = hasHigh || warningCount >= 2 ? "high" : warningCount === 1 ? "medium" : "low";

  const summary =
    riskLevel === "high"
      ? "Foram identificados sinais importantes de atenção neste anúncio. Verifique a vaga diretamente nos canais oficiais da empresa antes de enviar dados."
      : riskLevel === "medium"
        ? "Há pontos que merecem verificação adicional antes da candidatura."
        : "Nenhum sinal relevante de risco identificado automaticamente.";

  return { riskLevel, signals, summary };
}