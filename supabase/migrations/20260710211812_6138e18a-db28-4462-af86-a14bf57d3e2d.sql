ALTER TABLE public.comp_stores ADD COLUMN IF NOT EXISTS whatsapp text, ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE public.comp_freighters ADD COLUMN IF NOT EXISTS whatsapp text;