-- Remover políticas restritivas antigas
DROP POLICY IF EXISTS "routes admin all" ON public.delivery_routes;
DROP POLICY IF EXISTS "stops admin all" ON public.delivery_route_stops;
DROP POLICY IF EXISTS "admin_all_routes" ON public.delivery_routes;
DROP POLICY IF EXISTS "admin_all_stops" ON public.delivery_route_stops;

-- Criar políticas robustas para admin que garantem acesso total
-- Usamos 'admin'::app_role para ser explícito com o enum
CREATE POLICY "admin_all_routes" ON public.delivery_routes
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "admin_all_stops" ON public.delivery_route_stops
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Adicionar permissões explícitas
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_routes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_route_stops TO authenticated;
GRANT ALL ON public.delivery_routes TO service_role;
GRANT ALL ON public.delivery_route_stops TO service_role;
