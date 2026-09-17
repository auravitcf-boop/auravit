ALTER TABLE public.delivery_routes
  ADD COLUMN IF NOT EXISTS started_at timestamptz;

CREATE OR REPLACE FUNCTION private.start_route_impl(
  _route_id uuid,
  _token text DEFAULT NULL,
  _phone text DEFAULT NULL
) RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_started_at timestamptz;
  v_allowed boolean := false;
  v_phone text;
BEGIN
  IF _token IS NOT NULL THEN
    v_allowed := public.route_token_valid(_route_id, _token);
  ELSIF _phone IS NOT NULL THEN
    v_phone := regexp_replace(_phone, '\D', '', 'g');
    SELECT EXISTS (
      SELECT 1
      FROM public.delivery_routes r
      JOIN public.deliverers d ON d.id = r.deliverer_id
      WHERE r.id = _route_id
        AND r.released
        AND d.active
        AND regexp_replace(COALESCE(d.phone, ''), '\D', '', 'g') = v_phone
    ) INTO v_allowed;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'route access denied';
  END IF;

  UPDATE public.delivery_routes
  SET started_at = COALESCE(started_at, now()), updated_at = now()
  WHERE id = _route_id
    AND released
    AND status <> 'archived'
  RETURNING started_at INTO v_started_at;

  IF v_started_at IS NULL THEN
    RAISE EXCEPTION 'route unavailable';
  END IF;

  UPDATE public.orders o
  SET status = 'delivering'::public.order_status,
      updated_at = now()
  WHERE o.id IN (
    SELECT s.order_id
    FROM public.delivery_route_stops s
    WHERE s.route_id = _route_id
      AND s.order_id IS NOT NULL
      AND NOT s.done
  )
    AND o.status NOT IN ('delivered'::public.order_status, 'cancelled'::public.order_status);

  RETURN v_started_at;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.start_route_by_token(_route_id uuid, _token text)
RETURNS timestamptz
LANGUAGE sql
SECURITY INVOKER
SET search_path = private
AS $fn$
  SELECT private.start_route_impl(_route_id, _token, NULL)
$fn$;

CREATE OR REPLACE FUNCTION public.start_route_by_phone(_route_id uuid, _phone text)
RETURNS timestamptz
LANGUAGE sql
SECURITY INVOKER
SET search_path = private
AS $fn$
  SELECT private.start_route_impl(_route_id, NULL, _phone)
$fn$;

CREATE OR REPLACE FUNCTION private.get_route_by_token_impl(_route_id uuid,_token text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=public
AS $fn$
  SELECT CASE WHEN public.route_token_valid(_route_id,_token) THEN (
    SELECT to_jsonb(x)
    FROM (
      SELECT r.id,r.deliverer_id,r.name,r.route_date,r.released,r.status,r.notes,
             r.secure_token,r.expires_at,r.started_at,r.created_at,
             jsonb_build_object('name',d.name) deliverers,
             COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.position)
                       FROM public.delivery_route_stops s
                       WHERE s.route_id=r.id),'[]'::jsonb) delivery_route_stops
      FROM public.delivery_routes r
      LEFT JOIN public.deliverers d ON d.id=r.deliverer_id
      WHERE r.id=_route_id
    ) x
  ) ELSE NULL END
$fn$;

REVOKE ALL ON FUNCTION private.start_route_impl(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.start_route_impl(uuid,text,text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.start_route_by_token(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.start_route_by_phone(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_route_by_token(uuid,text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_route_by_phone(uuid,text) TO anon, authenticated, service_role;