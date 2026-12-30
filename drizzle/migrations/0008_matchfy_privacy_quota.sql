-- Matchfy fases 09-15: consentimento de IA opt-in e estorno idempotente de cota.
-- Migration aditiva; aplicar somente após homologação. Não altera consentimentos
-- já registrados explicitamente: apenas o DEFAULT de novas linhas muda.
ALTER TABLE public.user_consents
  ALTER COLUMN ai_processing_consent SET DEFAULT false;

-- Estorna uma reserva identificada pela chave de idempotência original.
-- O marcador ":refund" na usage_history torna o estorno idempotente: chamar
-- duas vezes não devolve a cota duas vezes. amount pode não existir em
-- bancos antigos; nesse caso o estorno é de 1 unidade.
CREATE OR REPLACE FUNCTION public.refund_feature_quota(
  _feature TEXT,
  _idempotency_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  v_period DATE := (date_trunc('month', now() AT TIME ZONE 'UTC'))::date;
  v_refund_key TEXT;
  v_used INTEGER;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('refunded', false, 'reason', 'unauthenticated');
  END IF;
  IF _idempotency_key IS NULL OR length(_idempotency_key) = 0 THEN
    RETURN jsonb_build_object('refunded', false, 'reason', 'missing_idempotency_key');
  END IF;
  v_refund_key := _idempotency_key || ':refund';

  -- Só estorna reserva que realmente existiu para este usuário/feature.
  IF NOT EXISTS (
    SELECT 1 FROM public.usage_history
    WHERE user_id = uid AND feature = _feature AND idempotency_key = _idempotency_key
  ) THEN
    RETURN jsonb_build_object('refunded', false, 'reason', 'reservation_not_found');
  END IF;

  -- Marcador idempotente primeiro: conflito = já estornado.
  INSERT INTO public.usage_history (user_id, feature, metadata, idempotency_key)
  VALUES (uid, _feature, jsonb_build_object('refund_of', _idempotency_key), v_refund_key)
  ON CONFLICT (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('refunded', false, 'reason', 'already_refunded', 'idempotent', true);
  END IF;

  UPDATE public.usage_limits
  SET used = GREATEST(used - 1, 0), updated_at = now()
  WHERE user_id = uid AND feature = _feature AND period_start = v_period
  RETURNING used INTO v_used;

  RETURN jsonb_build_object('refunded', true, 'used', COALESCE(v_used, 0));
END;
$$;

REVOKE ALL ON FUNCTION public.refund_feature_quota(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refund_feature_quota(TEXT, TEXT) TO authenticated, service_role;
