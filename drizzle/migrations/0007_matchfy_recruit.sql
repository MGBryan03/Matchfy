-- =====================================================================
-- 0007_matchfy_recruit.sql — Portal da empresa/recrutador + antifraude,
-- notificações e indicação (Fases 24–45, escopo C)
--
-- ADITIVA e NÃO APLICADA automaticamente. Aplicar somente após:
--   1) backup/inventário do banco alvo; 2) revisão de RLS em homologação;
--   3) decisão de ativação do backend de empresas (hoje a UI /empresas é
--      local-first e deixa isso explícito).
-- Não entra no _journal.json de propósito: nada aqui roda sozinho.
--
-- Nomes: public.jobs já existe (vagas sincronizadas de fontes públicas),
-- por isso as vagas de recrutador são recruit_jobs/recruit_applications.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- Organizações
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 160),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]([a-z0-9-]{1,48}[a-z0-9])$'),
  website text,
  description text NOT NULL DEFAULT '',
  logo_url text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'archived')),
  created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'recruiter' CHECK (role IN ('owner', 'admin', 'recruiter', 'viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members (user_id, status);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members (organization_id, role);

CREATE TABLE IF NOT EXISTS public.organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text NOT NULL DEFAULT 'recruiter' CHECK (role IN ('admin', 'recruiter', 'viewer')),
  -- Guardar somente o hash do token; o token puro vai no e-mail do convite.
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, email, status)
);
CREATE INDEX IF NOT EXISTS idx_org_invitations_email ON public.organization_invitations (lower(email), status);

CREATE TABLE IF NOT EXISTS public.organization_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  method text NOT NULL DEFAULT 'manual' CHECK (method IN ('manual', 'domain_email', 'document')),
  -- Nunca guardar documento/senha aqui: só referência e decisão auditável.
  evidence_ref text,
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_org_verifications_org ON public.organization_verifications (organization_id, status);

