ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS min_subtotal numeric CHECK (min_subtotal IS NULL OR min_subtotal >= 0);
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS delivery_scope text NOT NULL DEFAULT 'any' CHECK (delivery_scope IN ('any','motoboy','carrier'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS promo_price numeric CHECK (promo_price IS NULL OR promo_price >= 0);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS ampoule_promo_price numeric CHECK (ampoule_promo_price IS NULL OR ampoule_promo_price >= 0);
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS unit_cost numeric;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS unit_shipping_cost numeric;

UPDATE public.order_items oi SET
  unit_cost = CASE WHEN oi.variant='unit' AND p.ampoule_cost_price IS NOT NULL THEN p.ampoule_cost_price ELSE p.cost_price END,
  unit_shipping_cost = CASE WHEN oi.variant='unit' AND p.ampoule_shipping_cost IS NOT NULL THEN p.ampoule_shipping_cost ELSE p.shipping_cost END
FROM public.products p WHERE p.id = oi.product_id AND oi.unit_cost IS NULL;

CREATE OR REPLACE FUNCTION public.snapshot_order_item_cost()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.product_id IS NOT DISTINCT FROM OLD.product_id AND NEW.variant IS NOT DISTINCT FROM OLD.variant THEN
    NEW.unit_cost := OLD.unit_cost; NEW.unit_shipping_cost := OLD.unit_shipping_cost; RETURN NEW;
  END IF;
  IF NEW.product_id IS NULL THEN NEW.unit_cost := COALESCE(NEW.unit_cost,0); NEW.unit_shipping_cost := COALESCE(NEW.unit_shipping_cost,0); RETURN NEW; END IF;
  SELECT cost_price, shipping_cost, ampoule_cost_price, ampoule_shipping_cost INTO p FROM public.products WHERE id = NEW.product_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  NEW.unit_cost := CASE WHEN NEW.variant='unit' AND p.ampoule_cost_price IS NOT NULL THEN p.ampoule_cost_price ELSE p.cost_price END;
  NEW.unit_shipping_cost := CASE WHEN NEW.variant='unit' AND p.ampoule_shipping_cost IS NOT NULL THEN p.ampoule_shipping_cost ELSE p.shipping_cost END;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_order_items_snapshot_cost BEFORE INSERT OR UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_order_item_cost();

CREATE OR REPLACE FUNCTION public.enforce_order_item_price()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
declare is_admin boolean := false; prod record; expected_price numeric;
begin
  if auth.uid() is not null then is_admin := private.has_role(auth.uid(), 'admin'::app_role); end if;
  if is_admin then
    if new.quantity is null or new.quantity <= 0 then raise exception 'invalid quantity'; end if;
    if new.price is null or new.price < 0 then raise exception 'invalid price'; end if;
    new.line_total := round(new.price * new.quantity, 2);
    return new;
  end if;
  if new.product_id is null then raise exception 'product_id is required'; end if;
  select id, price, ampoule_price, promo_price, ampoule_promo_price into prod from public.products where id = new.product_id;
  if not found then raise exception 'product not found'; end if;
  if new.variant = 'unit' and prod.ampoule_price is not null then
    expected_price := CASE WHEN prod.ampoule_promo_price > 0 AND prod.ampoule_promo_price < prod.ampoule_price THEN prod.ampoule_promo_price ELSE prod.ampoule_price END;
  else
    expected_price := CASE WHEN prod.promo_price > 0 AND prod.promo_price < prod.price THEN prod.promo_price ELSE prod.price END;
  end if;
  if new.quantity is null or new.quantity <= 0 or new.quantity > 10000 then raise exception 'invalid quantity'; end if;
  new.price := expected_price; new.item_discount_type := 'none'; new.item_discount_value := 0;
  new.line_total := round(expected_price * new.quantity, 2);
  return new;
end; $function$;

CREATE OR REPLACE FUNCTION public.enforce_coupon_rules()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c record; v_sub numeric;
BEGIN
  IF NEW.coupon_code IS NULL OR NEW.coupon_code IS NOT DISTINCT FROM OLD.coupon_code THEN RETURN NEW; END IF;
  SELECT * INTO c FROM public.coupons WHERE lower(code) = lower(NEW.coupon_code);
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT COALESCE(sum(line_total),0) INTO v_sub FROM public.order_items WHERE order_id = NEW.id;
  IF c.min_subtotal IS NOT NULL AND v_sub < c.min_subtotal THEN
    RAISE EXCEPTION 'Cupom válido para compras a partir de R$ %', to_char(c.min_subtotal, 'FM999G999G990D00');
  END IF;
  IF c.delivery_scope = 'motoboy' AND COALESCE(NEW.delivery_type,'') <> 'motoboy' THEN RAISE EXCEPTION 'Cupom válido só para entrega por motoboy'; END IF;
  IF c.delivery_scope = 'carrier' AND COALESCE(NEW.delivery_type,'') = 'motoboy' THEN RAISE EXCEPTION 'Cupom válido só para transportadora'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_orders_coupon_rules BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_coupon_rules();

CREATE OR REPLACE FUNCTION public.validate_coupon(_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $function$
DECLARE c record;
BEGIN
  SELECT * INTO c FROM public.coupons WHERE lower(code) = lower(trim(_code));
  IF NOT FOUND OR NOT c.active THEN RETURN jsonb_build_object('ok', false, 'error', 'Cupom inválido'); END IF;
  IF c.max_uses IS NOT NULL AND c.used_count >= c.max_uses THEN RETURN jsonb_build_object('ok', false, 'error', 'Cupom esgotado'); END IF;
  RETURN jsonb_build_object('ok', true, 'code', upper(c.code), 'type', c.type, 'value', c.value, 'minSubtotal', c.min_subtotal, 'deliveryScope', c.delivery_scope);
END $function$;