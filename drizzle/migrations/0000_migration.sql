ALTER TABLE public.career_roadmaps
  ADD COLUMN IF NOT EXISTS target jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS readiness integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS copilot_conversations_user_idx ON public.copilot_conversations(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS career_scores_user_idx ON public.career_scores(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS career_roadmaps_user_idx ON public.career_roadmaps(user_id, updated_at DESC);