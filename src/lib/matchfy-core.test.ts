import { beforeEach, describe, expect, it } from "vitest";
import {
  calculateMatch,
  clearMatchCache,
  getMatchCacheStats,
  matchCacheKey,
  rankJobs,
  DEFAULT_MATCH_WEIGHTS,
} from "@/services/matching";
import { demoJobsEnabled, normalizeServerJobSearchParams } from "@/lib/jobs";
import {
  applicationMetrics,
  applicationSubmissionLabel,
  applicationSubmissionState,
  isApplicationSubmitted,
  isDemoJob,
} from "@/lib/stage5";
import { PLANS, PLAN_ORDER, limitFor } from "@/lib/plans";
import { isAiConsentGranted, minimizeForAi } from "@/lib/ai-privacy";
import { parseRecoveryLink, validateNewPassword } from "@/lib/auth-recovery";
import type { Application, Job, Profile } from "@/lib/types";

const profile: Profile = {
  personal: {
    fullName: "Pessoa Teste",
    headline: "",
    email: "teste@example.com",
    phone: "",
    city: "São Paulo",
    state: "SP",
    country: "Brasil",
    linkedin: "",
    portfolio: "",
    github: "",
  },
  experiences: [
    {
      id: "e1",
      company: "Empresa",
      role: "Desenvolvedor Backend",
      location: "",
      startDate: "2021-01",
      endDate: "",
      current: true,
      description: "APIs Node.js",
      responsibilities: "",
      achievements: "",
    },
  ],
  education: [],
  skills: [{ id: "s1", name: "Node.js", category: "Tecnologia", level: "Avançado" }],
  certifications: [],
  languages: [],
  goal: {
    targetRole: "Desenvolvedor Backend",
    area: "Tecnologia",
    seniority: "Pleno",
    workModel: "Remoto",
    preferredLocation: "",
    salaryExpectation: "",
    bio: "",
    yearsOfExperience: 4,
  },
  onboardingCompleted: true,
};

const job: Job = {
  id: "j1",
  companyId: "c1",
  title: "Desenvolvedor Backend",
  area: "Tecnologia",
  description: "Backend com PostgreSQL",
  responsibilities: [],
  requirements: ["PostgreSQL"],
  desirableRequirements: [],
  keywords: ["PostgreSQL"],
  location: "Remoto",
  workModel: "Remoto",
  seniority: "Pleno",
  minYears: 3,
  publishedAt: "2026-12-01",
};

beforeEach(() => clearMatchCache());

describe("matching cache — chave completa, TTL, limite, versionamento", () => {
  it("PostgreSQL na descrição da experiência recalcula: 60 -> 96 (sem cache velho)", () => {
    const before = calculateMatch(profile, job);
    expect(before.score).toBe(60);
    expect(before.missing).toContain("PostgreSQL");

    const updated: Profile = {
      ...profile,
      experiences: profile.experiences.map((e) => ({
        ...e,
        description: "APIs Node.js com PostgreSQL em produção",
      })),
    };
    const after = calculateMatch(updated, job);
    expect(after.score).toBe(96);
    expect(after.matched).toContain("PostgreSQL");
    expect(matchCacheKey(updated, job)).not.toBe(matchCacheKey(profile, job));
  });

  it("chave muda com descrição da vaga, pesos e não expõe texto pessoal", () => {
    const key = matchCacheKey(profile, job);
    expect(key).not.toContain("teste@example.com");
    expect(key).not.toContain("PostgreSQL");
    expect(matchCacheKey(profile, { ...job, description: "Outra descrição" })).not.toBe(key);
    expect(matchCacheKey(profile, job, { ...DEFAULT_MATCH_WEIGHTS, required: 0.5 })).not.toBe(key);
    expect(key.startsWith(`${calculateMatch(profile, job).algorithmVersion}:`)).toBe(true);
  });

  it("TTL expira e limite LRU não limpa o cache inteiro", () => {
    calculateMatch(profile, job, DEFAULT_MATCH_WEIGHTS, { now: 1_000, ttlMs: 100 });
    expect(getMatchCacheStats(1_050).size).toBe(1);
    expect(getMatchCacheStats(1_101).size).toBe(0);

    clearMatchCache();
    for (let i = 0; i < 5; i++) {
      calculateMatch(profile, { ...job, id: `j${i}` }, DEFAULT_MATCH_WEIGHTS, {
        now: 2_000 + i,
        maxEntries: 3,
      });
    }
    expect(getMatchCacheStats(2_010).size).toBe(3);
  });

  it("resultado em cache é isolado de mutação do chamador", () => {
    const first = calculateMatch(profile, job);
    first.matched.push("INJETADO");
    first.score = 1;
    const second = calculateMatch(profile, job);
    expect(second.score).toBe(60);
    expect(second.matched).not.toContain("INJETADO");
  });

  it("rankJobs sem lista não usa catálogo demo", () => {
    expect(rankJobs(profile)).toEqual([]);
  });
});

describe("demo jobs", () => {
  it("demo só com opt-in explícito em desenvolvimento", () => {
    expect(demoJobsEnabled({ DEV: true, PROD: false, VITE_MATCHFY_DEMO_JOBS: "true" })).toBe(true);
    expect(demoJobsEnabled({ DEV: true, PROD: false })).toBe(false);
    expect(demoJobsEnabled({ DEV: false, PROD: true, VITE_MATCHFY_DEMO_JOBS: "true" })).toBe(false);
    expect(demoJobsEnabled({})).toBe(false);
  });

  it("identifica vaga demo por flag, status ou fonte seed", () => {
    expect(isDemoJob({ isDemo: true })).toBe(true);
    expect(isDemoJob({ availabilityStatus: "demo" })).toBe(true);
    expect(isDemoJob({ source: "seed" })).toBe(true);
    expect(isDemoJob({ source: "gupy", availabilityStatus: "active" })).toBe(false);
    expect(isDemoJob(undefined)).toBe(false);
  });
});

