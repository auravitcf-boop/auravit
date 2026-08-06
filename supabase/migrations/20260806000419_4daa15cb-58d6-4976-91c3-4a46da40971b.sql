alter table public.products add column if not exists list_price numeric;
alter table public.products add column if not exists box_list_price numeric;

grant select on public.products to anon;
grant select on public.products to authenticated;
grant all on public.products to service_role;

-- First drop the view to recreate it with new columns
drop view if exists public.products_public;

create view public.products_public as
select
    id, name, description, category, subcategory, brand,
    price, list_price, box_price, box_list_price, image,
    available, featured, public_visible, doses_per_unit, weeks_per_dose,
    stock, stock_quantity, created_at, units_per_box
from public.products
where public_visible = true;
