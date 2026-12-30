import { describe, expect, it } from "vitest";
import {
  buildRobotsTxt,
  buildSitemapXml,
  filterPublicJobs,
  isPubliclyListable,
  jobIdFromSlug,
  jobPostingJsonLd,
  publicJobSlug,
  type PublicJob,
} from "@/lib/public-portal";
import { estimateCommute, haversineKm } from "@/lib/commute";
import {
  canTransitionReport,
  isDuplicateReport,
  moderationPriority,
  sortModerationQueue,
  validateReport,
  type JobReport,
} from "@/lib/moderation";
import {
  addNotification,
  DEFAULT_NOTIFICATION_PREFERENCES,
  isInQuietHours,
  shouldNotify,
  unreadCount,
} from "@/lib/notifications";
import {
  badgesFor,
  computePoints,
  isValidReferralCode,
  levelForPoints,
  referralCodeFor,
  referralRewardEligibility,
} from "@/lib/gamification";
import {
  EMPTY_RECRUIT_WORKSPACE,
  canRecruit,
  isValidOrgSlug,
  publishBlockers,
} from "@/lib/recruit";
import {
  addBillingCycle,
  extractBillingContext,
  idempotencyDecision,
  mapStripeSubscriptionStatus,
  missingCheckoutConfig,
  retryDelayMs,
  subscriptionPeriod,
} from "@/lib/billing-webhook";
import { aggregateAiUsage, aggregateRevenueCents } from "@/lib/admin-metrics";
import { isCacheableRequest } from "@/lib/pwa";

const job = (over: Partial<PublicJob> = {}): PublicJob => ({
  id: "abc-123",
  companyId: "co-x",
  companyName: "Empresa X",
  title: "Desenvolvedor Júnior",
  area: "Tecnologia",
  description: "Vaga real de teste.",
  responsibilities: [],
  requirements: [],
  desirableRequirements: [],
  keywords: ["React"],
  location: "São Paulo, SP",
  workModel: "Híbrido",
  seniority: "Júnior",
  minYears: 0,
  publishedAt: "2026-12-20",
  availabilityStatus: "active",
  ...over,
});

describe("portal público /vagas", () => {
  it("slug estável com id e volta", () => {
    const slug = publicJobSlug(job());
    expect(slug).toBe("desenvolvedor-junior-empresa-x--abc-123");
    expect(jobIdFromSlug(slug)).toBe("abc-123");
  });
  it("exclui demo, expirada, pausada e alto risco de golpe", () => {
    expect(isPubliclyListable(job())).toBe(true);
    expect(isPubliclyListable(job({ isDemo: true }))).toBe(false);
    expect(isPubliclyListable(job({ availabilityStatus: "paused" }))).toBe(false);
    expect(isPubliclyListable(job({ scamRiskLevel: "high" }))).toBe(false);
    expect(isPubliclyListable(job({ expiresAt: "2020-01-01" }))).toBe(false);
  });
  it("filtra e ordena deterministicamente", () => {
    const out = filterPublicJobs(
      [job(), job({ id: "b", title: "Analista", workModel: "Remoto" })],
      { query: "react" },
    );
    expect(out.map((j) => j.id)).toEqual(["abc-123", "b"]);
    expect(filterPublicJobs([job()], { workModel: "Remoto" })).toHaveLength(0);
  });
  it("JSON-LD sem salário inventado; com salário real quando informado", () => {
    expect(jobPostingJsonLd(job(), "https://matchfy.example")).not.toHaveProperty("baseSalary");
    const ld = jobPostingJsonLd(
      job({ salaryMin: 3000, salaryMax: 4000 }),
      "https://matchfy.example",
    );
    expect(ld["baseSalary"]).toMatchObject({ currency: "BRL" });
  });
  it("sitemap só com públicas e robots bloqueia privadas", () => {
    const xml = buildSitemapXml("https://matchfy.example", [
      job(),
      job({ id: "demo", isDemo: true }),
    ]);
    expect(xml).toContain("/vagas/desenvolvedor-junior-empresa-x--abc-123");
    expect(xml).not.toContain("--demo");
    const robots = buildRobotsTxt("https://matchfy.example");
    expect(robots).toContain("Disallow: /dashboard");
    expect(robots).toContain("Sitemap: https://matchfy.example/sitemap.xml");
  });
});

