ALTER TABLE public.delivery_routes ADD COLUMN secure_token text;
ALTER TABLE public.delivery_routes ADD COLUMN expires_at timestamp with time zone;
GRANT ALL ON public.delivery_routes TO authenticated, service_role, anon;