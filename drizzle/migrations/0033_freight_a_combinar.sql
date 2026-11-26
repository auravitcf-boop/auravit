ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS freight_pending boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.quote_delivery_fee(_city text, _neighborhood text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_fee numeric; v_carrier numeric;
BEGIN
  IF trim(coalesce(_city,'')) = '' THEN RETURN NULL; END IF;
  SELECT fee INTO v_fee FROM delivery_rules
   WHERE is_active AND lower(trim(city)) = lower(trim(_city))
     AND region IS NOT NULL AND lower(trim(region)) = lower(trim(coalesce(_neighborhood,''))) AND fee > 0
   ORDER BY priority DESC LIMIT 1;
  IF v_fee IS NULL THEN
    SELECT fee INTO v_fee FROM delivery_rules
     WHERE is_active AND lower(trim(city)) = lower(trim(_city)) AND coalesce(trim(region),'') = '' AND fee > 0
     ORDER BY priority DESC LIMIT 1;
  END IF;
  IF v_fee IS NOT NULL THEN RETURN jsonb_build_object('type','motoboy','fee',v_fee); END IF;
  SELECT carrier_fee INTO v_carrier FROM delivery_rules
   WHERE is_active AND lower(trim(city)) = lower(trim(_city)) AND carrier_fee > 0
   ORDER BY priority ASC LIMIT 1;
  IF v_carrier IS NULL THEN SELECT min(fee) INTO v_carrier FROM carriers WHERE active AND fee > 0; END IF;
  IF v_carrier IS NOT NULL THEN RETURN jsonb_build_object('type','standard','fee',v_carrier); END IF;
  RETURN NULL;
END $$;
GRANT EXECUTE ON FUNCTION public.quote_delivery_fee(text,text) TO anon, authenticated, service_role;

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
    -- Tipo já definido pelo admin diferente do sugerido: só usa taxa do mesmo tipo.
    IF q IS NOT NULL AND v_type = q->>'type' AND coalesce(o.delivery_fee,0) <= 0 THEN v_fee := (q->>'fee')::numeric;
    ELSIF q IS NOT NULL AND v_type = 'standard' AND coalesce(o.delivery_fee,0) <= 0 THEN
      v_fee := coalesce((SELECT min(fee) FROM carriers WHERE active AND fee > 0), NULL);
    ELSE v_fee := NULLIF(o.delivery_fee,0); END IF;
    UPDATE public.orders SET delivery_type = v_type,
      delivery_fee = coalesce(v_fee, 0),
      total = total - coalesce(delivery_fee,0) + coalesce(v_fee,0)
     WHERE id = o.id;
  END IF;
  PERFORM set_config('auravit.history_source', 'client', true);
  result := private.confirm_order_by_token_impl(_token,_name,_phone,_payment_method,_installments,_address,_email,_cpf,_cep,_street,_number,_complement,_neighborhood,_city,_state,_reference);
  IF FOUND IS NOT NULL THEN
    SELECT * INTO o FROM public.orders WHERE secure_token::text=_token LIMIT 1;
    IF coalesce(o.delivery_fee,0) <= 0 OR coalesce(o.delivery_type,'') = '' THEN
      UPDATE public.orders SET status='pending'::order_status, freight_pending=true WHERE id=o.id;
      result := result || jsonb_build_object('status','pending','freight_pending',true);
    END IF;
  END IF;
  PERFORM set_config('auravit.history_source', coalesce(prev, ''), true);
  RETURN result;
END $function$;

CREATE OR REPLACE FUNCTION public.promote_freight_pending()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF OLD.freight_pending AND coalesce(NEW.delivery_fee,0) > 0 AND coalesce(NEW.delivery_type,'') <> '' THEN
    NEW.freight_pending := false;
    IF NEW.status = 'pending' THEN NEW.status := 'confirmed'; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_promote_freight_pending ON public.orders;
CREATE TRIGGER trg_promote_freight_pending BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.promote_freight_pending();