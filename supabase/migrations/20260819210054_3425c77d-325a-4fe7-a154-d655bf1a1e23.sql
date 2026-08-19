-- Drop existing types and recreate with waiting_client
DO $$ BEGIN
    ALTER TYPE public.order_status ADD VALUE 'waiting_client';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add secure_token and origin to orders
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS secure_token UUID DEFAULT gen_random_uuid(),
ADD COLUMN IF NOT EXISTS origin TEXT DEFAULT 'site' CHECK (origin IN ('site', 'link'));

-- Create index for secure_token lookups
CREATE INDEX IF NOT EXISTS idx_orders_secure_token ON public.orders(secure_token);

-- Grant SELECT on orders and items for anonymous users via token
-- We'll use a policy for this.
CREATE POLICY "Allow anonymous read by secure_token" ON public.orders
FOR SELECT TO anon
USING (secure_token IS NOT NULL);

CREATE POLICY "Allow anonymous read items by order secure_token" ON public.order_items
FOR SELECT TO anon
USING (
  order_id IN (
    SELECT id FROM public.orders WHERE secure_token IS NOT NULL
  )
);

-- Grants
GRANT SELECT ON public.orders TO anon;
GRANT SELECT ON public.order_items TO anon;
GRANT SELECT ON public.orders TO authenticated;
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.orders TO service_role;
GRANT ALL ON public.order_items TO service_role;