describe("commute determinístico", () => {
  it("haversine e estimativa de transporte público", () => {
    expect(haversineKm({ lat: -23.55, lng: -46.63 }, { lat: -23.55, lng: -46.63 })).toBe(0);
    const est = estimateCommute({
      oneWayKm: 10,
      mode: "transit",
      daysPerWeek: 5,
      farePerTripBRL: 5,
    });
    expect(est.oneWayMinutes).toBe(30);
    expect(est.dailyCostBRL).toBe(10);
    expect(est.monthlyCostBRL).toBeCloseTo(216.67, 1);
    expect(est.classification).toBe("moderado");
  });
  it("remoto zera custo/tempo e veículo usa consumo informado", () => {
    expect(estimateCommute({ oneWayKm: 30, mode: "car", daysPerWeek: 0 }).monthlyCostBRL).toBe(0);
    const car = estimateCommute({
      oneWayKm: 15,
      mode: "car",
      daysPerWeek: 5,
      fuelKmPerLiter: 10,
      fuelPriceBRL: 6,
      monthlySalaryBRL: 3000,
    });
    expect(car.dailyCostBRL).toBe(18);
    expect(car.costPercentOfSalary).toBeGreaterThan(0);
  });
});

describe("antifraude/moderação", () => {
  const report = (over: Partial<JobReport> = {}): JobReport => ({
    id: "r1",
    jobId: "j1",
    jobTitle: "Vaga",
    companyName: "X",
    reason: "scam_payment",
    details: "Pediu taxa de cadastro via Pix.",
    reporterId: "u1",
    status: "open",
    createdAt: "2026-12-30T10:00:00.000Z",
    ...over,
  });
  it("valida, deduplica e prioriza golpe acima de expirada", () => {
    expect(validateReport({ reason: "scam_payment", details: "curto" }).ok).toBe(false);
    expect(
      validateReport({ reason: "scam_payment", details: "pediu pagamento antecipado" }).ok,
    ).toBe(true);
    expect(isDuplicateReport(report({ id: "r2" }), [report()])).toBe(true);
    const queue = sortModerationQueue([
      report({ id: "r3", reason: "expired", jobId: "j2" }),
      report(),
    ]);
    expect(queue[0]?.id).toBe("r1");
    expect(moderationPriority(report(), [report()])).toBe(50);
    expect(canTransitionReport("open", "actioned")).toBe(true);
    expect(canTransitionReport("actioned", "open")).toBe(false);
  });
});

describe("notificações", () => {
  it("quiet hours, billing fora do silêncio e dedupe", () => {
    const prefs = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      quietHours: { start: "22:00", end: "07:00" },
    };
    const night = new Date(2026, 11, 30, 23, 0);
    expect(isInQuietHours(prefs, night)).toBe(true);
    expect(shouldNotify(prefs, "job_alerts", "email", night)).toBe(false);
    expect(shouldNotify(prefs, "billing", "email", night)).toBe(true);
    expect(shouldNotify(prefs, "marketing", "in_app", night)).toBe(false);
    const n = {
      id: "1",
      category: "job_alerts" as const,
      title: "Nova vaga",
      body: "",
      createdAt: "2026-12-30T10:00:00Z",
      readAt: null,
      dedupeKey: "a:j1",
    };
    const list = addNotification(addNotification([], n), { ...n, id: "2" });
    expect(list).toHaveLength(1);
    expect(unreadCount(list)).toBe(1);
  });
});

describe("gamificação/referral sem campanha", () => {
  it("pontos/nível/badges só de contadores reais", () => {
    const c = {
      profileCompletePercent: 100,
      resumesCreated: 1,
      applicationsSent: 5,
      interviewsCompleted: 1,
      jobsSaved: 2,
      jobAlertsCreated: 1,
    };
    expect(computePoints(c)).toBe(320);
    expect(levelForPoints(320).level).toBe(2);
    expect(badgesFor(c).every((b) => b.earned)).toBe(true);
    expect(
      computePoints({
        ...c,
        profileCompletePercent: 0,
        resumesCreated: 0,
        applicationsSent: 0,
        interviewsCompleted: 0,
        jobsSaved: 0,
        jobAlertsCreated: 0,
      }),
    ).toBe(0);
  });
  it("código determinístico, válido e sem recompensa ativa", () => {
    expect(referralCodeFor("user-1")).toBe(referralCodeFor("user-1"));
    expect(isValidReferralCode(referralCodeFor("user-1"))).toBe(true);
    expect(referralRewardEligibility().eligible).toBe(false);
  });
});