-- ---------------------------------------------------------------------
-- Vagas e candidaturas do recrutador
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recruit_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  description text NOT NULL DEFAULT '',
  requirements text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  work_model text NOT NULL DEFAULT 'Presencial' CHECK (work_model IN ('Presencial', 'Híbrido', 'Remoto')),
  seniority text NOT NULL DEFAULT 'Pleno',
  salary_min numeric(12, 2) CHECK (salary_min IS NULL OR salary_min >= 0),
  salary_max numeric(12, 2) CHECK (salary_max IS NULL OR salary_max >= 0),
  salary_currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'paused', 'closed')),
  published_at timestamptz,
  expires_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min),
  CHECK (status <> 'published' OR published_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_recruit_jobs_public ON public.recruit_jobs (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_recruit_jobs_org ON public.recruit_jobs (organization_id, status);

CREATE TABLE IF NOT EXISTS public.recruit_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recruit_job_id uuid NOT NULL REFERENCES public.recruit_jobs (id) ON DELETE CASCADE,
  candidate_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  stage text NOT NULL DEFAULT 'applied'
    CHECK (stage IN ('applied', 'screening', 'interview', 'offer', 'hired', 'rejected', 'withdrawn')),
  resume_id uuid,
  cover_note text NOT NULL DEFAULT '' CHECK (char_length(cover_note) <= 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recruit_job_id, candidate_user_id)
);
CREATE INDEX IF NOT EXISTS idx_recruit_apps_job_stage ON public.recruit_applications (recruit_job_id, stage);
CREATE INDEX IF NOT EXISTS idx_recruit_apps_candidate ON public.recruit_applications (candidate_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.recruit_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations (id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_recruit_audit_org ON public.recruit_audit_logs (organization_id, created_at DESC);

-- ---------------------------------------------------------------------
-- Antifraude: denúncias e moderação de vagas (públicas ou de recrutador)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  public_job_id text,
  recruit_job_id uuid REFERENCES public.recruit_jobs (id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (reason IN (
    'scam_payment', 'scam_data', 'fake_company', 'misleading_salary',
    'expired', 'discriminatory', 'spam_duplicate', 'other')),
  details text NOT NULL CHECK (char_length(details) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'actioned', 'dismissed')),
  priority integer NOT NULL DEFAULT 0,
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (public_job_id IS NOT NULL OR recruit_job_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_job_reports_queue ON public.job_reports (status, priority DESC, created_at);
-- Anti-duplicidade: mesmo usuário + vaga pública + motivo no mesmo dia (UTC).
CREATE UNIQUE INDEX IF NOT EXISTS uq_job_reports_dedupe
  ON public.job_reports (reporter_user_id, public_job_id, reason, (created_at::date))
  WHERE reporter_user_id IS NOT NULL AND public_job_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- Notificações in-app + preferências (e-mail/push exigem provedor)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  channels jsonb NOT NULL DEFAULT '{"in_app": true, "email": true, "push": false}'::jsonb,
  categories jsonb NOT NULL DEFAULT '{"job_alerts": true, "application_updates": true, "interview_reminders": true, "billing": true, "product_updates": true, "marketing": false}'::jsonb,
  quiet_hours jsonb,
  job_alert_digest text NOT NULL DEFAULT 'daily' CHECK (job_alert_digest IN ('instant', 'daily', 'weekly', 'off')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  category text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  href text,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_notifications_dedupe
  ON public.user_notifications (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_notifications_inbox ON public.user_notifications (user_id, read_at, created_at DESC);

-- ---------------------------------------------------------------------
-- Indicação (sem campanha ativa: só registro, nenhuma recompensa)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE CHECK (code ~ '^MFY-[A-Z0-9]{8}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referral_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  referred_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  code text NOT NULL,
  status text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'qualified', 'rewarded', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (referred_user_id)
);

-- ---------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recruit_set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['organizations','organization_members','organization_verifications',
                           'recruit_jobs','recruit_applications','notification_preferences']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I
                    FOR EACH ROW EXECUTE FUNCTION public.recruit_set_updated_at()', t, t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- Helpers de autorização (SECURITY DEFINER p/ evitar recursão de RLS)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_org_member(_org_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.organization_members
                 WHERE organization_id = _org_id AND user_id = _user_id AND status = 'active');
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(_org_id uuid, _user_id uuid, _roles text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.organization_members
                 WHERE organization_id = _org_id AND user_id = _user_id
                   AND status = 'active' AND role = ANY (_roles));
$$;

CREATE OR REPLACE FUNCTION public.is_org_verified(_org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.organization_verifications
                 WHERE organization_id = _org_id AND status = 'verified');
$$;

REVOKE ALL ON FUNCTION public.is_org_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_org_role(uuid, uuid, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_org_verified(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid, uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.has_org_role(uuid, uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_verified(uuid) TO authenticated, anon;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruit_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruit_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruit_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.organizations, public.recruit_jobs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.organizations, public.organization_members, public.organization_invitations,
  public.recruit_jobs, public.recruit_applications, public.job_reports,
  public.notification_preferences, public.user_notifications, public.referral_codes
  TO authenticated;
GRANT SELECT ON public.organization_verifications, public.recruit_audit_logs, public.referral_events TO authenticated;
GRANT ALL ON public.organizations, public.organization_members, public.organization_invitations,
  public.organization_verifications, public.recruit_jobs, public.recruit_applications,
  public.recruit_audit_logs, public.job_reports, public.notification_preferences,
  public.user_notifications, public.referral_codes, public.referral_events TO service_role;

-- Organizações: leitura pública só de empresa ativa E verificada;
-- membros leem a própria; escrita só owner/admin (criação: o próprio criador,
-- que deve virar owner via função/serviço na mesma transação de ativação).
DROP POLICY IF EXISTS organizations_public_read ON public.organizations;
CREATE POLICY organizations_public_read ON public.organizations FOR SELECT TO anon, authenticated
  USING (status = 'active' AND public.is_org_verified(id));
DROP POLICY IF EXISTS organizations_member_read ON public.organizations;
CREATE POLICY organizations_member_read ON public.organizations FOR SELECT TO authenticated
  USING (public.is_org_member(id, auth.uid()) OR created_by = auth.uid()
         OR public.has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS organizations_insert_own ON public.organizations;
CREATE POLICY organizations_insert_own ON public.organizations FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());
DROP POLICY IF EXISTS organizations_update_admin ON public.organizations;
CREATE POLICY organizations_update_admin ON public.organizations FOR UPDATE TO authenticated
  USING (public.has_org_role(id, auth.uid(), ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(id, auth.uid(), ARRAY['owner','admin']));

-- Membros: visíveis para a própria organização; gestão só owner/admin.
DROP POLICY IF EXISTS org_members_read ON public.organization_members;
CREATE POLICY org_members_read ON public.organization_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_org_member(organization_id, auth.uid()));
DROP POLICY IF EXISTS org_members_manage ON public.organization_members;
CREATE POLICY org_members_manage ON public.organization_members FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin']));

-- Convites: gestão owner/admin; convidado lê o próprio convite pelo e-mail do JWT.
DROP POLICY IF EXISTS org_invitations_manage ON public.organization_invitations;
CREATE POLICY org_invitations_manage ON public.organization_invitations FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin']));
DROP POLICY IF EXISTS org_invitations_invitee_read ON public.organization_invitations;
CREATE POLICY org_invitations_invitee_read ON public.organization_invitations FOR SELECT TO authenticated
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) AND status = 'pending');

-- Verificação: membros leem; decisão é da plataforma (admin/service_role).
DROP POLICY IF EXISTS org_verifications_read ON public.organization_verifications;
CREATE POLICY org_verifications_read ON public.organization_verifications FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid())
         OR public.has_role(auth.uid(), 'admin'::app_role));

-- Vagas do recrutador: públicas só publicadas de empresa verificada e ativa;
-- equipe lê tudo da organização; escrita recruiter+; publicar exige verificação.
DROP POLICY IF EXISTS recruit_jobs_public_read ON public.recruit_jobs;
CREATE POLICY recruit_jobs_public_read ON public.recruit_jobs FOR SELECT TO anon, authenticated
  USING (status = 'published' AND public.is_org_verified(organization_id)
         AND (expires_at IS NULL OR expires_at > now()));
DROP POLICY IF EXISTS recruit_jobs_member_read ON public.recruit_jobs;
CREATE POLICY recruit_jobs_member_read ON public.recruit_jobs FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));
DROP POLICY IF EXISTS recruit_jobs_write ON public.recruit_jobs;
CREATE POLICY recruit_jobs_write ON public.recruit_jobs FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid()
              AND public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin','recruiter'])
              AND (status <> 'published' OR public.is_org_verified(organization_id)));
DROP POLICY IF EXISTS recruit_jobs_update ON public.recruit_jobs;
CREATE POLICY recruit_jobs_update ON public.recruit_jobs FOR UPDATE TO authenticated
  USING (public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin','recruiter']))
  WITH CHECK (public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin','recruiter'])
              AND (status <> 'published' OR public.is_org_verified(organization_id)));
DROP POLICY IF EXISTS recruit_jobs_delete ON public.recruit_jobs;
CREATE POLICY recruit_jobs_delete ON public.recruit_jobs FOR DELETE TO authenticated
  USING (public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin']));

-- Candidaturas: candidato vê/cria as próprias (só em vaga publicada);
-- equipe da organização vê e move etapas; viewer não escreve.
DROP POLICY IF EXISTS recruit_apps_candidate_read ON public.recruit_applications;
CREATE POLICY recruit_apps_candidate_read ON public.recruit_applications FOR SELECT TO authenticated
  USING (candidate_user_id = auth.uid());
DROP POLICY IF EXISTS recruit_apps_candidate_insert ON public.recruit_applications;
CREATE POLICY recruit_apps_candidate_insert ON public.recruit_applications FOR INSERT TO authenticated
  WITH CHECK (candidate_user_id = auth.uid() AND stage = 'applied' AND EXISTS (
    SELECT 1 FROM public.recruit_jobs j
    WHERE j.id = recruit_job_id AND j.status = 'published' AND public.is_org_verified(j.organization_id)));
DROP POLICY IF EXISTS recruit_apps_org_read ON public.recruit_applications;
CREATE POLICY recruit_apps_org_read ON public.recruit_applications FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.recruit_jobs j
                 WHERE j.id = recruit_job_id AND public.is_org_member(j.organization_id, auth.uid())));
DROP POLICY IF EXISTS recruit_apps_org_update ON public.recruit_applications;
CREATE POLICY recruit_apps_org_update ON public.recruit_applications FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.recruit_jobs j
                 WHERE j.id = recruit_job_id
                   AND public.has_org_role(j.organization_id, auth.uid(), ARRAY['owner','admin','recruiter'])))
  WITH CHECK (EXISTS (SELECT 1 FROM public.recruit_jobs j
                 WHERE j.id = recruit_job_id
                   AND public.has_org_role(j.organization_id, auth.uid(), ARRAY['owner','admin','recruiter'])));

