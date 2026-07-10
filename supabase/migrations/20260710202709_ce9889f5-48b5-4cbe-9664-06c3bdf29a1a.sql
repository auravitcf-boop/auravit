-- 1) Public-safe view (no cost / margin columns), filtered to visible products
create or replace view public.products_public
with (security_invoker = false) as
select
  id, name, description, category,
  price, box_price, units_per_box,
  image, available, featured, public_visible,
  doses_per_unit, weeks_per_dose, stock,
  created_at, updated_at
from public.products
where public_visible = true;

-- Grant read on the safe view to anon + authenticated
grant select on public.products_public to anon, authenticated;

-- 2) Lock the base table down: drop the public read policy, replace with admin-only SELECT
drop policy if exists "products public read" on public.products;

drop policy if exists "products admin read" on public.products;
create policy "products admin read"
  on public.products
  for select
  to authenticated
  using (private.has_role(auth.uid(), 'admin'));

-- 3) Ensure anon has no direct grant on the base table
revoke select on public.products from anon;
revoke all    on public.products from public;

-- 4) Keep authenticated grant (RLS above restricts to admins), and service_role full access
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;