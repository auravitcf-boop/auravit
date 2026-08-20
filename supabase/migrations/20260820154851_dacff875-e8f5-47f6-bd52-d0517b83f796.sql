CREATE OR REPLACE FUNCTION public.stop_done_by_token(_stop_id uuid, _route_id uuid, _token text, _done boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_order_id uuid;
begin
  if not public.route_token_valid(_route_id, _token) then
    raise exception 'invalid token';
  end if;

  update public.delivery_route_stops set done = _done
   where id = _stop_id and route_id = _route_id
   returning order_id into v_order_id;

  if v_order_id is not null then
    update public.orders
       set status = case when _done then 'delivered'::order_status else 'delivering'::order_status end,
           updated_at = now()
     where id = v_order_id
       and status <> 'cancelled'::order_status;
  end if;
end $function$;