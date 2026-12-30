/**
 * Modelo de evidências (fase 21) + preparação de entrevista STAR (fase 23).
 *
 * Regra central: NUNCA inventar métricas. Toda afirmação quantificada do
 * currículo vira um item de evidência que o usuário precisa aprovar como
 * verdadeira (ou corrigir/remover). Sugestões de reescrita só reorganizam o
 * texto original e usam marcadores [assim] para o que falta — qualquer número
 * na sugestão precisa já existir no texto original (validado por código).
 *
 * A entrevista é um plano determinístico baseado nas experiências reais:
 * roteiro STAR com lacunas explícitas, sem áudio, sem simulação inventada.
 */
import type { Job, ResumeContent } from "./types";
import { normalizeText } from "./readability";

export type EvidenceStatus = "pendente" | "aprovada" | "rejeitada";
export type EvidenceKind = "metrica" | "resultado" | "responsabilidade";

export interface EvidenceItem {
  id: string;
  experienceId: string;
  experienceLabel: string;
  bulletIndex: number;
  original: string;
  kind: EvidenceKind;
  /** Números/valores citados no texto original (nunca gerados). */
  metrics: string[];
  status: EvidenceStatus;
  /** Reescrita sugerida — só pode ser aplicada após aprovação do usuário. */
  suggestion: string | null;
  /** O que falta para a evidência ficar completa (perguntas, não invenções). */
  gaps: string[];
}

export interface EvidenceReport {
  items: EvidenceItem[];
  total: number;
  withMetrics: number;
  pending: number;
  approved: number;
  rejected: number;
  /** true quando nenhuma métrica está pendente de aprovação. */
  readyToPublish: boolean;
  summary: string;
}

const METRIC_RE =
  /(?:R\$\s?[\d.,]+(?:\s?(?:mil|milhões|milhoes|k|M))?|\d+(?:[.,]\d+)?\s?%|\d+(?:[.,]\d+)?\s?x\b|\d+\s?(?:usuários|usuarios|clientes|pessoas|projetos|tickets|chamados|vendas|pedidos|horas|dias|meses|anos|equipes?|lojas|unidades|registros|transações|transacoes))/gi;

export function extractMetrics(text: string): string[] {
  return Array.from(new Set((text.match(METRIC_RE) ?? []).map((m) => m.trim())));
}

const ACTION_VERBS =
  /^(desenvolvi|implementei|criei|liderei|reduzi|aumentei|automatizei|otimizei|entreguei|gerenciei|coordenei|estruturei|migrei|integrei|melhorei|construí|construi|desenhei|implantei|organizei|atendi|resolvi|developed|implemented|built|led|reduced|increased|automated|delivered|managed|improved|designed|launched)/i;

const WEAK_STARTS: [RegExp, string][] = [
  [/^respons[aá]vel (por|pela|pelo)\s+/i, "Atuei com "],
  [/^ajudava (a|na|no|com)?\s*/i, "Apoiei "],
  [/^fazia\s+/i, "Executei "],
  [/^trabalhava (com|na|no)\s+/i, "Atuei com "],
  [/^auxiliava (na|no|com)?\s*/i, "Apoiei "],
  [/^participava (de|da|do)\s+/i, "Participei de "],
];

/**
 * Sugestão segura: verbo de ação + pontuação, sem acrescentar fato algum.
 * Retorna null quando não há melhoria mecânica a fazer.
 */
export function suggestRewrite(bullet: string): string | null {
  let out = bullet.trim();
  if (!out) return null;
  let changed = false;
  for (const [re, rep] of WEAK_STARTS) {
    if (re.test(out)) {
      // "Responsável por corrigir" -> "Atuei para corrigir" (infinitivo);
      // "Responsável pelo estoque" -> "Atuei com o estoque" via regra geral.
      const rest = out.replace(re, "");
      const replacement = rep === "Atuei com " && /^[a-zà-ÿ]+r\b/i.test(rest) ? "Atuei para " : rep;
      out = replacement + rest;
      changed = true;
      break;
    }
  }
  const capitalized = out.charAt(0).toUpperCase() + out.slice(1);
  if (capitalized !== out) changed = true;
  out = capitalized;
  if (!/[.!?]$/.test(out)) {
    out += ".";
    changed = true;
  }
  return changed && suggestionIsSafe(bullet, out) ? out : null;
}

/** Uma sugestão só é segura se todo número dela já existir no original. */
export function suggestionIsSafe(original: string, suggestion: string): boolean {
  const numbers = (s: string) => new Set(s.match(/\d+(?:[.,]\d+)?/g) ?? []);
  const originalNumbers = numbers(original);
  for (const n of numbers(suggestion)) {
    if (!originalNumbers.has(n)) return false;
  }
  return true;
}

