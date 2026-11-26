CREATE OR REPLACE FUNCTION public.promote_freight_pending()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF current_setting('auravit.freight_hold', true) = '1' AND NEW.status = 'confirmed'
     AND (coalesce(NEW.delivery_fee,0) <= 0 OR coalesce(NEW.delivery_type,'') = '') THEN
    NEW.status := 'pending'; NEW.freight_pending := true; RETURN NEW;
  END IF;
  IF OLD.freight_pending AND coalesce(NEW.delivery_fee,0) > 0 AND coalesce(NEW.delivery_type,'') <> '' THEN
    NEW.freight_pending := false;
    IF NEW.status = 'pending' THEN NEW.status := 'confirmed'; END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_order_by_token(_token text, _name text, _phone text, _payment_method text, _installments integer, _address text, _email text DEFAULT NULL::text, _cpf text DEFAULT NULL::text, _cep text DEFAULT NULL::text, _street text DEFAULT NULL::text, _number text DEFAULT NULL::text, _complement text DEFAULT NULL::text, _neighborhood text DEFAULT NULL::text, _city text DEFAULT NULL::text, _state text DEFAULT NULL::text, _reference text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'private'
AS $function$
DECLARE result jsonb; prev text := current_setting('auravit.history_source', true);
  o public.orders%ROWTYPE; q jsonb; v_type text; v_fee numeric;
BEGIN
  IF regexp_replace(coalesce(_cpf, ''), '[^0-9]', '', 'g') = '' THEN RAISE EXCEPTION 'Informe seu CPF'; END IF;
  IF length(regexp_replace(_cpf, '[^0-9]', '', 'g')) <> 11 THEN RAISE EXCEPTION 'CPF inválido'; END IF;
  SELECT * INTO o FROM public.orders WHERE secure_token::text=_token LIMIT 1;
  IF FOUND AND (coalesce(o.delivery_fee,0) <= 0 OR coalesce(o.delivery_type,'') = '') THEN
    q := public.quote_delivery_fee(coalesce(nullif(_city,''), o.delivery_city), coalesce(nullif(_neighborhood,''), o.delivery_neighborhood));
    v_type := coalesce(nullif(o.delivery_type,''), q->>'type');
    v_fee := NULLIF(o.delivery_fee,0);
    IF v_fee IS NULL AND q IS NOT NULL THEN
      IF v_type = q->>'type' THEN v_fee := (q->>'fee')::numeric;
      ELSIF v_type = 'standard' THEN v_fee := (SELECT min(fee) FROM carriers WHERE active AND fee > 0);
      END IF;
    END IF;
    UPDATE public.orders SET delivery_type = v_type, delivery_fee = coalesce(v_fee,0),
      total = total - coalesce(delivery_fee,0) + coalesce(v_fee,0)
     WHERE id = o.id;
  END IF;
  PERFORM set_config('auravit.history_source', 'client', true);
  PERFORM set_config('auravit.freight_hold', '1', true);
  result := private.confirm_order_by_token_impl(_token,_name,_phone,_payment_method,_installments,_address,_email,_cpf,_cep,_street,_number,_complement,_neighborhood,_city,_state,_reference);
  PERFORM set_config('auravit.freight_hold', '', true);
  SELECT * INTO o FROM public.orders WHERE secure_token::text=_token LIMIT 1;
  IF o.freight_pending THEN result := result || jsonb_build_object('status','pending','freight_pending',true); END IF;
  PERFORM set_config('auravit.history_source', coalesce(prev, ''), true);
  RETURN result;
END $function$;