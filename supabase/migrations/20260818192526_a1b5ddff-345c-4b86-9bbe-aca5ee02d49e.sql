ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS whatsapp_template TEXT;
GRANT SELECT, UPDATE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
GRANT SELECT ON public.orders TO anon;