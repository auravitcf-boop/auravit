DROP POLICY IF EXISTS "Allow authenticated full access to delivery_base" ON public.delivery_base;
CREATE POLICY "Admins manage delivery_base" ON public.delivery_base
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.delivery_base FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_base TO authenticated;
GRANT ALL ON public.delivery_base TO service_role;