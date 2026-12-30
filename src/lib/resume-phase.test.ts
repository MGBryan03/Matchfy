import { describe, expect, it } from "vitest";
import {
  crc32,
  getTemplate,
  parseResumeJson,
  resumeSections,
  resumeToDocx,
  resumeToJson,
  resumeToPdf,
  resumeToText,
  sanitizeFileName,
} from "./resume-export";
import { analyzeReadability, extractContacts, extractSections } from "./readability";
import {
  applyApprovedEvidence,
  buildEvidenceReport,
  buildInterviewPlan,
  extractMetrics,
  suggestionIsSafe,
} from "./evidence";
import { analyzeAts, matchTerm } from "../services/ats";
import type { Job, ResumeContent } from "./types";

const content: ResumeContent = {
  fullName: "Ana Souza",
  headline: "Desenvolvedora Júnior",
  contact: "ana@exemplo.com · (11) 96029-2454 · linkedin.com/in/anasouza · São Paulo, SP",
  summary:
    "Desenvolvedora júnior com experiência em JavaScript e banco de dados, focada em entregar funcionalidades testadas para clientes reais.",
  skills: ["JavaScript", "React", "SQL", "Git", "Comunicação", "Excel", "HTML", "CSS"],
  experiences: [
    {
      id: "exp-1",
      company: "Loja Exemplo",
      role: "Desenvolvedora Júnior",
      period: "01/2024 — Atual",
      bullets: [
        "Implementei telas em React usadas por 300 clientes por mês.",
        "Responsável por corrigir chamados de suporte técnico",
      ],
    },
    {
      id: "exp-2",
      company: "Mercado Exemplo",
      role: "Assistente Administrativo",
      period: "02/2022 — 12/2023",
      bullets: ["Organizei planilhas de estoque e conferência de pedidos."],
    },
  ],
  education: [
    { id: "edu-1", line: "Tecnólogo em Análise de Sistemas — Faculdade Exemplo (2021 — 2023)" },
  ],
  certifications: ["Curso de JavaScript — Plataforma Exemplo (2023)"],
  languages: ["Português — Nativo", "Inglês — Intermediário"],
  additional: "",
};

const job: Job = {
  id: "job-1",
  companyId: "c1",
  title: "Desenvolvedora Java Júnior",
  area: "Tecnologia",
  description: "Vaga com Java, database e customer service",
  responsibilities: [],
  requirements: ["Java", "Database", "Customer service"],
  desirableRequirements: ["SQL"],
  keywords: ["Java", "JavaScript"],
  location: "São Paulo",
  workModel: "Híbrido",
  seniority: "Júnior",
  minYears: 1,
  publishedAt: "2026-12-01",
};

