-- Remover políticas restritivas antigas (se existirem)
DROP POLICY IF EXISTS "routes admin all" ON public.delivery_routes;
DROP POLICY IF EXISTS "stops admin all" ON public.delivery_route_stops;

-- Criar políticas robustas para admin que garantem acesso total
CREATE POLICY "admin_all_routes" ON public.delivery_routes
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin_all_stops" ON public.delivery_route_stops
FOR ALL TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.delivery_routes r 
    WHERE r.id = route_id AND public.has_role(auth.uid(), 'admin')
))
WITH CHECK (EXISTS (
    SELECT 1 FROM public.delivery_routes r 
    WHERE r.id = route_id AND public.has_role(auth.uid(), 'admin')
));

-- Adicionar permissões explícitas para garantir que PostgREST tenha acesso
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_routes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_route_stops TO authenticated;
GRANT ALL ON public.delivery_routes TO service_role;
GRANT ALL ON public.delivery_route_stops TO service_role;
