
ALTER TABLE public.delivery_route_stops ADD COLUMN IF NOT EXISTS payment_method_2 text;
ALTER TABLE public.delivery_route_stops ADD COLUMN IF NOT EXISTS amount_2 numeric;
ALTER TABLE public.delivery_route_stops ADD COLUMN IF NOT EXISTS installments_2 integer;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_route_stops TO authenticated;
GRANT SELECT ON public.delivery_route_stops TO anon;
