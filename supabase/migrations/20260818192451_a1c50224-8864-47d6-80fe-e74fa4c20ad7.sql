ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS whatsapp_template TEXT; 
GRANT SELECT, UPDATE ON public.app_settings TO authenticated; 
GRANT ALL ON public.app_settings TO service_role;
GRANT SELECT ON public.app_settings TO anon;