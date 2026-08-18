GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_routes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_route_stops TO authenticated;
GRANT ALL ON public.delivery_routes TO service_role;
GRANT ALL ON public.delivery_route_stops TO service_role;
GRANT SELECT ON public.delivery_routes TO anon;
GRANT SELECT ON public.delivery_route_stops TO anon;