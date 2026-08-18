ALTER TABLE public.delivery_route_stops ADD COLUMN IF NOT EXISTS installments INTEGER;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_route_stops TO authenticated;
GRANT ALL ON public.delivery_route_stops TO service_role;
GRANT SELECT ON public.delivery_route_stops TO anon;
