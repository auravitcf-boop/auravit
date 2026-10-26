CREATE OR REPLACE VIEW public.products_public WITH (security_invoker=true) AS
SELECT id,name,description,category,subcategory,brand,price,list_price,ampoule_price,ampoule_list_price,image,available,featured,public_visible,doses_per_unit,weeks_per_dose,stock,stock_quantity,created_at,units_per_box,promo_price,ampoule_promo_price
FROM public.products WHERE public_visible = true;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_method_2 text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS amount_2 numeric;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS installments_2 integer;

CREATE OR REPLACE FUNCTION public.sync_stop_payment_to_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.order_id IS NOT NULL AND (NEW.payment_method IS DISTINCT FROM OLD.payment_method OR NEW.installments IS DISTINCT FROM OLD.installments
     OR NEW.payment_method_2 IS DISTINCT FROM OLD.payment_method_2 OR NEW.amount_2 IS DISTINCT FROM OLD.amount_2 OR NEW.installments_2 IS DISTINCT FROM OLD.installments_2) THEN
    UPDATE public.orders
       SET payment_method = COALESCE(NEW.payment_method, payment_method),
           installments = CASE WHEN NEW.payment_method = 'cartao' THEN NEW.installments ELSE NULL END,
           payment_method_2 = NEW.payment_method_2,
           amount_2 = CASE WHEN NEW.payment_method_2 IS NULL THEN NULL ELSE NEW.amount_2 END,
           installments_2 = CASE WHEN NEW.payment_method_2 = 'cartao' THEN NEW.installments_2 ELSE NULL END
     WHERE id = NEW.order_id;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.propagate_client_to_open_orders()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.orders SET
    client_name = COALESCE(NULLIF(NEW.name,''), client_name),
    client_phone = COALESCE(NULLIF(NEW.whatsapp,''), client_phone),
    client_email = COALESCE(NULLIF(NEW.email,''), client_email),
    client_cpf = COALESCE(NULLIF(NEW.cpf,''), client_cpf),
    delivery_cep = COALESCE(NULLIF(NEW.cep,''), delivery_cep),
    delivery_street = COALESCE(NULLIF(NEW.street,''), delivery_street),
    delivery_number = COALESCE(NULLIF(NEW.number,''), delivery_number),
    delivery_complement = COALESCE(NULLIF(NEW.complement,''), delivery_complement),
    delivery_neighborhood = COALESCE(NULLIF(NEW.neighborhood,''), delivery_neighborhood),
    delivery_city = COALESCE(NULLIF(NEW.city,''), delivery_city),
    delivery_state = COALESCE(NULLIF(NEW.state,''), delivery_state),
    delivery_reference = COALESCE(NULLIF(NEW.reference,''), delivery_reference),
    updated_at = now()
  WHERE client_id = NEW.id AND status NOT IN ('delivered','cancelled','completed');
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.propagate_client_to_open_orders() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_propagate_client_to_open_orders ON public.clients;
CREATE TRIGGER trg_propagate_client_to_open_orders AFTER UPDATE ON public.clients
FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION public.propagate_client_to_open_orders();

