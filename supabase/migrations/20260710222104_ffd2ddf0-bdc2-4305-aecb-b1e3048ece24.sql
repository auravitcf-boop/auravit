
-- Stock quantity control with auto-preorder when depleted
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS stock_quantity integer;

CREATE OR REPLACE FUNCTION public.enforce_stock_preorder()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.stock_quantity IS NOT NULL AND NEW.stock_quantity <= 0 THEN
    NEW.stock := 'preorder';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_enforce_stock_preorder ON public.products;
CREATE TRIGGER trg_products_enforce_stock_preorder
BEFORE INSERT OR UPDATE OF stock_quantity, stock ON public.products
FOR EACH ROW EXECUTE FUNCTION public.enforce_stock_preorder();

-- Rebuild the public view to expose stock_quantity
DROP VIEW IF EXISTS public.products_public;
CREATE VIEW public.products_public AS
SELECT id, name, description, category, subcategory, brand, price,
  shipping_cost, box_price, box_shipping_cost, units_per_box, image,
  available, featured, public_visible, doses_per_unit, weeks_per_dose,
  stock, stock_quantity, created_at, updated_at
FROM public.products
WHERE public_visible = true;

GRANT SELECT ON public.products_public TO anon, authenticated;