describe("recrutador local-first não ativado", () => {
  it("permissões, slug e bloqueios de publicação", () => {
    expect(canRecruit("viewer", "jobs:publish")).toBe(false);
    expect(canRecruit("owner", "jobs:publish")).toBe(true);
    expect(isValidOrgSlug("empresa-x")).toBe(true);
    expect(isValidOrgSlug("-empresa")).toBe(false);
    expect(publishBlockers(EMPTY_RECRUIT_WORKSPACE).join(" ")).toMatch(/não ativado/);
  });
});

describe("billing webhook", () => {
  it("extrai contexto e usa datas reais do Stripe", () => {
    const event = {
      id: "evt_1",
      type: "invoice.paid",
      created: 1767225600,
      data: {
        object: {
          subscription: "sub_1",
          customer: "cus_1",
          metadata: { user_id: "u1", plan: "pro", billing_cycle: "yearly" },
          lines: { data: [{ period: { start: 1767225600, end: 1798761600 } }] },
        },
      },
    };
    expect(extractBillingContext(event)).toMatchObject({
      userId: "u1",
      plan: "pro",
      billingCycle: "yearly",
      providerSubscriptionId: "sub_1",
    });
    expect(subscriptionPeriod(event, "yearly").source).toBe("stripe");
  });
  it("ciclo de calendário e idempotência/reprocessamento", () => {
    expect(addBillingCycle("2026-01-31T00:00:00.000Z", "monthly")).toBe("2026-02-28T00:00:00.000Z");
    expect(addBillingCycle("2024-02-29T00:00:00.000Z", "yearly")).toBe("2025-02-28T00:00:00.000Z");
    expect(idempotencyDecision(null)).toBe("process");
    expect(idempotencyDecision({ status: "processed" })).toBe("duplicate");
    expect(idempotencyDecision({ status: "failed" })).toBe("reprocess");
    expect(
      idempotencyDecision({ status: "processing", processed_at: new Date().toISOString() }),
    ).toBe("duplicate");
    expect(
      idempotencyDecision({ status: "processing", processed_at: "2020-01-01T00:00:00Z" }),
    ).toBe("reprocess");
    expect(retryDelayMs(0)).toBe(30_000);
    expect(mapStripeSubscriptionStatus("incomplete")).toBe("suspended");
  });
  it("checkout exige credenciais + preço configurado (só nomes)", () => {
    expect(missingCheckoutConfig({}, "pro", "monthly")).toEqual([
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
      "STRIPE_PRICE_PRO_MONTHLY",
    ]);
    expect(
      missingCheckoutConfig(
        { STRIPE_SECRET_KEY: "x", STRIPE_WEBHOOK_SECRET: "y", STRIPE_PRICE_PRO_MONTHLY: "price_x" },
        "pro",
        "monthly",
      ),
    ).toEqual([]);
  });
});

describe("admin metrics reais/empty", () => {
  it("vazio explícito e agregação real", () => {
    expect(aggregateAiUsage([]).hasData).toBe(false);
    const m = aggregateAiUsage([
      {
        endpoint: "/api/copilot",
        input_tokens: 10,
        output_tokens: 5,
        estimated_cost_usd: 0.01,
        status: "ok",
        created_at: "2026-12-30T10:00:00Z",
      },
      {
        endpoint: "/api/copilot",
        input_tokens: 0,
        output_tokens: 0,
        estimated_cost_usd: 0,
        status: "error",
        created_at: "2026-12-30T11:00:00Z",
      },
    ]);
    expect(m).toMatchObject({ calls: 2, errors: 1, errorRatePercent: 50, costUsd: 0.01 });
    expect(
      aggregateRevenueCents([
        { amount_cents: 1000, status: "paid" },
        { amount_cents: 500, status: "pending" },
      ]),
    ).toBe(1000);
  });
});

describe("PWA cache seguro", () => {
  it("nunca cacheia privado/api/auth", () => {
    const base = "https://matchfy.example";
    expect(isCacheableRequest(new URL(`${base}/assets/app.js`))).toBe(true);
    expect(isCacheableRequest(new URL(`${base}/dashboard`))).toBe(false);
    expect(isCacheableRequest(new URL(`${base}/api/health`))).toBe(false);
    expect(isCacheableRequest(new URL(`${base}/assets/app.js`), "POST")).toBe(false);
    expect(isCacheableRequest(new URL(`${base}/assets/app.js`), "GET", true)).toBe(false);
  });
});