describe("busca server-side", () => {
  it("normaliza query/filtros e clampa paginação", () => {
    const normalized = normalizeServerJobSearchParams({
      query: "  desenvolvedor   backend  ",
      workModel: "Remoto",
      seniority: "all",
      page: 0,
      pageSize: 500,
    });
    expect(normalized.query).toBe("desenvolvedor backend");
    expect(normalized.workModel).toBe("Remoto");
    expect(normalized.seniority).toBe("all");
    expect(normalized.page).toBe(1);
    expect(normalized.pageSize).toBe(50);
    expect(normalized.from).toBe(0);
    expect(normalized.to).toBe(49);
  });
});

describe("semântica de candidatura", () => {
  const base: Application = {
    id: "a1",
    jobId: "j1",
    status: "Interessado",
    appliedAt: "",
    notes: "",
    score: 80,
  };

  it("distingue salva, redirecionada, confirmada manual e interna sem afirmar envio", () => {
    expect(applicationSubmissionState({ ...base, submissionState: "saved" })).toBe("saved");
    expect(applicationSubmissionLabel({ ...base, submissionState: "redirected" })).toMatch(
      /não confirmado/,
    );
    expect(isApplicationSubmitted({ ...base, submissionState: "saved" })).toBe(false);
    expect(
      isApplicationSubmitted({ ...base, submissionState: "redirected", appliedAt: "2026-12-01" }),
    ).toBe(false);
    expect(
      isApplicationSubmitted({
        ...base,
        status: "Currículo enviado",
        submissionState: "confirmed_manual",
        appliedAt: "2026-12-01",
      }),
    ).toBe(true);
    expect(
      isApplicationSubmitted({
        ...base,
        status: "Currículo enviado",
        submissionState: "internal",
        appliedAt: "2026-12-01",
      }),
    ).toBe(true);
  });

  it("métricas só contam envio confirmado", () => {
    const apps: Application[] = [
      { ...base, id: "1", submissionState: "saved" },
      { ...base, id: "2", submissionState: "redirected", appliedAt: "2026-12-01" },
      {
        ...base,
        id: "3",
        status: "Entrevista",
        submissionState: "confirmed_manual",
        appliedAt: "2026-12-01",
        responseAt: "2026-12-03",
      },
    ];
    const metrics = applicationMetrics(apps, []);
    expect(metrics.total).toBe(3);
    expect(metrics.submitted).toBe(1);
    expect(metrics.responseRate).toBe(100);
  });
});

describe("planos com limites finitos", () => {
  it("nenhum plano é ilimitado e Pro alinha com os tetos do servidor", () => {
    for (const code of PLAN_ORDER) {
      for (const value of Object.values(PLANS[code].limits)) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }
    }
    expect(limitFor("pro", "analyses")).toBe(2000);
    expect(limitFor("pro", "interviews")).toBe(200);
    expect(limitFor("pro", "copilot_messages")).toBe(3000);
    expect(PLANS.pro.highlights.join(" ")).not.toMatch(/ilimitad/i);
  });
});

describe("privacidade de IA — opt-in fail-closed e minimização", () => {
  it("só true explícito autoriza", () => {
    expect(isAiConsentGranted({ ai_processing_consent: true })).toBe(true);
    expect(isAiConsentGranted({ ai_processing_consent: false })).toBe(false);
    expect(isAiConsentGranted({ ai_processing_consent: null })).toBe(false);
    expect(isAiConsentGranted(null)).toBe(false);
    expect(isAiConsentGranted(undefined)).toBe(false);
  });

  it("minimização remove contato/nome completo e mantém competências", () => {
    const minimized = minimizeForAi({
      personal: { fullName: "Pessoa", email: "a@b.com", phone: "119999", city: "São Paulo" },
      skills: [{ name: "PostgreSQL", level: "Avançado" }],
    }) as { personal: Record<string, unknown>; skills: { name: string }[] };
    expect(minimized.personal).toEqual({ city: "São Paulo" });
    expect(minimized.skills[0]?.name).toBe("PostgreSQL");
  });
});

describe("recuperação de senha", () => {
  it("detecta link expirado, recovery e desconhecido", () => {
    expect(parseRecoveryLink("#error=access_denied&error_code=otp_expired").kind).toBe("error");
    expect(parseRecoveryLink("#access_token=x&type=recovery").kind).toBe("recovery");
    expect(parseRecoveryLink("", "?code=abc").kind).toBe("recovery");
    expect(parseRecoveryLink("").kind).toBe("unknown");
  });

  it("valida força e confirmação da nova senha", () => {
    expect(validateNewPassword("curta", "curta")).toMatch(/8 caracteres/);
    expect(validateNewPassword("senhafraca1", "senhafraca1")).toMatch(/maiúsculas/);
    expect(validateNewPassword("SenhaForte1", "OutraSenha1")).toMatch(/não confere/);
    expect(validateNewPassword("SenhaForte1", "SenhaForte1")).toBeNull();
  });
});
