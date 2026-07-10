CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE ALL ON SCHEMA private FROM public, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon, authenticated;

ALTER POLICY "categories admin write" ON public.categories
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

ALTER POLICY "clients admin" ON public.clients
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

ALTER POLICY "clients self read" ON public.clients
  USING ((user_id = auth.uid()) OR private.has_role(auth.uid(), 'admin'));

ALTER POLICY "admins manage deliverers" ON public.deliverers
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

ALTER POLICY "expenses admin" ON public.expenses
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

ALTER POLICY "order_items admin" ON public.order_items
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

ALTER POLICY "order_items self insert" ON public.order_items
  WITH CHECK (
    private.has_role(auth.uid(), 'admin')
    OR order_id IN (
      SELECT o.id
      FROM public.orders o
      JOIN public.clients c ON c.id = o.client_id
      WHERE c.user_id = auth.uid()
    )
  );

ALTER POLICY "order_items self read" ON public.order_items
  USING (
    private.has_role(auth.uid(), 'admin')
    OR order_id IN (
      SELECT o.id
      FROM public.orders o
      JOIN public.clients c ON c.id = o.client_id
      WHERE c.user_id = auth.uid()
    )
  );

ALTER POLICY "orders admin" ON public.orders
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

ALTER POLICY "orders self insert" ON public.orders
  WITH CHECK (
    private.has_role(auth.uid(), 'admin')
    OR client_id IN (
      SELECT clients.id
      FROM public.clients
      WHERE clients.user_id = auth.uid()
    )
  );

ALTER POLICY "orders self read" ON public.orders
  USING (
    private.has_role(auth.uid(), 'admin')
    OR client_id IN (
      SELECT clients.id
      FROM public.clients
      WHERE clients.user_id = auth.uid()
    )
  );

ALTER POLICY "products public read" ON public.products
  USING (public_visible = true);

ALTER POLICY "products admin write" ON public.products
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

ALTER POLICY "profiles self read" ON public.profiles
  USING ((id = auth.uid()) OR private.has_role(auth.uid(), 'admin'));

ALTER POLICY "profiles self update" ON public.profiles
  USING ((id = auth.uid()) OR private.has_role(auth.uid(), 'admin'));

ALTER POLICY "roles read own" ON public.user_roles
  USING (user_id = auth.uid());

ALTER POLICY "roles admin manage" ON public.user_roles
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));
