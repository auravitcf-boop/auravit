alter table public.deliverers add column if not exists user_id uuid references auth.users(id) on delete set null;
create unique index if not exists deliverers_user_id_key on public.deliverers(user_id) where user_id is not null;

create or replace function public.is_my_deliverer(_deliverer_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.deliverers d where d.id = _deliverer_id and d.user_id = auth.uid())
$$;

create table if not exists public.delivery_routes (
  id uuid primary key default gen_random_uuid(),
  deliverer_id uuid not null references public.deliverers(id) on delete cascade,
  name text not null default 'Rota',
  route_date date not null default (now())::date,
  released boolean not null default false,
  status text not null default 'pending',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.delivery_routes to authenticated;
grant all on public.delivery_routes to service_role;
alter table public.delivery_routes enable row level security;

create policy "routes admin all" on public.delivery_routes for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role)) with check (public.has_role(auth.uid(), 'admin'::app_role));
create policy "routes deliverer read released" on public.delivery_routes for select to authenticated
  using (released and public.is_my_deliverer(deliverer_id));
create policy "routes deliverer update status" on public.delivery_routes for update to authenticated
  using (released and public.is_my_deliverer(deliverer_id)) with check (released and public.is_my_deliverer(deliverer_id));

create or replace function public.can_view_route(_route_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.delivery_routes r
    where r.id = _route_id
      and (public.has_role(auth.uid(), 'admin'::app_role)
           or (r.released and public.is_my_deliverer(r.deliverer_id)))
  )
$$;

create table if not exists public.delivery_route_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.delivery_routes(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  client_name text not null default '',
  whatsapp text not null default '',
  address text not null default '',
  amount numeric not null default 0,
  payment_method text,
  position integer not null default 0,
  done boolean not null default false,
  notes text default '',
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.delivery_route_stops to authenticated;
grant all on public.delivery_route_stops to service_role;
alter table public.delivery_route_stops enable row level security;

create policy "stops admin all" on public.delivery_route_stops for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role)) with check (public.has_role(auth.uid(), 'admin'::app_role));
create policy "stops deliverer read" on public.delivery_route_stops for select to authenticated
  using (public.can_view_route(route_id));
create policy "stops deliverer update" on public.delivery_route_stops for update to authenticated
  using (public.can_view_route(route_id)) with check (public.can_view_route(route_id));

create policy "deliverers self read" on public.deliverers for select to authenticated
  using (user_id = auth.uid());

create trigger delivery_routes_updated_at before update on public.delivery_routes
  for each row execute function public.set_updated_at();
