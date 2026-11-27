CREATE OR REPLACE FUNCTION private.stock_status_counts(s text)
 RETURNS boolean LANGUAGE sql IMMUTABLE
AS $$ SELECT true $$;

CREATE OR REPLACE FUNCTION public.promote_freight_pending()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  -- Confirmação pelo link do cliente nunca confirma: só o admin confirma.
  IF current_setting('auravit.freight_hold', true) = '1' AND NEW.status = 'confirmed' THEN
    NEW.status := OLD.status;
    IF NEW.status NOT IN ('pending') THEN NEW.status := 'pending'; END IF;
    NEW.freight_pending := (coalesce(NEW.delivery_fee,0) <= 0 OR coalesce(NEW.delivery_type,'') = '');
    RETURN NEW;
  END IF;
  IF OLD.freight_pending AND coalesce(NEW.delivery_fee,0) > 0 AND coalesce(NEW.delivery_type,'') <> '' THEN
    NEW.freight_pending := false;
  END IF;
  RETURN NEW;
END $$;

-- Reserva estoque de pedidos abertos que ainda não seguram estoque
DO $$
DECLARE it public.order_items;
BEGIN
  FOR it IN
    SELECT oi.* FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
    WHERE NOT o.stock_skip
      AND COALESCE((SELECT sum(abs(boxes_delta)+abs(ampoules_delta)) FILTER (WHERE true) FROM (SELECT sum(boxes_delta) boxes_delta, sum(ampoules_delta) ampoules_delta FROM public.stock_movements m WHERE m.order_item_id = oi.id) s),0) = 0
  LOOP
    PERFORM private.stock_take_item(it, false);
  END LOOP;
END $$;