describe("exportação direta (TXT/JSON/DOCX/PDF)", () => {
  it("TXT é linear, com seções na ordem do modelo e contatos no topo", () => {
    const txt = resumeToText(content, getTemplate("ats"));
    expect(txt.startsWith("Ana Souza\nDesenvolvedora Júnior\nana@exemplo.com")).toBe(true);
    expect(txt.indexOf("COMPETÊNCIAS")).toBeLessThan(txt.indexOf("EXPERIÊNCIA PROFISSIONAL"));
    const recruiter = resumeToText(content, getTemplate("recruiter"));
    expect(recruiter.indexOf("EXPERIÊNCIA PROFISSIONAL")).toBeLessThan(
      recruiter.indexOf("COMPETÊNCIAS"),
    );
    expect(resumeToText(content, getTemplate("international"))).toContain(
      "PROFESSIONAL EXPERIENCE",
    );
  });

  it("nenhum modelo descarta conteúdo", () => {
    for (const id of ["ats", "recruiter", "minimal", "international"] as const) {
      const sections = resumeSections(content, getTemplate(id));
      const all = sections.flatMap((s) => s.lines.map((l) => l.text)).join(" ");
      expect(all).toContain("300 clientes");
      expect(all).toContain("Curso de JavaScript");
      expect(all).toContain("Inglês");
    }
  });

  it("JSON faz round-trip e rejeita arquivo estranho", () => {
    const json = resumeToJson(content, getTemplate("ats"), "2026-12-30T00:00:00.000Z");
    expect(parseResumeJson(json)).toEqual(content);
    expect(() => parseResumeJson("{}")).toThrow(/Matchfy/);
    expect(() => parseResumeJson("não é json")).toThrow(/inválido/);
  });

  it("DOCX é um ZIP OOXML válido com o texto do currículo", () => {
    const docx = resumeToDocx(content);
    // Assinatura ZIP local + fim do diretório central
    expect(Array.from(docx.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const text = new TextDecoder().decode(docx);
    expect(text).toContain("[Content_Types].xml");
    expect(text).toContain("word/document.xml");
    expect(text).toContain("Ana Souza");
    expect(text).toContain(
      "EXPERIÊNCIA PROFISSIONAL".toLowerCase().replace("experiência", "Experiência"),
    );
    expect(text).toContain("300 clientes");
    // CRC32 conhecido: "123456789" -> 0xCBF43926
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("PDF tem texto selecionável (operadores Tj), xref e paginação", () => {
    const pdf = resumeToPdf(content);
    const raw = new TextDecoder("latin1").decode(pdf);
    expect(raw.startsWith("%PDF-1.4")).toBe(true);
    expect(raw).toContain("/WinAnsiEncoding");
    expect(raw).toContain("(Ana Souza) Tj");
    expect(raw).toContain("startxref");
    expect(raw.trimEnd().endsWith("%%EOF")).toBe(true);
    // xref aponta para o início real da tabela
    const xrefAt = Number(raw.match(/startxref\n(\d+)/)?.[1]);
    expect(raw.slice(xrefAt, xrefAt + 4)).toBe("xref");

    const long: ResumeContent = {
      ...content,
      experiences: Array.from({ length: 12 }, (_, i) => ({
        id: `e${i}`,
        company: `Empresa ${i}`,
        role: "Analista",
        period: "2020 — 2021",
        bullets: Array.from(
          { length: 6 },
          (_, j) =>
            `Entrega número ${j} com descrição detalhada do trabalho realizado na empresa ${i}.`,
        ),
      })),
    };
    const longRaw = new TextDecoder("latin1").decode(resumeToPdf(long));
    expect(Number(longRaw.match(/\/Count (\d+)/)?.[1])).toBeGreaterThan(1);
  });

  it("sanitizeFileName remove acentos e símbolos", () => {
    expect(sanitizeFileName("Currículo Ana Souza (final)")).toBe("curriculo-ana-souza-final");
    expect(sanitizeFileName("!!!")).toBe("curriculo");
  });
});

describe("readability / extração ATS", () => {
  it("extrai contatos e seções PT/EN do texto puro", () => {
    const contacts = extractContacts(content.contact);
    expect(contacts.email).toBe("ana@exemplo.com");
    expect(contacts.phone).toContain("96029-2454");
    expect(contacts.linkedin).toContain("linkedin.com/in/anasouza");
    const sections = extractSections(resumeToText(content));
    expect(sections.map((s) => s.key)).toEqual([
      "header",
      "summary",
      "skills",
      "experiences",
      "education",
      "certifications",
      "languages",
    ]);
  });

  it("round-trip do TXT exportado tem cobertura total e score alto", () => {
    const report = analyzeReadability(content);
    expect(report.coverage.filter((c) => c.expected).every((c) => c.coverage === 100)).toBe(true);
    expect(report.score).toBeGreaterThanOrEqual(90);
    expect(report.issues.filter((i) => i.severity === "alta")).toEqual([]);
  });

  it("aponta contato ausente e seção fora de ordem", () => {
    const broken: ResumeContent = { ...content, contact: "São Paulo" };
    const report = analyzeReadability(broken, {
      text: "Ana Souza\n\nFORMAÇÃO ACADÊMICA\nTecnólogo\n\nRESUMO PROFISSIONAL\nTexto qualquer aqui para teste de ordem.",
    });
    expect(report.issues.some((i) => i.id === "missing-email")).toBe(true);
    expect(report.issues.some((i) => i.id === "section-order")).toBe(true);
    expect(report.score).toBeLessThan(analyzeReadability(content).score);
  });
});

describe("ATS explicável, sinônimos e fronteira de palavra", () => {
  it("Java não casa dentro de JavaScript; C não casa em C++", () => {
    expect(matchTerm("Java", "Experiência com JavaScript e React").status).toBe("absent");
    expect(matchTerm("Java", "APIs em Java com Spring").status).toBe("present");
    expect(matchTerm("C", "Programação em C++ e C#").status).toBe("absent");
    expect(matchTerm("C++", "Programação em C++17").status).toBe("present");
    expect(matchTerm("SQL", "Banco MySQL em produção").status).toBe("partial");
    expect(matchTerm("API", "Integração de APIs REST").status).toBe("present");
  });

  it("sinônimos PT/EN contam como presença", () => {
    expect(matchTerm("Database", "Trabalhei com banco de dados relacional").status).toBe("present");
    expect(matchTerm("Customer service", "Atendimento ao cliente por telefone").status).toBe(
      "present",
    );
    expect(matchTerm("Inglês", "English — Intermediate").status).toBe("present");
    expect(matchTerm("Suporte técnico", "Apenas suporte geral").status).toBe("partial"); // nunca "present"
  });

  it("score tem dimensões com peso/explicação/evidência e keywords separadas", () => {
    const analysis = analyzeAts(content, job);
    expect(analysis.categories.reduce((a, c) => a + c.weight, 0)).toBeCloseTo(1);
    expect(
      analysis.categories.every((c) => c.explanation.length > 10 && c.evidence.length > 0),
    ).toBe(true);
    // Java ausente (só há JavaScript), Database/Customer service via sinônimo
    expect(analysis.keywords.missing).toContain("Java");
    expect(analysis.keywords.found).toContain("Database");
    expect(analysis.keywords.found).toContain("JavaScript");
    expect(analysis.total).toBeGreaterThan(0);
    expect(analysis.total).toBeLessThanOrEqual(100);
  });

  it("sem vaga, não inventa nota de palavra-chave", () => {
    const analysis = analyzeAts(content);
    expect(analysis.withoutJob).toBe(true);
    const kw = analysis.categories.find((c) => c.key === "keywords")!;
    expect(kw.explanation).toContain("Sem vaga de referência");
  });
});

describe("evidências: nunca inventar métricas", () => {
  it("métrica nasce pendente e bloqueia publicação até aprovação", () => {
    const report = buildEvidenceReport(content);
    const metric = report.items.find((i) => i.metrics.length > 0)!;
    expect(metric.status).toBe("pendente");
    expect(report.readyToPublish).toBe(false);
    const decided = buildEvidenceReport(content, { [metric.id]: "aprovada" });
    expect(decided.readyToPublish).toBe(true);
  });

  it("sugestão não introduz número novo e só aplica após aprovação", () => {
    expect(suggestionIsSafe("Corrigi chamados", "Corrigi 50 chamados.")).toBe(false);
    expect(suggestionIsSafe("Atendi 300 clientes", "Atendi 300 clientes.")).toBe(true);
    const report = buildEvidenceReport(content);
    const weak = report.items.find((i) => i.original.startsWith("Responsável"))!;
    expect(weak.suggestion).toBe("Atuei para corrigir chamados de suporte técnico.");
    // Sem aprovação da sugestão, nada muda
    expect(applyApprovedEvidence(content, report, new Set())).toEqual(content);
    const applied = applyApprovedEvidence(content, report, new Set([weak.id]));
    expect(applied.experiences[0]!.bullets[1]).toBe(weak.suggestion);
  });

  it("extrai métricas reais do texto", () => {
    expect(extractMetrics("Reduzi custos em 20% e economizei R$ 5.000 por mês")).toEqual(
      expect.arrayContaining(["20%", "R$ 5.000"]),
    );
    expect(extractMetrics("Trabalhei em equipe")).toEqual([]);
  });
});

describe("entrevista STAR determinística", () => {
  it("monta histórias só com evidências reais e lacunas explícitas", () => {
    const plan = buildInterviewPlan(content, job);
    expect(plan.stories.length).toBe(2);
    expect(plan.stories[0]!.evidencias).toContain(content.experiences[0]!.bullets[0]);
    expect(plan.stories[1]!.lacunas.some((l) => l.includes("sem número"))).toBe(true);
    expect(plan.studyTopics).toContain("Java");
    expect(plan.schedule).toHaveLength(3);
    expect(plan.note).toContain("sem áudio");
    // Determinístico: mesma entrada, mesmo plano
    expect(buildInterviewPlan(content, job)).toEqual(plan);
  });
});
