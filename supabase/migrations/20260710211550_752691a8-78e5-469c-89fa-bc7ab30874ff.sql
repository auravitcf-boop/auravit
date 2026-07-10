ALTER VIEW public.products_public SET (security_invoker = true);

DROP POLICY IF EXISTS "authenticated read deliverers" ON public.deliverers;
CREATE POLICY "admins read deliverers" ON public.deliverers FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));