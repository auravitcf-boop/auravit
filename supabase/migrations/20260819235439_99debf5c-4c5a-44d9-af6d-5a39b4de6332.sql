-- Add pricing columns to delivery_base
ALTER TABLE public.delivery_base 
ADD COLUMN IF NOT EXISTS base_fee NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS km_rate NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS min_fee NUMERIC DEFAULT 0;

-- Refresh schema cache
NOTIFY pgrst, 'reload schema';
