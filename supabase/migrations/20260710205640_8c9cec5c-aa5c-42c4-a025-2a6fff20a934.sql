
ALTER TABLE public.comp_prices DROP CONSTRAINT IF EXISTS comp_prices_product_id_fkey;
DELETE FROM public.comp_prices WHERE product_id NOT IN (SELECT id FROM public.products);
ALTER TABLE public.comp_prices
  ADD CONSTRAINT comp_prices_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;
DROP TABLE IF EXISTS public.comp_products;
