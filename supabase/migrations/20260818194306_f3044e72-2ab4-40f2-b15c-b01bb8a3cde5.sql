DROP POLICY IF EXISTS "stops admin all" ON public.delivery_route_stops;
CREATE POLICY "stops admin all"
ON public.delivery_route_stops
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "routes admin all" ON public.delivery_routes;
CREATE POLICY "routes admin all"
ON public.delivery_routes
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Deliverers can view/update their assigned stops" ON public.delivery_route_stops;
DROP POLICY IF EXISTS "Entregadores atualizam status das paradas" ON public.delivery_route_stops;
DROP POLICY IF EXISTS "Entregadores gerenciam suas paradas" ON public.delivery_route_stops;
DROP POLICY IF EXISTS "stops deliverer update" ON public.delivery_route_stops;

CREATE POLICY "stops deliverer update"
ON public.delivery_route_stops
FOR UPDATE
TO authenticated
USING (public.can_view_route(route_id))
WITH CHECK (public.can_view_route(route_id));

CREATE POLICY "stops deliverer select"
ON public.delivery_route_stops
FOR SELECT
TO authenticated
USING (public.can_view_route(route_id));

DROP POLICY IF EXISTS "Deliverers can view their assigned released routes" ON public.delivery_routes;
DROP POLICY IF EXISTS "Entregadores veem suas próprias rotas" ON public.delivery_routes;
DROP POLICY IF EXISTS "routes deliverer update status" ON public.delivery_routes;

CREATE POLICY "routes deliverer select"
ON public.delivery_routes
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.deliverers d
    WHERE d.id = delivery_routes.deliverer_id
      AND d.user_id = auth.uid()
      AND d.active = true
      AND delivery_routes.released = true
  )
);

CREATE POLICY "routes deliverer update"
ON public.delivery_routes
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.deliverers d
    WHERE d.id = delivery_routes.deliverer_id
      AND d.user_id = auth.uid()
      AND d.active = true
      AND delivery_routes.released = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.deliverers d
    WHERE d.id = delivery_routes.deliverer_id
      AND d.user_id = auth.uid()
      AND d.active = true
      AND delivery_routes.released = true
  )
);