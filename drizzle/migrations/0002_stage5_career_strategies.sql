CREATE OR REPLACE FUNCTION public.stage5_is_pro() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id = auth.uid() AND plan = 'pro' AND status = 'active' AND current_period_end > now()); $$;
REVOKE ALL ON FUNCTION public.stage5_is_pro() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stage5_is_pro() TO authenticated, service_role;
CREATE TABLE public.career_strategies (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, kind text NOT NULL CHECK (kind IN ('company','salary','application')), title text NOT NULL DEFAULT '', data jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.career_strategies TO authenticated;
GRANT ALL ON public.career_strategies TO service_role;
ALTER TABLE public.career_strategies ENABLE ROW LEVEL SECURITY;
CREATE POLICY strategies_read ON public.career_strategies FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY strategies_insert ON public.career_strategies FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND public.stage5_is_pro());
CREATE POLICY strategies_update ON public.career_strategies FOR UPDATE TO authenticated USING (user_id=auth.uid() AND public.stage5_is_pro()) WITH CHECK (user_id=auth.uid() AND public.stage5_is_pro());
CREATE POLICY strategies_delete ON public.career_strategies FOR DELETE TO authenticated USING (user_id=auth.uid());
CREATE INDEX career_strategies_user_kind ON public.career_strategies(user_id, kind, updated_at DESC);
CREATE OR REPLACE FUNCTION public.stage5_finalize_application(strategy_id uuid, resume_payload jsonb, application_payload jsonb, ats_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE owner_id uuid := auth.uid(); draft public.career_strategies; resume_key text; application_key text;
BEGIN
 IF owner_id IS NULL OR NOT public.stage5_is_pro() THEN RAISE EXCEPTION 'Este recurso requer o plano Pro ativo.'; END IF;
 SELECT * INTO draft FROM public.career_strategies WHERE id=strategy_id AND user_id=owner_id AND kind='application' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Preparação não encontrada.'; END IF;
 IF draft.data->>'applicationId' IS NOT NULL THEN RETURN jsonb_build_object('applicationId', draft.data->>'applicationId', 'resumeId',draft.data->>'resumeId'); END IF;
 resume_key := resume_payload->>'id'; application_key := application_payload->>'id';
 IF resume_key IS NULL OR application_key IS NULL OR application_payload->>'jobId' IS DISTINCT FROM draft.data->'job'->>'id' OR resume_payload->>'jobId' IS DISTINCT FROM draft.data->'job'->>'id' OR application_payload->>'resumeId' IS DISTINCT FROM resume_key THEN RAISE EXCEPTION 'Dados da candidatura inválidos.'; END IF;
 INSERT INTO public.resumes(id,user_id,data) VALUES(resume_key,owner_id,resume_payload);
 INSERT INTO public.applications(id,user_id,data) VALUES(application_key,owner_id,application_payload);
 INSERT INTO public.ats_analyses(user_id,resume_id,score,result) VALUES(owner_id,resume_key,(ats_payload->>'total')::integer,ats_payload);
 UPDATE public.career_strategies SET data=data || jsonb_build_object('applicationId',application_key,'resumeId',resume_key,'completed',true),updated_at=now() WHERE id=strategy_id AND user_id=owner_id;
 RETURN jsonb_build_object('applicationId',application_key,'resumeId',resume_key);
END; $$;
REVOKE ALL ON FUNCTION public.stage5_finalize_application(uuid,jsonb,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stage5_finalize_application(uuid,jsonb,jsonb,jsonb) TO authenticated;