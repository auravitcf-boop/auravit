
-- 1) Fecha o caminho de checkout anônimo: pedidos exigem login
drop policy if exists "orders public insert" on public.orders;
drop policy if exists "order_items public insert" on public.order_items;
drop policy if exists "clients public insert" on public.clients;

-- 2) Restringe execução de funções SECURITY DEFINER expostas em public
revoke execute on function public.has_role(uuid, app_role) from anon, authenticated, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- 3) Impede price tampering: força preço/desconto/total a partir da tabela products
create or replace function public.enforce_order_item_price()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean := false;
  prod record;
  expected_price numeric;
begin
  if auth.uid() is not null then
    is_admin := private.has_role(auth.uid(), 'admin'::app_role);
  end if;

  if is_admin then
    -- Admin pode ajustar preço/desconto; ainda assim mantemos line_total consistente
    if new.quantity is null or new.quantity <= 0 then
      raise exception 'invalid quantity';
    end if;
    if new.price is null or new.price < 0 then
      raise exception 'invalid price';
    end if;
    new.line_total := round(new.price * new.quantity, 2);
    return new;
  end if;

  if new.product_id is null then
    raise exception 'product_id is required';
  end if;

  select id, price, box_price into prod
  from public.products
  where id = new.product_id;

  if not found then
    raise exception 'product not found';
  end if;

  if new.variant = 'box' and prod.box_price is not null then
    expected_price := prod.box_price;
  else
    expected_price := prod.price;
  end if;

  if new.quantity is null or new.quantity <= 0 or new.quantity > 10000 then
    raise exception 'invalid quantity';
  end if;

  -- Canoniza os valores enviados pelo cliente
  new.price := expected_price;
  new.item_discount_type := 'none';
  new.item_discount_value := 0;
  new.line_total := round(expected_price * new.quantity, 2);

  return new;
end;
$$;

revoke execute on function public.enforce_order_item_price() from anon, authenticated, public;

drop trigger if exists trg_order_items_enforce_price on public.order_items;
create trigger trg_order_items_enforce_price
before insert or update on public.order_items
for each row execute function public.enforce_order_item_price();

-- 4) Impede spoofing de cliente no pedido para não-admin
create or replace function public.enforce_order_client_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean := false;
  owner uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  is_admin := private.has_role(auth.uid(), 'admin'::app_role);
  if is_admin then
    return new;
  end if;

  select user_id into owner from public.clients where id = new.client_id;
  if owner is null or owner <> auth.uid() then
    raise exception 'client does not belong to current user';
  end if;

  -- Cliente comum não pode marcar follow-up como concluído nem forçar status finais
  new.follow_up_done := false;
  if new.status not in ('pending', 'confirmed') then
    new.status := 'pending';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_order_client_ownership() from anon, authenticated, public;

drop trigger if exists trg_orders_enforce_client on public.orders;
create trigger trg_orders_enforce_client
before insert on public.orders
for each row execute function public.enforce_order_client_ownership();
