CREATE OR REPLACE FUNCTION private.get_order_by_token_impl(_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  result jsonb;
BEGIN
  IF _token IS NULL OR _token !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;

  SELECT to_jsonb(o) || jsonb_build_object(
    'order_items', COALESCE(
      (SELECT jsonb_agg(to_jsonb(oi) ORDER BY oi.created_at, oi.id)
       FROM public.order_items oi
       WHERE oi.order_id = o.id),
      '[]'::jsonb
    )
  )
  INTO result
  FROM public.orders o
  WHERE o.secure_token::text = _token
  LIMIT 1;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION private.get_order_by_token_impl(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.get_order_by_token_impl(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_order_by_token(_token text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.get_order_by_token_impl(_token)
$$;

REVOKE ALL ON FUNCTION public.get_order_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_by_token(text) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Allow anonymous read by secure_token" ON public.orders;
DROP POLICY IF EXISTS "Allow anonymous read items by order secure_token" ON public.order_items;
REVOKE SELECT ON public.orders FROM anon;
REVOKE SELECT ON public.order_items FROM anon;