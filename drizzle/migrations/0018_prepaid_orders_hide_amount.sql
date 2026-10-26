ALTER TABLE public.delivery_route_stops ADD COLUMN IF NOT EXISTS prepaid boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.stop_apply_prepaid() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.order_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.order_id IS DISTINCT FROM OLD.order_id) THEN
    SELECT COALESCE(payment_received, false) INTO NEW.prepaid FROM public.orders WHERE id = NEW.order_id;
    NEW.prepaid := COALESCE(NEW.prepaid, false);
  END IF;
  IF NEW.prepaid THEN
    NEW.amount := 0; NEW.payment_method := NULL; NEW.installments := NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_stop_apply_prepaid ON public.delivery_route_stops;
CREATE TRIGGER trg_stop_apply_prepaid BEFORE INSERT OR UPDATE ON public.delivery_route_stops
FOR EACH ROW EXECUTE FUNCTION public.stop_apply_prepaid();

CREATE OR REPLACE FUNCTION public.guard_order_payment_received() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.payment_received IS DISTINCT FROM OLD.payment_received
     AND current_user IN ('authenticated','anon')
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    NEW.payment_received := OLD.payment_received;
  END IF;
  IF NEW.payment_received AND NOT COALESCE(OLD.payment_received,false) AND NEW.paid_at IS NULL THEN
    NEW.paid_at := now();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_order_payment_received ON public.orders;
CREATE TRIGGER trg_guard_order_payment_received BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.guard_order_payment_received();

CREATE OR REPLACE FUNCTION public.propagate_order_prepaid() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.payment_received IS DISTINCT FROM OLD.payment_received THEN
    IF NEW.payment_received THEN
      UPDATE public.delivery_route_stops SET prepaid = true WHERE order_id = NEW.id;
    ELSE
      UPDATE public.delivery_route_stops SET prepaid = false, amount = NEW.total, payment_method = NEW.payment_method, installments = NEW.installments WHERE order_id = NEW.id;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_propagate_order_prepaid ON public.orders;
CREATE TRIGGER trg_propagate_order_prepaid AFTER UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.propagate_order_prepaid();

UPDATE public.delivery_route_stops s SET prepaid = true FROM public.orders o WHERE s.order_id = o.id AND o.payment_received;