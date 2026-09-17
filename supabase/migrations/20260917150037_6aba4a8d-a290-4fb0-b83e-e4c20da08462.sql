CREATE OR REPLACE FUNCTION private.can_view_route_impl(_route_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS(
    SELECT 1
    FROM public.delivery_routes r
    JOIN public.deliverers d ON d.id = r.deliverer_id
    WHERE r.id = _route_id
      AND d.user_id = auth.uid()
      AND d.active
      AND r.released
      AND r.started_at IS NOT NULL
  )
$function$;