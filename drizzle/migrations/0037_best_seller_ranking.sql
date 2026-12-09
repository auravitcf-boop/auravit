CREATE OR REPLACE FUNCTION public.get_best_seller_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(s.product_id ORDER BY s.units DESC, s.orders DESC, s.product_id), '{}')
  FROM (
    SELECT oi.product_id, SUM(oi.quantity) AS units, COUNT(DISTINCT oi.order_id) AS orders
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    JOIN public.products p ON p.id = oi.product_id
    WHERE o.status IN ('confirmed', 'delivering', 'dispatched', 'delivered')
      AND p.public_visible
    GROUP BY oi.product_id
  ) s;
$$;

REVOKE ALL ON FUNCTION public.get_best_seller_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_best_seller_ids() TO anon, authenticated, service_role;