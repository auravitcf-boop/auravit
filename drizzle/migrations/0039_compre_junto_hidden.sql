-- "Compre junto" pode sugerir produto oculto da loja, desde que esteja ativo para compra.
-- A loja não enxerga produtos ocultos (RLS + products_public), então esta função devolve só
-- os ocultos que estão no "Compre junto" de algum produto visível, sem colunas de custo.
CREATE OR REPLACE FUNCTION public.get_compre_junto_hidden()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'description', p.description, 'category', p.category,
    'subcategory', p.subcategory, 'brand', p.brand, 'price', p.price, 'list_price', p.list_price,
    'promo_price', p.promo_price, 'ampoule_price', p.ampoule_price, 'ampoule_list_price', p.ampoule_list_price,
    'ampoule_promo_price', p.ampoule_promo_price, 'image', p.image, 'available', p.available,
    'featured', p.featured, 'public_visible', p.public_visible, 'doses_per_unit', p.doses_per_unit,
    'weeks_per_dose', p.weeks_per_dose, 'stock', p.stock, 'stock_quantity', p.stock_quantity,
    'created_at', p.created_at, 'units_per_box', p.units_per_box, 'closed_boxes', p.closed_boxes,
    'loose_ampoules', p.loose_ampoules, 'product_type', p.product_type, 'details', p.details,
    'related_product_ids', p.related_product_ids
  )), '[]'::jsonb)
  from public.products p
  where p.available
    and not p.public_visible
    and exists (
      select 1 from public.products v
      where v.public_visible and p.id = any (v.related_product_ids)
    );
$function$;

REVOKE ALL ON FUNCTION public.get_compre_junto_hidden() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_compre_junto_hidden() TO anon, authenticated;
