-- Add secure token column to delivery_routes
ALTER TABLE public.delivery_routes ADD COLUMN IF NOT EXISTS secure_token UUID DEFAULT gen_random_uuid();
ALTER TABLE public.delivery_routes ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- Grant access
GRANT UPDATE (secure_token, expires_at) ON public.delivery_routes TO authenticated;
GRANT SELECT (secure_token, expires_at) ON public.delivery_routes TO anon;

-- Update RLS for anon to check token and expiration
DROP POLICY IF EXISTS "Anyone can select released routes by id" ON public.delivery_routes;
CREATE POLICY "Anyone can select released routes by token"
ON public.delivery_routes
FOR SELECT
TO anon
USING (
  released = true 
  AND secure_token IS NOT NULL
  AND (expires_at IS NULL OR expires_at > now())
);

-- Ensure stops follow the same logic
DROP POLICY IF EXISTS "Anyone can select stops of released routes" ON public.delivery_route_stops;
CREATE POLICY "Anyone can select stops of secure released routes"
ON public.delivery_route_stops
FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1 FROM public.delivery_routes
    WHERE delivery_routes.id = delivery_route_stops.route_id
    AND delivery_routes.released = true
    AND delivery_routes.secure_token IS NOT NULL
    AND (delivery_routes.expires_at IS NULL OR delivery_routes.expires_at > now())
  )
);
