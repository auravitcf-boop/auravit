create or replace function public.route_token_valid(_route_id uuid, _token text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.delivery_routes r
    where r.id = _route_id
      and r.secure_token is not null
      and r.secure_token = _token
      and r.released = true
      and (r.expires_at is null or r.expires_at > now())
  )
$$;

create or replace function public.get_route_by_token(_route_id uuid, _token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.route_token_valid(_route_id, _token) then (
    select to_jsonb(x) from (
      select r.id, r.deliverer_id, r.name, r.route_date, r.released, r.status, r.notes,
             r.secure_token, r.expires_at, r.created_at,
             jsonb_build_object('name', d.name) as deliverers,
             coalesce((
               select jsonb_agg(to_jsonb(s) order by s.position)
               from public.delivery_route_stops s where s.route_id = r.id
             ), '[]'::jsonb) as delivery_route_stops
      from public.delivery_routes r
      left join public.deliverers d on d.id = r.deliverer_id
      where r.id = _route_id
    ) x
  ) else null end
$$;

create or replace function public.stop_done_by_token(_stop_id uuid, _route_id uuid, _token text, _done boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.route_token_valid(_route_id, _token) then
    raise exception 'invalid token';
  end if;
  update public.delivery_route_stops set done = _done where id = _stop_id and route_id = _route_id;
end $$;

create or replace function public.stop_payment_by_token(_stop_id uuid, _route_id uuid, _token text, _method text, _installments integer)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.route_token_valid(_route_id, _token) then
    raise exception 'invalid token';
  end if;
  update public.delivery_route_stops
     set payment_method = _method, installments = _installments
   where id = _stop_id and route_id = _route_id;
end $$;

revoke all on function public.route_token_valid(uuid, text) from public, anon, authenticated;
grant execute on function public.get_route_by_token(uuid, text) to anon, authenticated;
grant execute on function public.stop_done_by_token(uuid, uuid, text, boolean) to anon, authenticated;
grant execute on function public.stop_payment_by_token(uuid, uuid, text, text, integer) to anon, authenticated;