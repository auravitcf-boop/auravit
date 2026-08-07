
drop policy if exists "products public read visible" on public.products;
create policy "products public read visible" on public.products
  for select to anon, authenticated
  using (public_visible = true);
revoke insert, update, delete on public.products from anon;
