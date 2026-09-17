CREATE OR REPLACE FUNCTION private.get_route_by_token_impl(_route_id uuid, _token text)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT CASE WHEN public.route_token_valid(_route_id,_token) THEN (
    SELECT to_jsonb(x)
    FROM (
      SELECT r.id,r.deliverer_id,r.name,r.route_date,r.released,r.status,r.notes,
             r.secure_token,r.expires_at,r.started_at,r.created_at,
             jsonb_build_object('name',d.name) deliverers,
             CASE
               WHEN r.started_at IS NOT NULL THEN COALESCE((
                 SELECT jsonb_agg(to_jsonb(s) ORDER BY s.position)
                 FROM public.delivery_route_stops s
                 WHERE s.route_id=r.id
               ),'[]'::jsonb)
               ELSE '[]'::jsonb
             END delivery_route_stops
      FROM public.delivery_routes r
      LEFT JOIN public.deliverers d ON d.id=r.deliverer_id
      WHERE r.id=_route_id
    ) x
  ) ELSE NULL END
$function$;

CREATE OR REPLACE FUNCTION private.stop_done_by_token_impl(_stop_id uuid, _route_id uuid, _token text, _done boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_order_id uuid;
BEGIN
  IF NOT public.route_token_valid(_route_id,_token) THEN
    RAISE EXCEPTION 'invalid token';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.delivery_routes
    WHERE id = _route_id AND started_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'route not started';
  END IF;
  UPDATE public.delivery_route_stops
  SET done=_done
  WHERE id=_stop_id AND route_id=_route_id
  RETURNING order_id INTO v_order_id;
  IF v_order_id IS NOT NULL THEN
    UPDATE public.orders
    SET status=CASE WHEN _done THEN 'delivered'::order_status ELSE 'delivering'::order_status END,
        updated_at=now()
    WHERE id=v_order_id AND status<>'cancelled'::order_status;
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION private.stop_payment_by_token_impl(_stop_id uuid, _route_id uuid, _token text, _method text, _installments integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.route_token_valid(_route_id,_token) THEN
    RAISE EXCEPTION 'invalid token';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.delivery_routes
    WHERE id = _route_id AND started_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'route not started';
  END IF;
  UPDATE public.delivery_route_stops
  SET payment_method=_method,installments=_installments
  WHERE id=_stop_id AND route_id=_route_id;
END
$function$;