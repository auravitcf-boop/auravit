-- Árvore de categorias da loja: categoria > subcategoria > sub da sub (até 3 níveis), com ordem e ícone.
-- O produto aponta para um nó da árvore (category_id); products.category continua guardando o nome da
-- categoria principal (raiz), que é o que o menu, os carrosséis e as opções de ocultar usam.
-- products.subcategory segue sendo a dosagem/volume/versão do produto e não faz parte da árvore.

create table if not exists public.catalog_categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.catalog_categories(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  icon text not null default 'tag',
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists catalog_categories_sibling_name
  on public.catalog_categories (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(btrim(name)));
create index if not exists catalog_categories_parent_position on public.catalog_categories (parent_id, position);

grant select on public.catalog_categories to anon, authenticated;
grant insert, update, delete on public.catalog_categories to authenticated;
grant all on public.catalog_categories to service_role;
alter table public.catalog_categories enable row level security;

drop policy if exists "catalog_categories public read" on public.catalog_categories;
create policy "catalog_categories public read" on public.catalog_categories for select using (true);
drop policy if exists "catalog_categories admin insert" on public.catalog_categories;
create policy "catalog_categories admin insert" on public.catalog_categories for insert to authenticated
  with check (private.has_role(auth.uid(), 'admin'::app_role));
drop policy if exists "catalog_categories admin update" on public.catalog_categories;
create policy "catalog_categories admin update" on public.catalog_categories for update to authenticated
  using (private.has_role(auth.uid(), 'admin'::app_role)) with check (private.has_role(auth.uid(), 'admin'::app_role));
drop policy if exists "catalog_categories admin delete" on public.catalog_categories;
create policy "catalog_categories admin delete" on public.catalog_categories for delete to authenticated
  using (private.has_role(auth.uid(), 'admin'::app_role));

-- Nome da categoria principal (raiz) de um nó.
create or replace function private.catalog_root_name(p_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  with recursive up as (
    select c.id, c.parent_id, c.name, 0 as lvl from public.catalog_categories c where c.id = p_id
    union all
    select c.id, c.parent_id, c.name, up.lvl + 1 from public.catalog_categories c join up on c.id = up.parent_id where up.lvl < 5
  )
  select btrim(name) from up where parent_id is null limit 1
$$;

-- No máximo 3 níveis e nenhuma categoria dentro dela mesma.
create or replace function private.catalog_categories_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  d int := 1;
  cur uuid := new.parent_id;
begin
  new.name := btrim(new.name);
  while cur is not null loop
    if cur = new.id then raise exception 'Uma categoria não pode ficar dentro dela mesma'; end if;
    d := d + 1;
    if d > 3 then raise exception 'Use no máximo 3 níveis de categoria'; end if;
    select c.parent_id into cur from public.catalog_categories c where c.id = cur;
  end loop;
  return new;
end $$;
drop trigger if exists trg_catalog_categories_check on public.catalog_categories;
create trigger trg_catalog_categories_check before insert or update of parent_id, name on public.catalog_categories
  for each row execute function private.catalog_categories_check();

-- Renomear uma categoria principal atualiza o nome guardado nos produtos e nas opções de ocultar.
create or replace function private.catalog_categories_after_rename()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.name is distinct from old.name and new.parent_id is null then
    update public.products set category = new.name where category_id in (
      with recursive down as (
        select new.id as id
        union all
        select c.id from public.catalog_categories c join down on c.parent_id = down.id
      ) select id from down
    );
    update public.app_settings set
      catalog_hidden_rows = array_replace(catalog_hidden_rows, old.name, new.name),
      catalog_hidden_tabs = array_replace(catalog_hidden_tabs, old.name, new.name);
  end if;
  return null;
end $$;
drop trigger if exists trg_catalog_categories_after_rename on public.catalog_categories;
create trigger trg_catalog_categories_after_rename after update of name on public.catalog_categories
  for each row execute function private.catalog_categories_after_rename();

alter table public.products
  add column if not exists category_id uuid references public.catalog_categories(id) on delete set null;
create index if not exists products_category_id on public.products (category_id);

-- O produto guarda o nome da raiz da categoria escolhida; se a categoria for apagada, fica "Sem categoria".
create or replace function private.products_sync_category()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.category_id is not null then
    new.category := coalesce(private.catalog_root_name(new.category_id), new.category);
  elsif tg_op = 'UPDATE' and old.category_id is not null then
    new.category := 'Sem categoria';
  end if;
  return new;
end $$;
drop trigger if exists trg_products_sync_category on public.products;
create trigger trg_products_sync_category before insert or update of category_id, category on public.products
  for each row execute function private.products_sync_category();

-- Árvore inicial: as categorias que já existem viram categorias principais,
-- e as subcategorias criadas no admin viram subcategorias delas.
insert into public.catalog_categories (name, position)
select s.name, row_number() over (order by s.name)
from (
  select distinct btrim(category) as name from public.products
  where coalesce(btrim(category), '') not in ('', 'Sem categoria', 'Geral')
  union
  select btrim(name) from public.categories where coalesce(btrim(name), '') not in ('', 'Sem categoria', 'Geral')
  union
  select btrim(category_name) from public.subcategories where coalesce(btrim(category_name), '') not in ('', 'Sem categoria', 'Geral')
) s
on conflict do nothing;

insert into public.catalog_categories (parent_id, name, position)
select r.id, btrim(s.name), row_number() over (partition by r.id order by s.name)
from public.subcategories s
join public.catalog_categories r on r.parent_id is null and lower(r.name) = lower(btrim(s.category_name))
on conflict do nothing;

-- Essas subcategorias agora moram na árvore; saem da lista de dosagens.
delete from public.subcategories s
using public.catalog_categories r
where r.parent_id is null and lower(r.name) = lower(btrim(s.category_name));

update public.products p set category_id = c.id
from public.catalog_categories c
where c.parent_id is null and lower(c.name) = lower(btrim(p.category)) and p.category_id is null;

-- A loja lê os produtos pela visão pública: ela passa a trazer o category_id.
create or replace view public.products_public with (security_invoker = true) as
select id, name, description, category, subcategory, brand, price, list_price, promo_price, ampoule_price,
  ampoule_list_price, ampoule_promo_price, image, available, featured, public_visible, doses_per_unit,
  weeks_per_dose, stock, stock_quantity, created_at, units_per_box, closed_boxes, loose_ampoules, product_type,
  details, related_product_ids, sort_order, category_id
from public.products
where public_visible = true;

create or replace function public.get_compre_junto_hidden()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'description', p.description, 'category', p.category,
    'subcategory', p.subcategory, 'brand', p.brand, 'price', p.price, 'list_price', p.list_price,
    'promo_price', p.promo_price, 'ampoule_price', p.ampoule_price, 'ampoule_list_price', p.ampoule_list_price,
    'ampoule_promo_price', p.ampoule_promo_price, 'image', p.image, 'available', p.available,
    'featured', p.featured, 'public_visible', p.public_visible, 'doses_per_unit', p.doses_per_unit,
    'weeks_per_dose', p.weeks_per_dose, 'stock', p.stock, 'stock_quantity', p.stock_quantity,
    'created_at', p.created_at, 'units_per_box', p.units_per_box, 'closed_boxes', p.closed_boxes,
    'loose_ampoules', p.loose_ampoules, 'product_type', p.product_type, 'details', p.details,
    'related_product_ids', p.related_product_ids, 'category_id', p.category_id
  )), '[]'::jsonb)
  from public.products p
  where p.available and not p.public_visible
    and exists (select 1 from public.products v where v.public_visible and p.id = any (v.related_product_ids));
$$;
