ALTER TABLE public.interview_simulations ADD COLUMN IF NOT EXISTS job_data jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS interview_type text NOT NULL DEFAULT 'RH', ADD COLUMN IF NOT EXISTS seniority text NOT NULL DEFAULT 'Pleno', ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ready', ADD COLUMN IF NOT EXISTS report jsonb, ADD COLUMN IF NOT EXISTS context_data jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS turn_limit integer NOT NULL DEFAULT 6, ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.job_alerts ADD COLUMN IF NOT EXISTS min_match integer NOT NULL DEFAULT 75, ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE public.job_hunter_preferences (user_id uuid PRIMARY KEY, filters jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_hunter_preferences TO authenticated;
GRANT ALL ON public.job_hunter_preferences TO service_role;
ALTER TABLE public.job_hunter_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY hunter_preferences_owner ON public.job_hunter_preferences FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TABLE public.job_alert_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, alert_id uuid NOT NULL REFERENCES public.job_alerts(id) ON DELETE CASCADE, job_id text NOT NULL REFERENCES public.jobs(id), score integer NOT NULL, job_title text NOT NULL, company_name text NOT NULL DEFAULT '', is_read boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(alert_id, job_id));
GRANT SELECT, UPDATE, DELETE ON public.job_alert_events TO authenticated;
GRANT ALL ON public.job_alert_events TO service_role;
ALTER TABLE public.job_alert_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY alert_events_owner ON public.job_alert_events FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX alert_events_user_date ON public.job_alert_events(user_id, created_at DESC);
CREATE TABLE public.interview_ai_access (id integer PRIMARY KEY DEFAULT 1, denied boolean NOT NULL DEFAULT false, reason text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.interview_ai_access TO authenticated;
GRANT ALL ON public.interview_ai_access TO service_role;
ALTER TABLE public.interview_ai_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY interview_ai_access_read ON public.interview_ai_access FOR SELECT TO authenticated USING (true);
CREATE OR REPLACE FUNCTION public.stage4_plan(uid uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT COALESCE((SELECT plan FROM public.subscriptions WHERE user_id = uid AND status IN ('active','trialing') AND (current_period_end IS NULL OR current_period_end > now())), 'free') $$;
REVOKE ALL ON FUNCTION public.stage4_plan(uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.stage4_interview_start() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p text; max_use integer; current_use integer; period date := date_trunc('month', timezone('UTC', now()))::date;
BEGIN
 p := public.stage4_plan(NEW.user_id); max_use := CASE p WHEN 'pro' THEN -1 WHEN 'premium' THEN 20 ELSE 1 END;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text || ':interviews',0));
 SELECT used INTO current_use FROM public.usage_limits WHERE user_id=NEW.user_id AND feature='interviews' AND period_start=period;
 IF max_use >= 0 AND COALESCE(current_use,0) >= max_use THEN RAISE EXCEPTION 'Você usou todas as entrevistas deste mês.'; END IF;
 NEW.turn_limit := CASE WHEN p='free' THEN 3 ELSE 6 END;
 INSERT INTO public.usage_limits(user_id,feature,period_start,used) VALUES(NEW.user_id,'interviews',period,1) ON CONFLICT(user_id,feature,period_start) DO UPDATE SET used=usage_limits.used+1, updated_at=now();
 INSERT INTO public.usage_history(user_id,feature,metadata) VALUES(NEW.user_id,'interviews',jsonb_build_object('interview_id',NEW.id));
 RETURN NEW;
END $$;
CREATE TRIGGER stage4_interview_start BEFORE INSERT ON public.interview_simulations FOR EACH ROW EXECUTE FUNCTION public.stage4_interview_start();
CREATE OR REPLACE FUNCTION public.stage4_normalize(value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT lower(translate(COALESCE(value,''),'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')) $$;
CREATE OR REPLACE FUNCTION public.stage4_term(hay text, req text, years numeric) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE tokens text[]; hits integer; n integer; yr text[];
BEGIN
 yr := regexp_match(req,'([0-9]+)\s*ano','i'); IF yr IS NOT NULL THEN RETURN years >= yr[1]::numeric; END IF;
 SELECT array_agg(t) INTO tokens FROM regexp_split_to_table(public.stage4_normalize(req),'[[:space:]/]+') t WHERE length(t)>2;
 n := COALESCE(array_length(tokens,1),0); IF n=0 THEN RETURN length(req)>0 AND position(public.stage4_normalize(req) in hay)>0; END IF;
 SELECT count(*) INTO hits FROM unnest(tokens) t WHERE position(t in hay)>0; RETURN hits::numeric/n >= 0.7;
END $$;
CREATE OR REPLACE FUNCTION public.stage4_match(p jsonb, j public.jobs) RETURNS integer LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE hay text; yrs numeric:=0; r text; matched integer:=0; dif integer:=0; req_count integer; des_count integer; required_score numeric; desired_score numeric; user_rank integer; job_rank integer; role_tokens text[]; role_hits integer; role_score numeric:=55; loc_score numeric; model_score numeric; exp_score numeric; e jsonb; start_d date; end_d date;
BEGIN
 SELECT public.stage4_normalize(string_agg(v,' | ')) INTO hay FROM (
 SELECT x->>'name' v FROM jsonb_array_elements(COALESCE(p->'skills','[]')) x UNION ALL SELECT x->>'name' FROM jsonb_array_elements(COALESCE(p->'certifications','[]')) x UNION ALL SELECT (x->>'language')||' '||(x->>'level') FROM jsonb_array_elements(COALESCE(p->'languages','[]')) x UNION ALL SELECT concat_ws(' | ',x->>'role',x->>'company',x->>'description',x->>'responsibilities',x->>'achievements') FROM jsonb_array_elements(COALESCE(p->'experiences','[]')) x UNION ALL SELECT concat_ws(' | ',x->>'course',x->>'degree',x->>'institution') FROM jsonb_array_elements(COALESCE(p->'education','[]')) x UNION ALL SELECT concat_ws(' | ',p#>>'{goal,targetRole}',p#>>'{goal,area}',p#>>'{goal,bio}')) terms;
 hay := COALESCE(hay,'');
 BEGIN yrs := COALESCE((p#>>'{goal,yearsOfExperience}')::numeric,0); EXCEPTION WHEN OTHERS THEN yrs:=0; END;
 IF yrs=0 THEN FOR e IN SELECT value FROM jsonb_array_elements(COALESCE(p->'experiences','[]')) LOOP BEGIN start_d:= (COALESCE(NULLIF(e->>'startDate',''),'2020-01')||'-01')::date; end_d:=CASE WHEN COALESCE((e->>'current')::boolean,false) THEN current_date ELSE (COALESCE(NULLIF(e->>'endDate',''),'2020-01')||'-01')::date END; yrs:=yrs+greatest(0,(extract(year FROM end_d)-extract(year FROM start_d))*12+extract(month FROM end_d)-extract(month FROM start_d))/12; EXCEPTION WHEN OTHERS THEN NULL; END; END LOOP; yrs:=round(yrs,1); END IF;
 req_count:=jsonb_array_length(j.requirements); des_count:=jsonb_array_length(j.desirable);
 FOR r IN SELECT jsonb_array_elements_text(j.requirements) LOOP IF public.stage4_term(hay,r,yrs) THEN matched:=matched+1; END IF; END LOOP;
 FOR r IN SELECT jsonb_array_elements_text(j.desirable) LOOP IF public.stage4_term(hay,r,yrs) THEN dif:=dif+1; END IF; END LOOP;
 required_score:=CASE WHEN req_count=0 THEN 100 ELSE matched::numeric/req_count*100 END; desired_score:=CASE WHEN des_count=0 THEN 100 ELSE dif::numeric/des_count*100 END;
 user_rank:=CASE p#>>'{goal,seniority}' WHEN 'Estágio' THEN 0 WHEN 'Júnior' THEN 1 WHEN 'Pleno' THEN 2 WHEN 'Sênior' THEN 3 WHEN 'Especialista' THEN 4 WHEN 'Liderança' THEN 4 ELSE 1 END;
 job_rank:=CASE j.seniority WHEN 'Estágio' THEN 0 WHEN 'Júnior' THEN 1 WHEN 'Pleno' THEN 2 WHEN 'Sênior' THEN 3 WHEN 'Especialista' THEN 4 WHEN 'Liderança' THEN 4 ELSE 2 END;
 SELECT array_agg(t) INTO role_tokens FROM regexp_split_to_table(public.stage4_normalize(p#>>'{goal,targetRole}'),'[[:space:]]+') t WHERE length(t)>3;
 IF COALESCE(array_length(role_tokens,1),0)>0 THEN SELECT count(*) INTO role_hits FROM unnest(role_tokens) t WHERE position(t in public.stage4_normalize(j.title))>0; role_score:=role_hits::numeric/array_length(role_tokens,1)*100; END IF;
 loc_score:=CASE WHEN j.work_model='Remoto' OR position(public.stage4_normalize(COALESCE(NULLIF(p#>>'{personal,city}',''),'___')) in public.stage4_normalize(j.location))>0 THEN 100 ELSE 55 END;
 model_score:=CASE WHEN p#>>'{goal,workModel}'=j.work_model THEN 100 WHEN p#>>'{goal,workModel}'='Remoto' AND j.work_model<>'Remoto' THEN 50 ELSE 75 END;
 exp_score:=CASE WHEN j.min_years=0 THEN 100 ELSE least(100,yrs/j.min_years*100) END;
 RETURN greatest(0,least(100,round(round(required_score)*0.36+round(desired_score)*0.10+round(exp_score)*0.16+greatest(0,100-abs(user_rank-job_rank)*30)*0.12+round(role_score)*0.12+loc_score*0.07+model_score*0.07)::integer));
END $$;
CREATE OR REPLACE FUNCTION public.stage4_alert_candidate(a public.job_alerts, j public.jobs) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p jsonb; s integer; f jsonb:=a.filters; min_salary numeric:=0;
BEGIN
 IF NOT a.is_active OR NOT j.is_active THEN RETURN; END IF;
 IF length(a.query)>0 AND position(public.stage4_normalize(a.query) in public.stage4_normalize(j.title))=0 THEN RETURN; END IF;
 IF length(COALESCE(f->>'location',''))>0 AND position(public.stage4_normalize(f->>'location') in public.stage4_normalize(j.location))=0 THEN RETURN; END IF;
 IF length(COALESCE(f->>'seniority',''))>0 AND f->>'seniority'<>j.seniority THEN RETURN; END IF;
 IF jsonb_array_length(COALESCE(f->'models','[]'))>0 AND NOT (f->'models' ? j.work_model) THEN RETURN; END IF;
 BEGIN min_salary:=COALESCE(NULLIF(f->>'salary','')::numeric,0); EXCEPTION WHEN OTHERS THEN min_salary:=0; END;
 IF min_salary>0 AND COALESCE(j.salary_max,j.salary_min,0)<min_salary THEN RETURN; END IF;
 IF length(COALESCE(f->>'companyType',''))>0 AND position(public.stage4_normalize(f->>'companyType') in public.stage4_normalize(j.company_name||' '||j.description))=0 THEN RETURN; END IF;
 IF EXISTS(SELECT 1 FROM regexp_split_to_table(COALESCE(f->>'skills',''),',') t WHERE length(trim(t))>0 AND position(public.stage4_normalize(trim(t)) in public.stage4_normalize(j.description||' '||j.keywords::text||' '||j.requirements::text))=0) THEN RETURN; END IF;
 SELECT data INTO p FROM public.profiles WHERE user_id=a.user_id; IF p IS NULL THEN RETURN; END IF;
 s:=public.stage4_match(p,j); IF s>a.min_match THEN INSERT INTO public.job_alert_events(user_id,alert_id,job_id,score,job_title,company_name) VALUES(a.user_id,a.id,j.id,s,j.title,j.company_name) ON CONFLICT(alert_id,job_id) DO NOTHING; END IF;
END $$;
REVOKE ALL ON FUNCTION public.stage4_alert_candidate(public.job_alerts,public.jobs) FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.stage4_alert_job_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.job_alerts; BEGIN IF NEW.is_active THEN FOR a IN SELECT * FROM public.job_alerts WHERE is_active LOOP PERFORM public.stage4_alert_candidate(a,NEW); END LOOP; END IF; RETURN NEW; END $$;
CREATE TRIGGER stage4_alert_job_changed AFTER INSERT OR UPDATE OF requirements,desirable,title,location,work_model,seniority,min_years,salary_min,salary_max,is_active ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.stage4_alert_job_changed();
CREATE OR REPLACE FUNCTION public.stage4_alert_rule_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE j public.jobs; n integer; BEGIN
 IF NEW.min_match<0 OR NEW.min_match>100 THEN RAISE EXCEPTION 'O match mínimo deve estar entre 0 e 100.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text||':alerts',0));
 IF NEW.is_active AND public.stage4_plan(NEW.user_id)='free' THEN SELECT count(*) INTO n FROM public.job_alerts WHERE user_id=NEW.user_id AND is_active AND id<>NEW.id; IF n>=1 THEN RAISE EXCEPTION 'O plano Free permite 1 alerta ativo.'; END IF; END IF;
 IF NEW.is_active THEN FOR j IN SELECT * FROM public.jobs WHERE is_active ORDER BY published_at DESC LOOP PERFORM public.stage4_alert_candidate(NEW,j); END LOOP; END IF; RETURN NEW;
END $$;
CREATE TRIGGER stage4_alert_rule_changed AFTER INSERT OR UPDATE OF filters,query,min_match,is_active ON public.job_alerts FOR EACH ROW EXECUTE FUNCTION public.stage4_alert_rule_changed();