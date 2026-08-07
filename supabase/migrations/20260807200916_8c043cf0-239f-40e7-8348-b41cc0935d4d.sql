
-- 1) Private helper functions (not exposed through the API)
create or replace function private.is_my_deliverer(_deliverer_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.deliverers d where d.id = _deliverer_id and d.user_id = auth.uid())
$$;
revoke all on function private.is_my_deliverer(uuid) from public;
grant execute on function private.is_my_deliverer(uuid) to authenticated, service_role;

create or replace function private.can_view_route(_route_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.delivery_routes r
    where r.id = _route_id
      and (private.has_role(auth.uid(), 'admin'::app_role)
           or private.is_my_deliverer(r.deliverer_id))
  )
$$;
revoke all on function private.can_view_route(uuid) from public;
grant execute on function private.can_view_route(uuid) to authenticated, service_role;

-- 2) Rewrite policies that referenced public.has_role / helpers
drop policy if exists "Admins can manage app settings" on public.app_settings;
create policy "Admins can manage app settings" on public.app_settings for all to authenticated
  using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));

drop policy if exists "brands_admin_insert" on public.brands;
create policy "brands_admin_insert" on public.brands for insert to authenticated with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "brands_admin_update" on public.brands;
create policy "brands_admin_update" on public.brands for update to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "brands_admin_delete" on public.brands;
create policy "brands_admin_delete" on public.brands for delete to authenticated using (private.has_role(auth.uid(),'admin'::app_role));

drop policy if exists "subcategories_admin_insert" on public.subcategories;
create policy "subcategories_admin_insert" on public.subcategories for insert to authenticated with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "subcategories_admin_update" on public.subcategories;
create policy "subcategories_admin_update" on public.subcategories for update to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "subcategories_admin_delete" on public.subcategories;
create policy "subcategories_admin_delete" on public.subcategories for delete to authenticated using (private.has_role(auth.uid(),'admin'::app_role));

drop policy if exists "comp_cities admin all" on public.comp_cities;
create policy "comp_cities admin all" on public.comp_cities for all to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "comp_freighters admin all" on public.comp_freighters;
create policy "comp_freighters admin all" on public.comp_freighters for all to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "comp_prices admin all" on public.comp_prices;
create policy "comp_prices admin all" on public.comp_prices for all to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "comp_stores admin all" on public.comp_stores;
create policy "comp_stores admin all" on public.comp_stores for all to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));

drop policy if exists "Admins manage google contacts settings" on public.google_contacts_settings;
create policy "Admins manage google contacts settings" on public.google_contacts_settings for all to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "Admins read google contacts sync log" on public.google_contacts_sync_log;
create policy "Admins read google contacts sync log" on public.google_contacts_sync_log for select to authenticated using (private.has_role(auth.uid(),'admin'::app_role));

-- 3) Delivery: remove all anonymous/public access
drop policy if exists "Qualquer pessoa pode checar se entregador existe por telefone" on public.deliverers;
drop policy if exists "Visualização pública via token" on public.delivery_routes;
drop policy if exists "routes read released" on public.delivery_routes;
drop policy if exists "stops read public" on public.delivery_route_stops;
drop policy if exists "stops update public" on public.delivery_route_stops;
drop policy if exists "Visualização pública de paradas via rota liberada" on public.delivery_route_stops;

drop policy if exists "routes admin all" on public.delivery_routes;
create policy "routes admin all" on public.delivery_routes for all to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "routes deliverer update status" on public.delivery_routes;
create policy "routes deliverer update status" on public.delivery_routes for update to authenticated
  using (released and private.is_my_deliverer(deliverer_id)) with check (released and private.is_my_deliverer(deliverer_id));

drop policy if exists "stops admin all" on public.delivery_route_stops;
create policy "stops admin all" on public.delivery_route_stops for all to authenticated using (private.has_role(auth.uid(),'admin'::app_role)) with check (private.has_role(auth.uid(),'admin'::app_role));
drop policy if exists "stops deliverer update" on public.delivery_route_stops;
create policy "stops deliverer update" on public.delivery_route_stops for update to authenticated
  using (private.can_view_route(route_id)) with check (private.can_view_route(route_id));

revoke all on public.deliverers from anon;
revoke all on public.delivery_routes from anon;
revoke all on public.delivery_route_stops from anon;

-- 4) Drop public helper functions now unused
drop function if exists public.can_view_route(uuid);
drop function if exists public.is_my_deliverer(uuid);
drop function if exists public.has_role(uuid, app_role);

-- 5) Trigger-only functions must not be callable through the API
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.enforce_stock_preorder() from public, anon, authenticated;
revoke all on function public.log_order_status_change() from public, anon, authenticated;
revoke all on function public.enforce_order_item_price() from public, anon, authenticated;
revoke all on function public.enforce_order_client_ownership() from public, anon, authenticated;

-- 6) View must run with the caller's permissions
alter view public.products_public set (security_invoker = on);