function gapsFor(bullet: string, metrics: string[]): string[] {
  const gaps: string[] = [];
  if (metrics.length === 0)
    gaps.push(
      "Sem métrica: se você conhece um número real (volume, prazo, %, valor), adicione — não estime.",
    );
  if (!ACTION_VERBS.test(bullet.trim()))
    gaps.push('Comece com verbo de ação no passado (ex.: "Implementei", "Reduzi", "Entreguei").');
  if (bullet.trim().length < 40)
    gaps.push("Descrição curta: detalhe o que foi feito, com qual ferramenta e para quem.");
  if (!/(usando|com|via|em|using|with)\s+\w/i.test(bullet))
    gaps.push("Cite a ferramenta/tecnologia real usada, se houver.");
  return gaps;
}

/** Constrói o relatório de evidências a partir das experiências reais. */
export function buildEvidenceReport(
  content: ResumeContent,
  decisions: Record<string, EvidenceStatus> = {},
): EvidenceReport {
  const items: EvidenceItem[] = [];
  for (const exp of content.experiences) {
    exp.bullets.forEach((bullet, bulletIndex) => {
      if (!bullet.trim()) return;
      const metrics = extractMetrics(bullet);
      const id = `${exp.id}:${bulletIndex}`;
      items.push({
        id,
        experienceId: exp.id,
        experienceLabel: [exp.role, exp.company].filter(Boolean).join(" — ") || "Experiência",
        bulletIndex,
        original: bullet,
        kind: metrics.length
          ? "metrica"
          : ACTION_VERBS.test(bullet.trim())
            ? "resultado"
            : "responsabilidade",
        metrics,
        // Métrica exige aprovação explícita; texto sem número nasce aprovado
        // como relato do usuário (ele escreveu), mas pode ser rejeitado.
        status: decisions[id] ?? (metrics.length ? "pendente" : "aprovada"),
        suggestion: suggestRewrite(bullet),
        gaps: gapsFor(bullet, metrics),
      });
    });
  }
  const pending = items.filter((i) => i.status === "pendente").length;
  const approved = items.filter((i) => i.status === "aprovada").length;
  const rejected = items.filter((i) => i.status === "rejeitada").length;
  const withMetrics = items.filter((i) => i.metrics.length > 0).length;
  return {
    items,
    total: items.length,
    withMetrics,
    pending,
    approved,
    rejected,
    readyToPublish: pending === 0,
    summary:
      items.length === 0
        ? "Nenhuma evidência ainda: descreva entregas reais nas experiências."
        : pending > 0
          ? `${pending} métrica(s) aguardando sua confirmação de que são reais.`
          : `${approved} evidência(s) aprovada(s)${rejected ? `, ${rejected} rejeitada(s)` : ""}. Nenhuma métrica pendente.`,
  };
}

/**
 * Aplica SOMENTE sugestões aprovadas pelo usuário. Itens pendentes/rejeitados
 * mantêm o texto original — nada é publicado sem aprovação.
 */
export function applyApprovedEvidence(
  content: ResumeContent,
  report: EvidenceReport,
  approvedSuggestionIds: Set<string>,
): ResumeContent {
  const byId = new Map(report.items.map((i) => [i.id, i]));
  return {
    ...content,
    experiences: content.experiences.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map((bullet, idx) => {
        const item = byId.get(`${exp.id}:${idx}`);
        if (
          item?.suggestion &&
          item.status === "aprovada" &&
          approvedSuggestionIds.has(item.id) &&
          suggestionIsSafe(item.original, item.suggestion)
        ) {
          return item.suggestion;
        }
        return bullet;
      }),
    })),
  };
}

/* ------------------------------------------------- entrevista STAR/plano */

export interface StarStory {
  experienceLabel: string;
  /** Perguntas-guia; respostas são do usuário — lacunas ficam explícitas. */
  situacao: string;
  tarefa: string;
  acao: string;
  resultado: string;
  /** Evidências reais que sustentam a história (bullets do currículo). */
  evidencias: string[];
  lacunas: string[];
}

export interface InterviewPlanDay {
  day: number;
  focus: string;
  tasks: string[];
}

export interface InterviewPlan {
  stories: StarStory[];
  /** Perguntas prováveis derivadas da vaga (ou genéricas sem vaga). */
  likelyQuestions: string[];
  /** Temas da vaga sem evidência no currículo — estudar, não inventar. */
  studyTopics: string[];
  schedule: InterviewPlanDay[];
  note: string;
}

/**
 * Plano de entrevista determinístico: histórias STAR montadas só com bullets
 * reais; o que falta vira pergunta/lacuna. Sem áudio e sem respostas prontas
 * inventadas — o usuário preenche com a própria experiência.
 */
