-- Marcas: categoria principal escolhida no admin (só organiza o painel; a loja não usa).
ALTER TABLE public.brands
  ADD COLUMN IF NOT EXISTS category_id uuid
  REFERENCES public.catalog_categories(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';
