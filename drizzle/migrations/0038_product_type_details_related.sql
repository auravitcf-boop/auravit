-- Tipo do produto (medicamento, perfume ou outro), detalhes por tipo e "Compre junto".
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS product_type text NOT NULL DEFAULT 'medicine';
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_product_type_check;
ALTER TABLE public.products ADD CONSTRAINT products_product_type_check CHECK (product_type IN ('medicine', 'perfume', 'other'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS related_product_ids uuid[] NOT NULL DEFAULT '{}'::uuid[];

-- Perfumes já cadastrados passam a ser do tipo perfume.
UPDATE public.products SET product_type = 'perfume'
WHERE product_type = 'medicine' AND category ILIKE '%perfum%';

-- A vitrine lê pela view pública (sem custos): ela passa a trazer os campos novos.
DROP VIEW IF EXISTS public.products_public;
CREATE VIEW public.products_public WITH (security_invoker = true) AS
SELECT id, name, description, category, subcategory, brand,
  price, list_price, promo_price,
  ampoule_price, ampoule_list_price, ampoule_promo_price,
  image, available, featured, public_visible,
  doses_per_unit, weeks_per_dose, stock, stock_quantity, created_at, units_per_box,
  closed_boxes, loose_ampoules,
  product_type, details, related_product_ids
FROM public.products
WHERE public_visible = true;
GRANT SELECT ON public.products_public TO anon, authenticated;
