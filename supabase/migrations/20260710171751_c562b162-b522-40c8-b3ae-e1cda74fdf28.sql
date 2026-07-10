
-- Roles enum & tables
create type public.app_role as enum ('admin','user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  created_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique(user_id, role)
);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- Bootstrap: first signup becomes admin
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
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Categories
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

-- Products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  category text not null default 'Geral',
  price numeric not null default 0,
  cost_price numeric not null default 0,
  shipping_cost numeric not null default 0,
  box_price numeric,
  box_cost_price numeric,
  box_shipping_cost numeric,
  units_per_box int,
  image text default '',
  available boolean not null default true,
  featured boolean not null default false,
  public_visible boolean not null default true,
  doses_per_unit numeric not null default 1,
  weeks_per_dose numeric not null default 1,
  stock text not null default 'ready',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Clients
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp text not null default '',
  created_at timestamptz not null default now()
);

-- Orders
create type public.order_status as enum ('pending','confirmed','completed','cancelled');
create type public.discount_type as enum ('none','amount','percent');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  client_name text not null,
  client_phone text not null default '',
  status order_status not null default 'pending',
  subtotal numeric not null default 0,
  discount_type discount_type not null default 'none',
  discount_value numeric not null default 0,
  discount_amount numeric not null default 0,
  total numeric not null default 0,
  notes text default '',
  follow_up_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  price numeric not null default 0,
  quantity numeric not null default 1,
  variant text not null default 'unit',
  doses_per_unit numeric not null default 1,
  weeks_per_dose numeric not null default 1,
  item_discount_type discount_type not null default 'none',
  item_discount_value numeric not null default 0,
  line_total numeric not null default 0,
  created_at timestamptz not null default now()
);

-- Expenses
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  item text not null,
  quantity numeric not null default 1,
  unit_value numeric not null default 0,
  total_value numeric not null default 0,
  supplier text default '',
  payment_method text not null default 'pix',
  notes text default '',
  purchased_at date not null default (now()::date),
  created_at timestamptz not null default now()
);

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger t_products_updated before update on public.products
for each row execute function public.set_updated_at();
create trigger t_orders_updated before update on public.orders
for each row execute function public.set_updated_at();

-- GRANTS
grant select on public.products to anon;
grant select on public.categories to anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.clients to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select, insert, update, delete on public.order_items to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant all on public.profiles, public.user_roles, public.categories, public.products,
  public.clients, public.orders, public.order_items, public.expenses to service_role;

-- RLS
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.clients enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.expenses enable row level security;

-- profiles: read own, admin reads all
create policy "profiles self read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "profiles self update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- user_roles: user reads own; admin manages all
create policy "roles read own" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "roles admin manage" on public.user_roles for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

-- categories: public read; admin write
create policy "categories public read" on public.categories for select using (true);
create policy "categories admin write" on public.categories for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- products: public read visible; admin full
create policy "products public read" on public.products for select
  using (public_visible = true or public.has_role(auth.uid(),'admin'));
create policy "products admin write" on public.products for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- clients/orders/order_items/expenses: admin only
create policy "clients admin" on public.clients for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "orders admin" on public.orders for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "order_items admin" on public.order_items for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "expenses admin" on public.expenses for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- Allow public (anon) INSERT of orders + items from the storefront (WhatsApp checkout)
-- so visitors can place orders without an account.
create policy "orders public insert" on public.orders for insert to anon with check (true);
create policy "order_items public insert" on public.order_items for insert to anon with check (true);
create policy "clients public insert" on public.clients for insert to anon with check (true);
grant insert on public.orders, public.order_items, public.clients to anon;