CREATE OR REPLACE FUNCTION private.confirm_order_by_token_impl(_token text, _name text, _phone text, _payment_method text, _installments integer, _address text, _email text DEFAULT NULL::text, _cpf text DEFAULT NULL::text, _cep text DEFAULT NULL::text, _street text DEFAULT NULL::text, _number text DEFAULT NULL::text, _complement text DEFAULT NULL::text, _neighborhood text DEFAULT NULL::text, _city text DEFAULT NULL::text, _state text DEFAULT NULL::text, _reference text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o public.orders%ROWTYPE; v_digits text; v_client_id uuid; v_installments integer;
BEGIN
 SELECT * INTO o FROM public.orders WHERE secure_token::text=_token LIMIT 1; IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
 v_digits:=regexp_replace(COALESCE(_phone,''),'\D','','g');
 IF length(trim(COALESCE(_name,''))) < 2 THEN RAISE EXCEPTION 'Informe seu nome completo'; END IF;
 IF length(v_digits) < 10 THEN RAISE EXCEPTION 'Informe um WhatsApp válido com DDD'; END IF;
 IF COALESCE(_payment_method,'') = '' THEN RAISE EXCEPTION 'Escolha a forma de pagamento'; END IF;
 IF COALESCE(o.delivery_type,'') NOT IN ('pickup','retirada') AND (
    length(regexp_replace(COALESCE(_cep,''),'\D','','g')) <> 8 OR trim(COALESCE(_street,''))='' OR trim(COALESCE(_number,''))=''
    OR trim(COALESCE(_neighborhood,''))='' OR trim(COALESCE(_city,''))='' OR trim(COALESCE(_state,''))='') THEN
   RAISE EXCEPTION 'Preencha o endereço completo (CEP, rua, número, bairro, cidade e estado)';
 END IF;
 v_client_id:=o.client_id; v_installments:=CASE WHEN _payment_method='cartao' THEN greatest(1,least(12,COALESCE(_installments,1))) ELSE NULL END;
 IF v_client_id IS NULL AND length(v_digits)>=8 THEN SELECT id INTO v_client_id FROM public.clients WHERE regexp_replace(COALESCE(whatsapp,''),'\D','','g')=v_digits ORDER BY created_at LIMIT 1; END IF;
 IF v_client_id IS NULL THEN INSERT INTO public.clients(name,whatsapp,email,cpf,cep,street,number,complement,neighborhood,city,state,reference) VALUES(NULLIF(TRIM(COALESCE(_name,'')),''),v_digits,COALESCE(_email,''),COALESCE(_cpf,''),COALESCE(_cep,''),COALESCE(_street,''),COALESCE(_number,''),COALESCE(_complement,''),COALESCE(_neighborhood,''),COALESCE(_city,''),COALESCE(_state,''),COALESCE(_reference,'')) RETURNING id INTO v_client_id;
 ELSE UPDATE public.clients SET name=COALESCE(NULLIF(TRIM(COALESCE(_name,'')),''),name),whatsapp=COALESCE(NULLIF(v_digits,''),whatsapp),email=COALESCE(NULLIF(_email,''),email),cpf=COALESCE(NULLIF(_cpf,''),cpf),cep=COALESCE(NULLIF(_cep,''),cep),street=COALESCE(NULLIF(_street,''),street),number=COALESCE(NULLIF(_number,''),number),complement=COALESCE(NULLIF(_complement,''),complement),neighborhood=COALESCE(NULLIF(_neighborhood,''),neighborhood),city=COALESCE(NULLIF(_city,''),city),state=COALESCE(NULLIF(_state,''),state),reference=COALESCE(NULLIF(_reference,''),reference) WHERE id=v_client_id; END IF;
 UPDATE public.orders SET client_id=COALESCE(client_id,v_client_id),client_name=COALESCE(NULLIF(_name,''),client_name),client_phone=COALESCE(NULLIF(_phone,''),client_phone),client_email=COALESCE(NULLIF(_email,''),client_email),client_cpf=COALESCE(NULLIF(_cpf,''),client_cpf),delivery_cep=COALESCE(NULLIF(_cep,''),delivery_cep),delivery_street=COALESCE(NULLIF(_street,''),delivery_street),delivery_number=COALESCE(NULLIF(_number,''),delivery_number),delivery_complement=COALESCE(NULLIF(_complement,''),delivery_complement),delivery_neighborhood=COALESCE(NULLIF(_neighborhood,''),delivery_neighborhood),delivery_city=COALESCE(NULLIF(_city,''),delivery_city),delivery_state=COALESCE(NULLIF(_state,''),delivery_state),delivery_reference=COALESCE(NULLIF(_reference,''),delivery_reference),payment_method=COALESCE(NULLIF(_payment_method,''),payment_method),installments=v_installments,status='confirmed'::order_status,updated_at=now() WHERE id=o.id;
 RETURN jsonb_build_object('id',o.id,'status','confirmed','client_id',v_client_id);
END $function$;