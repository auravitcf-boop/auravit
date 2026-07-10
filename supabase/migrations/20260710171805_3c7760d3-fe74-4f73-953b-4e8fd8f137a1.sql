
-- Restrict function execution
revoke execute on function public.has_role(uuid, app_role) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

alter function public.set_updated_at() set search_path = public;

-- Replace overly-permissive INSERT policies with a narrow rule tied to sensible defaults
drop policy "orders public insert" on public.orders;
drop policy "order_items public insert" on public.order_items;
drop policy "clients public insert" on public.clients;

create policy "orders public insert" on public.orders for insert to anon
  with check (status = 'pending' and follow_up_done = false);
create policy "order_items public insert" on public.order_items for insert to anon
  with check (exists (select 1 from public.orders o where o.id = order_id and o.status = 'pending'));
create policy "clients public insert" on public.clients for insert to anon
  with check (char_length(name) between 1 and 120 and char_length(whatsapp) between 1 and 40);
