
-- Add subcategory and brand columns to products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS subcategory text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS brand text NOT NULL DEFAULT '';

-- Subcategories lookup table (belongs to a category by name, mirroring the categories pattern)
CREATE TABLE IF NOT EXISTS public.subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_name, name)
);

GRANT SELECT ON public.subcategories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subcategories TO authenticated;
GRANT ALL ON public.subcategories TO service_role;

ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subcategories_public_read"
  ON public.subcategories FOR SELECT
  USING (true);

CREATE POLICY "subcategories_admin_insert"
  ON public.subcategories FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "subcategories_admin_update"
  ON public.subcategories FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "subcategories_admin_delete"
  ON public.subcategories FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Brands lookup table (flat list of names)
CREATE TABLE IF NOT EXISTS public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.brands TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.brands TO authenticated;
GRANT ALL ON public.brands TO service_role;

ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;

CREATE POLICY "brands_public_read"
  ON public.brands FOR SELECT
  USING (true);

CREATE POLICY "brands_admin_insert"
  ON public.brands FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "brands_admin_update"
  ON public.brands FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "brands_admin_delete"
  ON public.brands FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Rebuild products_public view to expose subcategory and brand
DROP VIEW IF EXISTS public.products_public;

CREATE VIEW public.products_public
WITH (security_invoker = true) AS
SELECT
  id, name, description, category, subcategory, brand,
  price, shipping_cost,
  box_price, box_shipping_cost, units_per_box,
  image, available, featured, public_visible,
  doses_per_unit, weeks_per_dose, stock,
  created_at, updated_at
FROM public.products
WHERE public_visible = true;

GRANT SELECT ON public.products_public TO anon, authenticated;
