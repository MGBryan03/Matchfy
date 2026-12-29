import { describe, expect, it } from "vitest";
import { applicationColumns, boardStatus, applicationMetrics, salaryValid } from "./stage5";
import { planHasFeature } from "./plans";
import type { Application } from "./types";
describe("Etapa 5", () => {
  for (const feature of [
    "COMPANY_INTELLIGENCE",
    "SALARY_INTELLIGENCE",
    "SMART_APPLICATION",
  ] as const)
    it(`${feature} exclusivo Pro`, () => {
      expect(planHasFeature("free", feature)).toBe(false);
      expect(planHasFeature("premium", feature)).toBe(false);
      expect(planHasFeature("pro", feature)).toBe(true);
    });
  it("oito etapas preservam candidaturas anteriores", () => {
    expect([...applicationColumns]).toEqual([
      "Interessado",
      "Currículo enviado",
      "Em análise",
      "Entrevista",
      "Etapa técnica",
      "Oferta",
      "Aprovado",
      "Recusado",
    ]);
    expect(boardStatus("Candidatado")).toBe("Currículo enviado");
    expect(boardStatus("Processo seletivo")).toBe("Etapa técnica");
  });
  it("métricas usam enviadas e respostas registradas", () => {
    const apps: Application[] = [
      {
        id: "a",
        jobId: "j",
        status: "Entrevista",
        appliedAt: "2026-01-01",
        responseAt: "2026-01-03",
        notes: "",
        score: 80,
      },
      { id: "b", jobId: "k", status: "Candidatado", appliedAt: "2026-01-01", notes: "", score: 40 },
      { id: "c", jobId: "x", status: "Interessado", appliedAt: "", notes: "", score: 90 },
    ];
    const m = applicationMetrics(apps, []);
    expect(m.submitted).toBe(2);
    expect(m.interviewRate).toBe(50);
    expect(m.responseRate).toBe(50);
    expect(m.averageDays).toBe(2);
  });
  it("sem resposta não inventa prazo", () =>
    expect(applicationMetrics([], []).averageDays).toBeNull());
  it("treino simulado não conta como entrevista com empresa", () => {
    const app: Application = { id: "a", jobId: "j", status: "Currículo enviado", appliedAt: "2026-01-01", notes: "", score: 80, interviewId: "simulation" };
    expect(applicationMetrics([app], []).interviews).toBe(0);
  });
  it("faixa estimada válida não admite valores invertidos", () => {
    const r = {
      min: 3000,
      max: 5000,
      ask: 4500,
      positioning: "",
      negotiation: [],
      answer: "",
      rationale: "",
    };
    expect(salaryValid(r)).toBe(true);
    expect(salaryValid({ ...r, max: 2000 })).toBe(false);
    expect(salaryValid({ ...r, ask: 7000 })).toBe(false);
  });
});
