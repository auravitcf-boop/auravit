ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_code text;
CREATE OR REPLACE FUNCTION public.track_order_by_code(_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c text; r record; n int;
BEGIN
  c := lower(regexp_replace(coalesce(_code,''), '[^0-9a-fA-F]', '', 'g'));
  c := regexp_replace(lower(regexp_replace(upper(coalesce(_code,'')), '^[#\s]*AV', '')), '[^0-9a-f]', '', 'g');
  IF length(c) < 6 THEN RETURN NULL; END IF;
  SELECT count(*) INTO n FROM orders WHERE id::text LIKE c || '%';
  IF n <> 1 THEN RETURN NULL; END IF;
  SELECT id, status, delivery_type, tracking_code, created_at INTO r FROM orders WHERE id::text LIKE c || '%';
  RETURN jsonb_build_object('id', r.id, 'status', r.status, 'delivery_type', r.delivery_type, 'tracking_code', r.tracking_code, 'created_at', r.created_at);
END $$;
REVOKE ALL ON FUNCTION public.track_order_by_code(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_order_by_code(text) TO service_role;