-- Permitir que qualquer pessoa veja uma rota liberada se tiver o ID
grant select on public.delivery_routes to anon;
grant select on public.delivery_route_stops to anon;

-- Atualizar políticas de rotas para permitir acesso anônimo quando liberada
drop policy if exists "routes deliverer read released" on public.delivery_routes;
create policy "routes read released" on public.delivery_routes for select to anon, authenticated
  using (released);

-- Atualizar políticas de paradas para permitir acesso anônimo quando a rota está liberada
drop policy if exists "stops deliverer read" on public.delivery_route_stops;
create policy "stops read public" on public.delivery_route_stops for select to anon, authenticated
  using (
    exists (
      select 1 from public.delivery_routes r 
      where r.id = route_id and r.released
    )
  );

-- Permitir que entregadores anônimos marquem como concluído se a rota estiver liberada
grant update on public.delivery_route_stops to anon;
create policy "stops update public" on public.delivery_route_stops for update to anon, authenticated
  using (
    exists (
      select 1 from public.delivery_routes r 
      where r.id = route_id and r.released
    )
  )
  with check (
    exists (
      select 1 from public.delivery_routes r 
      where r.id = route_id and r.released
    )
  );