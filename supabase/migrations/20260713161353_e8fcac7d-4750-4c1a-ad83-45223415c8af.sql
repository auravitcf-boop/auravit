REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, authenticated;

DROP POLICY IF EXISTS "admins read deliverers" ON public.deliverers;
CREATE POLICY "admins read deliverers" ON public.deliverers
  FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role));