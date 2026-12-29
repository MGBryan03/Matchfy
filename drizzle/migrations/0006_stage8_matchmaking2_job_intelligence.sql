-- 1. Enriquecer public.jobs com metadados da Etapa 8 (aditivo e compatível)
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'BR',
  ADD COLUMN IF NOT EXISTS employment_type text,
  ADD COLUMN IF NOT EXISTS salary_currency text NOT NULL DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS salary_period text NOT NULL DEFAULT 'month',
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_verified_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS geo_restrictions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS canonical_fingerprint text,
  ADD COLUMN IF NOT EXISTS duplicate_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source_reliability numeric(3,2) NOT NULL DEFAULT 0.80,
  ADD COLUMN IF NOT EXISTS scam_risk_level text NOT NULL DEFAULT 'low',
  ADD COLUMN IF NOT EXISTS scam_signals jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS search_vector tsvector;

-- Função e trigger para manter search_vector atualizado em português
CREATE OR REPLACE FUNCTION public.jobs_update_search_vector()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('portuguese', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(NEW.company_name, '') || ' ' || coalesce(NEW.area, '')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(NEW.location, '') || ' ' || coalesce(NEW.description, '')), 'C');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_jobs_search_vector ON public.jobs;
CREATE TRIGGER trg_jobs_search_vector
BEFORE INSERT OR UPDATE OF title, company_name, area, location, description
ON public.jobs
FOR EACH ROW
EXECUTE FUNCTION public.jobs_update_search_vector();

-- Backfill leve do search_vector para vagas já existentes
UPDATE public.jobs
SET search_vector =
  setweight(to_tsvector('portuguese', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('portuguese', coalesce(company_name, '') || ' ' || coalesce(area, '')), 'B') ||
  setweight(to_tsvector('portuguese', coalesce(location, '') || ' ' || coalesce(description, '')), 'C')
WHERE search_vector IS NULL;

-- Índices para busca inteligente, deduplicação e filtragem rápida
CREATE INDEX IF NOT EXISTS idx_jobs_search_vector ON public.jobs USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_jobs_canonical_fingerprint ON public.jobs (canonical_fingerprint) WHERE canonical_fingerprint IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_active_published ON public.jobs (is_active, availability_status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_filters ON public.jobs (country, work_model, seniority, area);

-- 2. Histórico de sincronizações de vagas
CREATE TABLE IF NOT EXISTS public.job_sync_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  fetched_count integer NOT NULL DEFAULT 0,
  deduplicated_count integer NOT NULL DEFAULT 0,
  upserted_count integer NOT NULL DEFAULT 0,
  expired_count integer NOT NULL DEFAULT 0,
  source_report jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text
);

GRANT SELECT ON public.job_sync_history TO authenticated;
GRANT ALL ON public.job_sync_history TO service_role;

ALTER TABLE public.job_sync_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view job sync history" ON public.job_sync_history;
CREATE POLICY "Admins can view job sync history"
ON public.job_sync_history
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 3. Histórico de buscas de vagas por usuário
CREATE TABLE IF NOT EXISTS public.job_search_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  query text NOT NULL DEFAULT '',
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  results_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.job_search_history TO authenticated;
GRANT ALL ON public.job_search_history TO service_role;

ALTER TABLE public.job_search_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own search history" ON public.job_search_history;
CREATE POLICY "Users can view own search history"
ON public.job_search_history
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own search history" ON public.job_search_history;
CREATE POLICY "Users can insert own search history"
ON public.job_search_history
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own search history" ON public.job_search_history;
CREATE POLICY "Users can delete own search history"
ON public.job_search_history
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_job_search_history_user_created ON public.job_search_history (user_id, created_at DESC);
