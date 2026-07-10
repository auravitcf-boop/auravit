
-- 1. Vínculo user ↔ cliente
alter table public.clients add column if not exists user_id uuid unique references auth.users(id) on delete set null;
create index if not exists clients_user_id_idx on public.clients(user_id);

-- 2. Novos status de pedido
alter type public.order_status add value if not exists 'received';
alter type public.order_status add value if not exists 'separating';
alter type public.order_status add value if not exists 'delivering';
alter type public.order_status add value if not exists 'delivered';

-- 3. Favoritos
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, product_id)
);

grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;

alter table public.favorites enable row level security;

create policy "favorites self manage" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4. Trigger: novo signup também cria ficha de cliente (para não-admins)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare admins_count int;
begin
  insert into public.profiles(id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'name',''), new.email)
  on conflict (id) do nothing;

  select count(*) into admins_count from public.user_roles where role = 'admin';
  if admins_count = 0 then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles(user_id, role) values (new.id, 'user') on conflict do nothing;
    -- Cria ficha de cliente para não-admin
    insert into public.clients(name, whatsapp, user_id)
    values (
      coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)),
      coalesce(new.raw_user_meta_data->>'whatsapp',''),
      new.id
    )
    on conflict (user_id) do nothing;
  end if;
  return new;
end $$;

-- 5. RLS: cliente vê o próprio cadastro e cria/edita nome/whatsapp
drop policy if exists "clients self read" on public.clients;
create policy "clients self read" on public.clients for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

drop policy if exists "clients self update" on public.clients;
create policy "clients self update" on public.clients for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 6. RLS: pedidos — cliente vê e cria os próprios
drop policy if exists "orders self read" on public.orders;
create policy "orders self read" on public.orders for select to authenticated
  using (
    public.has_role(auth.uid(),'admin')
    or client_id in (select id from public.clients where user_id = auth.uid())
  );

drop policy if exists "orders self insert" on public.orders;
create policy "orders self insert" on public.orders for insert to authenticated
  with check (
    public.has_role(auth.uid(),'admin')
    or client_id in (select id from public.clients where user_id = auth.uid())
  );

-- 7. RLS: order_items — visíveis se pedido é do próprio cliente ou admin
drop policy if exists "order_items self read" on public.order_items;
create policy "order_items self read" on public.order_items for select to authenticated
  using (
    public.has_role(auth.uid(),'admin')
    or order_id in (
      select o.id from public.orders o
      join public.clients c on c.id = o.client_id
      where c.user_id = auth.uid()
    )
  );

drop policy if exists "order_items self insert" on public.order_items;
create policy "order_items self insert" on public.order_items for insert to authenticated
  with check (
    public.has_role(auth.uid(),'admin')
    or order_id in (
      select o.id from public.orders o
      join public.clients c on c.id = o.client_id
      where c.user_id = auth.uid()
    )
  );

-- 8. Backfill: cria ficha de cliente para usuários não-admin já existentes
insert into public.clients (name, whatsapp, user_id)
select coalesce(p.name, split_part(p.email,'@',1)), '', p.id
from public.profiles p
where not exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin')
  and not exists (select 1 from public.clients c where c.user_id = p.id)
on conflict (user_id) do nothing;
