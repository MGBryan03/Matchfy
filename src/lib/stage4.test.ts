import { describe, expect, it } from "vitest";
import {
  alertQualifies,
  emptyHunterFilters,
  hunterVisibleCount,
  interviewQuestions,
  jobFits,
} from "./stage4";
import { limitFor } from "./plans";
import type { Job } from "./types";

const job: Job = {
  id: "test",
  companyId: "test",
  title: "Analista financeiro",
  area: "Finanças",
  description: "Banco com Excel e atendimento",
  responsibilities: [],
  requirements: ["Excel"],
  desirableRequirements: [],
  keywords: ["Excel"],
  location: "São Paulo",
  workModel: "Híbrido",
  seniority: "Pleno",
  minYears: 2,
  salaryMin: 3000,
  salaryMax: 5000,
  publishedAt: "2026-11-01",
};
describe("Regras da Etapa 4", () => {
  it("Free oferece entrevista limitada", () => {
    expect(interviewQuestions("free")).toBe(3);
    expect(limitFor("free", "interviews")).toBe(1);
  });
  it("Premium conserva o limite existente", () => {
    expect(limitFor("premium", "interviews")).toBe(20);
  });
  it("Pro tem limite finito ampliado de entrevistas", () => {
    expect(limitFor("pro", "interviews")).toBe(200);
    expect(hunterVisibleCount("pro", 700)).toBe(700);
  });
  it("Free mostra só 5 vagas", () => {
    expect(hunterVisibleCount("free", 30)).toBe(5);
  });
  it("alerta exige mais de X%, não igualdade", () => {
    expect(alertQualifies(75, 75)).toBe(false);
    expect(alertQualifies(76, 75)).toBe(true);
  });
  it("filtra cargo, senioridade e localização em qualquer área", () => {
    expect(
      jobFits(job, {
        ...emptyHunterFilters,
        role: "financeiro",
        seniority: "Pleno",
        location: "sao paulo",
      }),
    ).toBe(true);
    expect(jobFits(job, { ...emptyHunterFilters, seniority: "Júnior" })).toBe(false);
  });
  it("filtra modalidade", () => {
    expect(jobFits(job, { ...emptyHunterFilters, models: ["Remoto"] })).toBe(false);
    expect(jobFits(job, { ...emptyHunterFilters, models: ["Híbrido"] })).toBe(true);
  });
  it("salário desconhecido não satisfaz mínimo informado", () => {
    expect(
      jobFits(
        { ...job, salaryMin: undefined, salaryMax: undefined },
        { ...emptyHunterFilters, salary: "3000" },
      ),
    ).toBe(false);
    expect(jobFits(job, { ...emptyHunterFilters, salary: "5001" })).toBe(false);
  });
  it("filtra competências e tipo de empresa", () => {
    expect(
      jobFits(job, { ...emptyHunterFilters, skills: "Excel, atendimento", companyType: "banco" }),
    ).toBe(true);
    expect(jobFits(job, { ...emptyHunterFilters, skills: "Python" })).toBe(false);
  });
});
