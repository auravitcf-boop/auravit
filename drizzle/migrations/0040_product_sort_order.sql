-- Ordem manual da vitrine: o admin arrasta os produtos e a loja mostra nessa ordem.
-- Produto sem posição (recém-criado) aparece primeiro, do mais novo para o mais antigo.
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sort_order integer;

-- Começa com a ordem que a loja já mostrava (mais novos primeiro).
UPDATE public.products p SET sort_order = s.rn
FROM (SELECT id, row_number() OVER (ORDER BY created_at DESC) AS rn FROM public.products) s
WHERE p.id = s.id AND p.sort_order IS NULL;

-- A vitrine lê pela view pública: ela passa a trazer a posição (coluna nova no fim).
CREATE OR REPLACE VIEW public.products_public WITH (security_invoker = true) AS
SELECT id, name, description, category, subcategory, brand,
  price, list_price, promo_price,
  ampoule_price, ampoule_list_price, ampoule_promo_price,
  image, available, featured, public_visible,
  doses_per_unit, weeks_per_dose, stock, stock_quantity, created_at, units_per_box,
  closed_boxes, loose_ampoules,
  product_type, details, related_product_ids,
  sort_order
FROM public.products
WHERE public_visible = true;
GRANT SELECT ON public.products_public TO anon, authenticated;

-- Salva a ordem de uma vez. Roda com a permissão de quem chama (security invoker): só o admin,
-- que pode alterar produtos pelo RLS, consegue mudar algo.
CREATE OR REPLACE FUNCTION public.set_product_order(p_ids uuid[])
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path TO ''
AS $function$
  update public.products p
  set sort_order = o.ord
  from unnest(p_ids) with ordinality as o(id, ord)
  where p.id = o.id and p.sort_order is distinct from o.ord;
$function$;

REVOKE ALL ON FUNCTION public.set_product_order(uuid[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_product_order(uuid[]) FROM anon; -- o Supabase dá ao anon por padrão
GRANT EXECUTE ON FUNCTION public.set_product_order(uuid[]) TO authenticated;
