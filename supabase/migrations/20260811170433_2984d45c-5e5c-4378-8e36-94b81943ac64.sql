DROP VIEW IF EXISTS public.products_public;
CREATE VIEW public.products_public
WITH (security_invoker = true)
AS SELECT id, name, description, category, subcategory, brand,
  price, list_price,
  ampoule_price, ampoule_list_price,
  image, available, featured, public_visible,
  doses_per_unit, weeks_per_dose, stock, stock_quantity, created_at, units_per_box
FROM public.products
WHERE public_visible = true;
GRANT SELECT ON public.products_public TO anon, authenticated;