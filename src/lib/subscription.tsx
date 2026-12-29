import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/store";
import {
  PLANS,
  isUnlimited,
  limitFor,
  planHasFeature,
  type Feature,
  type LimitKey,
  type PlanCode,
} from "@/lib/plans";
import { resolveEffectivePlan } from "@/lib/security";
import { UpgradeDialog } from "@/components/upgrade-dialog";

export interface SubscriptionInfo {
  plan: PlanCode;
  billingCycle: "monthly" | "yearly";
  status: string;
  currentPeriodEnd: string | null;
}

type UsageMap = Record<LimitKey, number>;

const emptyUsage: UsageMap = {
  analyses: 0,
  resumes: 0,
  interviews: 0,
  copilot_messages: 0,
};

interface SubscriptionContextValue {
  loading: boolean;
  error: string | null;
  subscription: SubscriptionInfo;
  usage: UsageMap;
  reload: () => Promise<void>;
  can: (feature: Feature) => boolean;
  limit: (key: LimitKey) => number;
  remaining: (key: LimitKey) => number;
  /** Registra 1 uso. Retorna false quando o limite do plano foi atingido. */
  consume: (key: LimitKey, metadata?: Record<string, unknown>) => Promise<boolean>;
  /** Abre o modal Premium para a funcionalidade indicada. */
  promptUpgrade: (feature: Feature) => void;
  /** Verifica o acesso e, se faltar plano, abre o modal Premium. */
  requireFeature: (feature: Feature) => boolean;
  /** Plano efetivo considerando status e expiração. */
  effectivePlan: PlanCode;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

function periodStart(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

const defaultSubscription: SubscriptionInfo = {
  plan: "free",
  billingCycle: "monthly",
  status: "active",
  currentPeriodEnd: null,
};

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { state } = useApp();
  const userId = state.account?.id ?? null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionInfo>(defaultSubscription);
  const [usage, setUsage] = useState<UsageMap>(emptyUsage);
  const [upgradeFeature, setUpgradeFeature] = useState<Feature | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setSubscription(defaultSubscription);
      setUsage(emptyUsage);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const [subRes, usageRes] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("plan, billing_cycle, status, current_period_end")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("usage_limits")
        .select("feature, used")
        .eq("user_id", userId)
        .eq("period_start", periodStart()),
    ]);

    if (subRes.error) setError(subRes.error.message);

    if (subRes.data) {
      setSubscription({
        plan: (subRes.data.plan as PlanCode) ?? "free",
        billingCycle: subRes.data.billing_cycle === "yearly" ? "yearly" : "monthly",
        status: subRes.data.status ?? "active",
        currentPeriodEnd: subRes.data.current_period_end ?? null,
      });
    } else {
      setSubscription(defaultSubscription);
      await supabase.rpc("ensure_free_subscription");
    }

    const next: UsageMap = { ...emptyUsage };
    for (const row of usageRes.data ?? []) {
      const key = row.feature as LimitKey;
      if (key in next) next[key] = row.used ?? 0;
    }
    setUsage(next);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const effectivePlan = useMemo(
    () =>
      resolveEffectivePlan({
        plan: subscription.plan,
        status: subscription.status,
        currentPeriodEnd: subscription.currentPeriodEnd,
      }),
    [subscription],
  );
  const plan = effectivePlan;

  // Currículos salvos são contados pelo estado real, não por contador.
  const effectiveUsage = useMemo<UsageMap>(
    () => ({ ...usage, resumes: state.resumes.length }),
    [usage, state.resumes.length],
  );

  const can = useCallback((feature: Feature) => planHasFeature(plan, feature), [plan]);
  const limit = useCallback((key: LimitKey) => limitFor(plan, key), [plan]);

  const remaining = useCallback(
    (key: LimitKey) => {
      const max = limitFor(plan, key);
      if (isUnlimited(max)) return Number.POSITIVE_INFINITY;
      return Math.max(0, max - (effectiveUsage[key] ?? 0));
    },
    [plan, effectiveUsage],
  );

  const consume = useCallback<SubscriptionContextValue["consume"]>(
    async (key, metadata) => {
      const max = limitFor(plan, key);
      const used = effectiveUsage[key] ?? 0;
      if (!isUnlimited(max) && used >= max) return false;
      if (!userId) return true;
      const { data, error: rpcError } = await supabase.rpc("consume_feature_quota", {
        _feature: key,
        _amount: 1,
        _metadata: (metadata ?? {}) as never,
      });
      if (rpcError) {
        setError(rpcError.message);
        return false;
      }
      const res = data as { allowed?: boolean; used?: number } | null;
      if (!res?.allowed) return false;
      setUsage((prev) => ({ ...prev, [key]: typeof res.used === "number" ? res.used : (prev[key] ?? 0) + 1 }));
      return true;
    },
    [plan, effectiveUsage, userId],
  );

  const promptUpgrade = useCallback((feature: Feature) => setUpgradeFeature(feature), []);

  const requireFeature = useCallback(
    (feature: Feature) => {
      if (planHasFeature(plan, feature)) return true;
      setUpgradeFeature(feature);
      return false;
    },
    [plan],
  );

  const value = useMemo<SubscriptionContextValue>(
    () => ({
      loading,
      error,
      subscription,
      effectivePlan,
      usage: effectiveUsage,
      reload: load,
      can,
      limit,
      remaining,
      consume,
      promptUpgrade,
      requireFeature,
    }),
    [
      loading,
      error,
      subscription,
      effectivePlan,
      effectiveUsage,
      load,
      can,
      limit,
      remaining,
      consume,
      promptUpgrade,
      requireFeature,
    ],
  );

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
      <UpgradeDialog
        feature={upgradeFeature}
        currentPlan={plan}
        onOpenChange={(open) => {
          if (!open) setUpgradeFeature(null);
        }}
      />
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error("useSubscription precisa estar dentro de SubscriptionProvider");
  }
  return ctx;
}

export function planName(plan: PlanCode): string {
  return PLANS[plan]?.name ?? "Free";
}
