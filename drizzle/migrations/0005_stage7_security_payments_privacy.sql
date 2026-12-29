-- 1. Idempotency key on usage_history
ALTER TABLE public.usage_history
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS usage_history_user_idempotency_idx
  ON public.usage_history (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- 2. Harden RLS on subscriptions, usage_limits, usage_history (read-only for owner; writes via SECURITY DEFINER / service_role)
DROP POLICY IF EXISTS subscriptions_owner ON public.subscriptions;
DROP POLICY IF EXISTS subscriptions_select_own ON public.subscriptions;
CREATE POLICY subscriptions_select_own
  ON public.subscriptions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS usage_limits_owner ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_select_own ON public.usage_limits;
CREATE POLICY usage_limits_select_own
  ON public.usage_limits FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS usage_history_owner ON public.usage_history;
DROP POLICY IF EXISTS usage_history_select_own ON public.usage_history;
CREATE POLICY usage_history_select_own
  ON public.usage_history FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- 3. Official server-side effective plan function (treats expired/canceled/past_due/suspended as free)
CREATE OR REPLACE FUNCTION public.effective_user_plan(_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT CASE
        WHEN s.status = 'active'
          AND (s.current_period_end IS NULL OR s.current_period_end > now())
          AND s.plan IN ('free', 'premium', 'pro')
        THEN s.plan
        ELSE 'free'
      END
      FROM public.subscriptions s
      WHERE s.user_id = _user_id
      LIMIT 1
    ),
    'free'
  );
$$;

GRANT EXECUTE ON FUNCTION public.effective_user_plan(UUID) TO authenticated, service_role;

-- Update existing Stage 4 / Stage 5 plan helpers to use effective_user_plan
CREATE OR REPLACE FUNCTION public.stage4_plan(uid UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.effective_user_plan(uid);
$$;

CREATE OR REPLACE FUNCTION public.stage5_is_pro()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.effective_user_plan(auth.uid()) = 'pro';
$$;

-- 4. Safe Free subscription initializer for authenticated user
CREATE OR REPLACE FUNCTION public.ensure_free_subscription()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;
  INSERT INTO public.subscriptions (user_id, plan, billing_cycle, status)
  VALUES (uid, 'free', 'monthly', 'active')
  ON CONFLICT (user_id) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ensure_free_subscription() TO authenticated, service_role;

-- 5. Atomic quota reservation & consumption with idempotency
CREATE OR REPLACE FUNCTION public.consume_feature_quota(
  _feature TEXT,
  _amount INTEGER DEFAULT 1,
  _idempotency_key TEXT DEFAULT NULL,
  _metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  v_plan TEXT;
  v_period DATE := (date_trunc('month', now() AT TIME ZONE 'UTC'))::date;
  v_limit INTEGER;
  v_used INTEGER;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'unauthenticated');
  END IF;
  IF _amount IS NULL OR _amount < 1 OR _amount > 10 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'invalid_amount');
  END IF;

  -- Idempotency check
  IF _idempotency_key IS NOT NULL AND length(_idempotency_key) > 0 THEN
    IF EXISTS (
      SELECT 1 FROM public.usage_history
      WHERE user_id = uid AND idempotency_key = _idempotency_key
    ) THEN
      SELECT COALESCE(used, 0) INTO v_used
      FROM public.usage_limits
      WHERE user_id = uid AND feature = _feature AND period_start = v_period;
      RETURN jsonb_build_object('allowed', true, 'idempotent', true, 'used', COALESCE(v_used, 0));
    END IF;
  END IF;

  v_plan := public.effective_user_plan(uid);

  -- Official server-side limits (Pro has fair-use operational caps to prevent abuse)
  v_limit := CASE _feature
    WHEN 'analyses' THEN CASE v_plan WHEN 'pro' THEN 2000 WHEN 'premium' THEN 100 ELSE 5 END
    WHEN 'interviews' THEN CASE v_plan WHEN 'pro' THEN 200 WHEN 'premium' THEN 20 ELSE 1 END
    WHEN 'copilot_messages' THEN CASE v_plan WHEN 'pro' THEN 3000 WHEN 'premium' THEN 300 ELSE 0 END
    WHEN 'translations' THEN CASE v_plan WHEN 'pro' THEN 300 WHEN 'premium' THEN 30 ELSE 0 END
    WHEN 'strategies' THEN CASE v_plan WHEN 'pro' THEN 500 ELSE 0 END
    ELSE 0
  END;

  IF v_limit = 0 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'plan_required', 'plan', v_plan, 'limit', 0, 'used', 0);
  END IF;

  -- Ensure row exists and lock it atomically
  INSERT INTO public.usage_limits (user_id, feature, period_start, used, updated_at)
  VALUES (uid, _feature, v_period, 0, now())
  ON CONFLICT (user_id, feature, period_start) DO NOTHING;

  SELECT used INTO v_used
  FROM public.usage_limits
  WHERE user_id = uid AND feature = _feature AND period_start = v_period
  FOR UPDATE;

  IF v_used + _amount > v_limit THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'quota_exceeded', 'plan', v_plan, 'limit', v_limit, 'used', v_used);
  END IF;

  UPDATE public.usage_limits
  SET used = v_used + _amount, updated_at = now()
  WHERE user_id = uid AND feature = _feature AND period_start = v_period;

  INSERT INTO public.usage_history (user_id, feature, amount, metadata, idempotency_key)
  VALUES (uid, _feature, _amount, COALESCE(_metadata, '{}'::jsonb), _idempotency_key);

  RETURN jsonb_build_object('allowed', true, 'plan', v_plan, 'limit', v_limit, 'used', v_used + _amount);
