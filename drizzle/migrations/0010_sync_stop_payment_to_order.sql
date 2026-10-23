CREATE OR REPLACE FUNCTION public.sync_stop_payment_to_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.order_id IS NOT NULL AND (NEW.payment_method IS DISTINCT FROM OLD.payment_method OR NEW.installments IS DISTINCT FROM OLD.installments) THEN
    UPDATE public.orders
       SET payment_method = COALESCE(NEW.payment_method, payment_method),
           installments = CASE WHEN NEW.payment_method = 'cartao' THEN NEW.installments ELSE NULL END
     WHERE id = NEW.order_id;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_stop_payment_to_order() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_stop_payment_sync ON public.delivery_route_stops;
CREATE TRIGGER trg_stop_payment_sync AFTER UPDATE ON public.delivery_route_stops
FOR EACH ROW EXECUTE FUNCTION public.sync_stop_payment_to_order();