-- Auditoria: leitura owner/admin da organização ou admin da plataforma;
-- escrita somente service_role (sem policy de INSERT para authenticated).
DROP POLICY IF EXISTS recruit_audit_read ON public.recruit_audit_logs;
CREATE POLICY recruit_audit_read ON public.recruit_audit_logs FOR SELECT TO authenticated
  USING ((organization_id IS NOT NULL
          AND public.has_org_role(organization_id, auth.uid(), ARRAY['owner','admin']))
         OR public.has_role(auth.uid(), 'admin'::app_role));

-- Denúncias: usuário cria e lê as próprias; moderação é admin da plataforma.
DROP POLICY IF EXISTS job_reports_insert_own ON public.job_reports;
CREATE POLICY job_reports_insert_own ON public.job_reports FOR INSERT TO authenticated
  WITH CHECK (reporter_user_id = auth.uid() AND status = 'open');
DROP POLICY IF EXISTS job_reports_read ON public.job_reports;
CREATE POLICY job_reports_read ON public.job_reports FOR SELECT TO authenticated
  USING (reporter_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS job_reports_moderate ON public.job_reports;
CREATE POLICY job_reports_moderate ON public.job_reports FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Notificações/preferências: somente o dono; criação via service_role.
DROP POLICY IF EXISTS notification_prefs_owner ON public.notification_preferences;
CREATE POLICY notification_prefs_owner ON public.notification_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS user_notifications_owner_read ON public.user_notifications;
CREATE POLICY user_notifications_owner_read ON public.user_notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS user_notifications_owner_update ON public.user_notifications;
CREATE POLICY user_notifications_owner_update ON public.user_notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Indicação: dono lê o próprio código/eventos; recompensa nunca é client-side.
DROP POLICY IF EXISTS referral_codes_owner ON public.referral_codes;
CREATE POLICY referral_codes_owner ON public.referral_codes FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS referral_events_read ON public.referral_events;
CREATE POLICY referral_events_read ON public.referral_events FOR SELECT TO authenticated
  USING (referrer_user_id = auth.uid() OR referred_user_id = auth.uid()
         OR public.has_role(auth.uid(), 'admin'::app_role));
