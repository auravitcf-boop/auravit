ALTER TABLE public.products RENAME COLUMN box_price TO ampoule_price;
ALTER TABLE public.products RENAME COLUMN box_list_price TO ampoule_list_price;
ALTER TABLE public.products RENAME COLUMN box_cost_price TO ampoule_cost_price;
ALTER TABLE public.products RENAME COLUMN box_shipping_cost TO ampoule_shipping_cost;

-- Troca de valores: o que era caixa vira o principal, o que era ampola vira a variação ampola
UPDATE public.products
SET price = ampoule_price,
    list_price = ampoule_list_price,
    cost_price = ampoule_cost_price,
    shipping_cost = ampoule_shipping_cost,
    ampoule_price = price,
    ampoule_list_price = list_price,
    ampoule_cost_price = cost_price,
    ampoule_shipping_cost = shipping_cost
WHERE ampoule_price IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enforce_order_item_price()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  is_admin boolean := false;
  prod record;
  expected_price numeric;
begin
  if auth.uid() is not null then
    is_admin := private.has_role(auth.uid(), 'admin'::app_role);
  end if;

  if is_admin then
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

  select id, price, ampoule_price into prod
  from public.products
  where id = new.product_id;

  if not found then
    raise exception 'product not found';
  end if;

  if new.variant = 'unit' and prod.ampoule_price is not null then
    expected_price := prod.ampoule_price;
  else
    expected_price := prod.price;
  end if;

  if new.quantity is null or new.quantity <= 0 or new.quantity > 10000 then
    raise exception 'invalid quantity';
  end if;

  new.price := expected_price;
  new.item_discount_type := 'none';
  new.item_discount_value := 0;
  new.line_total := round(expected_price * new.quantity, 2);

  return new;
end;
$function$;