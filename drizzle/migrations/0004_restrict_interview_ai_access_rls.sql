DROP POLICY IF EXISTS "interview_ai_access_read" ON public.interview_ai_access;

CREATE POLICY "interview_ai_access_admin_read"
  ON public.interview_ai_access
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));