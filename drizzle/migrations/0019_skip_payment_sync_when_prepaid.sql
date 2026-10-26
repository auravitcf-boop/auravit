CREATE OR REPLACE FUNCTION public.sync_stop_payment_to_order()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.prepaid OR OLD.prepaid THEN RETURN NEW; END IF;
  IF NEW.order_id IS NOT NULL AND (NEW.payment_method IS DISTINCT FROM OLD.payment_method OR NEW.installments IS DISTINCT FROM OLD.installments) THEN
    UPDATE public.orders
       SET payment_method = COALESCE(NEW.payment_method, payment_method),
           installments = CASE WHEN NEW.payment_method = 'cartao' THEN NEW.installments ELSE NULL END,
           payment_method_2 = NULL, amount_2 = NULL, installments_2 = NULL
     WHERE id = NEW.order_id;
  END IF;
  RETURN NEW;
END $function$;