export function buildInterviewPlan(content: ResumeContent, job?: Job): InterviewPlan {
  const stories: StarStory[] = content.experiences
    .filter((e) => e.bullets.some((b) => b.trim()))
    .slice(0, 4)
    .map((exp) => {
      const bullets = exp.bullets.filter((b) => b.trim());
      const withMetric = bullets.filter((b) => extractMetrics(b).length > 0);
      const lacunas: string[] = [];
      if (withMetric.length === 0)
        lacunas.push(
          "Resultado sem número: prepare um dado real que você conheça (volume/prazo/impacto) ou explique o impacto qualitativo.",
        );
      if (bullets.length < 2)
        lacunas.push(
          "Poucas entregas descritas: lembre de um segundo exemplo concreto dessa experiência.",
        );
      return {
        experienceLabel: [exp.role, exp.company].filter(Boolean).join(" — ") || "Experiência",
        situacao: `Qual era o contexto quando você atuava como ${exp.role || "profissional"}${exp.company ? ` na ${exp.company}` : ""}? (equipe, problema, prazo)`,
        tarefa: "Qual era especificamente a sua responsabilidade nesse cenário?",
        acao: `O que VOCÊ fez, passo a passo? Base real do currículo: ${bullets[0]}`,
        resultado: withMetric.length
          ? `Qual foi o resultado mensurável? Você já registrou: ${withMetric[0]}`
          : "Qual foi o resultado? Use apenas números que você realmente conhece.",
        evidencias: bullets,
        lacunas,
      };
    });

  const resumeNorm = normalizeText(
    [
      content.summary,
      content.skills.join(" "),
      content.experiences.flatMap((e) => e.bullets).join(" "),
    ].join(" "),
  );
  const jobTerms = job ? [...job.requirements, ...job.keywords] : [];
  // Fronteira de palavra: "Java" não é evidenciado por "JavaScript".
  const termPresent = (term: string) => {
    const t = normalizeText(term)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\s+/g, "\\s+");
    return new RegExp(`(?<![a-z0-9+#.])${t}(?:e?s)?(?![a-z0-9+#.])`).test(resumeNorm);
  };
  const studyTopics = Array.from(
    new Set(jobTerms.filter((t) => t.trim().length > 2 && !termPresent(t))),
  ).slice(0, 6);

  const likelyQuestions = [
    "Conte sobre você e por que se candidatou a esta vaga.",
    ...(job ? [`Por que você quer trabalhar como ${job.title}?`] : []),
    ...stories
      .slice(0, 2)
      .map(
        (s) =>
          `Conte um desafio que você enfrentou como ${s.experienceLabel.split(" — ")[0]} e como resolveu.`,
      ),
    ...(job?.requirements
      .slice(0, 3)
      .map((r) => `Qual sua experiência prática com ${r}? Dê um exemplo real.`) ?? []),
    "Qual foi um erro ou dificuldade recente e o que você aprendeu?",
    "Você tem perguntas para nós sobre a vaga e a equipe?",
  ];

  const schedule: InterviewPlanDay[] = [
    {
      day: 1,
      focus: "Histórias STAR",
      tasks: stories.length
        ? stories.map(
            (s) =>
              `Preencher Situação/Tarefa/Ação/Resultado de "${s.experienceLabel}" (2 min falando em voz alta).`,
          )
        : ["Descrever ao menos 2 entregas reais no currículo para virar histórias STAR."],
    },
    {
      day: 2,
      focus: "Aderência à vaga",
      tasks: job
        ? [
            `Revisar os requisitos de ${job.title} e ligar cada um a uma evidência real sua.`,
            ...(studyTopics.length
              ? [
                  `Estudar os temas sem evidência: ${studyTopics.join(", ")} — prepare resposta honesta sobre seu nível.`,
                ]
              : ["Todos os temas da vaga têm alguma evidência no currículo; revise os exemplos."]),
          ]
        : ["Escolher uma vaga de referência para direcionar o preparo."],
    },
    {
      day: 3,
      focus: "Simulação e logística",
      tasks: [
        "Responder às perguntas prováveis em voz alta, cronometrando 1–2 min por resposta.",
        "Preparar 3 perguntas suas sobre a vaga, equipe e próximos passos.",
        "Conferir local/link, documentos e chegar 10 min antes.",
      ],
    },
  ];

  return {
    stories,
    likelyQuestions,
    studyTopics,
    schedule,
    note: "Plano determinístico a partir do seu currículo real — sem áudio gerado e sem respostas inventadas. Lacunas são perguntas para você preencher com a sua experiência.",
  };
}