END;
$$;

GRANT EXECUTE ON FUNCTION public.consume_feature_quota(TEXT, INTEGER, TEXT, JSONB) TO authenticated, service_role;

-- 6. Atomic job sync lease acquisition (fixes race condition & preserves paused state)
CREATE OR REPLACE FUNCTION public.acquire_job_sync_lease(
  _owner TEXT,
  _lease_minutes INTEGER DEFAULT 10
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paused BOOLEAN;
  v_acquired BOOLEAN := false;
BEGIN
  INSERT INTO public.job_sync_state (id, paused)
  VALUES (1, false)
  ON CONFLICT (id) DO NOTHING;

  UPDATE public.job_sync_state
  SET lease_owner = _owner,
      lease_expires_at = now() + make_interval(mins => GREATEST(1, LEAST(_lease_minutes, 60)))
  WHERE id = 1
    AND paused = false
    AND (lease_expires_at IS NULL OR lease_expires_at <= now())
  RETURNING true INTO v_acquired;

  IF v_acquired THEN
    RETURN 'acquired';
  END IF;

  SELECT paused INTO v_paused FROM public.job_sync_state WHERE id = 1;
  IF v_paused THEN
    RETURN 'paused';
  END IF;
  RETURN 'locked';
END;
$$;

GRANT EXECUTE ON FUNCTION public.acquire_job_sync_lease(TEXT, INTEGER) TO service_role;

-- 7. Admin audit logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL,
  target_user_id UUID,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_audit_logs TO authenticated;
GRANT ALL ON public.admin_audit_logs TO service_role;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_audit_logs_admin_read
  ON public.admin_audit_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 8. Security events
CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium',
  endpoint TEXT NOT NULL DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.security_events TO authenticated;
GRANT ALL ON public.security_events TO service_role;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY security_events_admin_read
  ON public.security_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 9. AI usage logs (cost & token monitoring + operational rate window)
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  endpoint TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_usage_logs_user_created_idx
  ON public.ai_usage_logs (user_id, created_at DESC);
GRANT SELECT ON public.ai_usage_logs TO authenticated;
GRANT ALL ON public.ai_usage_logs TO service_role;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ai_usage_logs_read_own_or_admin
  ON public.ai_usage_logs FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

-- 10. Payments & idempotent webhook events (Stripe-ready)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  provider TEXT NOT NULL DEFAULT 'stripe',
  provider_payment_id TEXT UNIQUE,
  provider_invoice_id TEXT,
  plan TEXT NOT NULL DEFAULT 'premium',
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  amount_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'brl',
  payment_method TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payments_read_own_or_admin
  ON public.payments FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE IF NOT EXISTS public.payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'stripe',
  provider_event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'processed',
  payload_summary JSONB NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.payment_events TO authenticated;
GRANT ALL ON public.payment_events TO service_role;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY payment_events_admin_read
  ON public.payment_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 11. LGPD consents & privacy requests
CREATE TABLE IF NOT EXISTS public.user_consents (
  user_id UUID PRIMARY KEY,
  terms_accepted_at TIMESTAMPTZ,
  privacy_accepted_at TIMESTAMPTZ,
  policy_version TEXT NOT NULL DEFAULT '2026-12-01',
  marketing_emails BOOLEAN NOT NULL DEFAULT false,
  product_updates BOOLEAN NOT NULL DEFAULT true,
  ai_processing_consent BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.user_consents TO authenticated;
GRANT ALL ON public.user_consents TO service_role;
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_consents_owner
  ON public.user_consents FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.privacy_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  request_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
GRANT SELECT, INSERT ON public.privacy_requests TO authenticated;
GRANT ALL ON public.privacy_requests TO service_role;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY privacy_requests_owner_read
  ON public.privacy_requests FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY privacy_requests_owner_insert
  ON public.privacy_requests FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
