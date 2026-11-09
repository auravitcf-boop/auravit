CREATE OR REPLACE FUNCTION private.get_order_by_token_impl(_token text)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'private'
AS $function$
DECLARE result jsonb;
BEGIN
  IF _token IS NULL OR _token !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN RETURN NULL; END IF;
  SELECT to_jsonb(o) || jsonb_build_object('order_items', COALESCE(
      (SELECT jsonb_agg(to_jsonb(oi) || jsonb_build_object('product_image', p.image) ORDER BY oi.created_at, oi.id)
       FROM public.order_items oi LEFT JOIN public.products p ON p.id = oi.product_id
       WHERE oi.order_id = o.id), '[]'::jsonb))
  INTO result FROM public.orders o WHERE o.secure_token::text = _token LIMIT 1;
  RETURN result;
END;
$function$;