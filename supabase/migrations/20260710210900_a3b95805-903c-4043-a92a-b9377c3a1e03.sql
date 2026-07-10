-- Grants faltantes nas tabelas do comparador (RLS já cobre com has_role admin)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_cities TO authenticated;
GRANT ALL ON public.comp_cities TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_stores TO authenticated;
GRANT ALL ON public.comp_stores TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_freighters TO authenticated;
GRANT ALL ON public.comp_freighters TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_prices TO authenticated;
GRANT ALL ON public.comp_prices TO service_role;