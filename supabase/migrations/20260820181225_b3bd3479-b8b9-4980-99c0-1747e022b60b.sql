ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS reference text;

CREATE OR REPLACE FUNCTION public.confirm_order_by_token(
  _token text,
  _name text,
  _phone text,
  _payment_method text,
  _installments integer,
  _address text,
  _email text DEFAULT NULL,
  _cpf text DEFAULT NULL,
  _cep text DEFAULT NULL,
  _street text DEFAULT NULL,
  _number text DEFAULT NULL,
  _complement text DEFAULT NULL,
  _neighborhood text DEFAULT NULL,
  _city text DEFAULT NULL,
  _state text DEFAULT NULL,
  _reference text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  o public.orders%ROWTYPE;
  v_digits text;
  v_client_id uuid;
BEGIN
  SELECT * INTO o FROM public.orders WHERE secure_token::text = _token LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido não encontrado';
  END IF;

  v_digits := regexp_replace(COALESCE(_phone, ''), '\D', '', 'g');
  v_client_id := o.client_id;

  IF v_client_id IS NULL AND length(v_digits) >= 10 THEN
    SELECT id INTO v_client_id
    FROM public.clients
    WHERE regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = v_digits
    LIMIT 1;
  END IF;

  IF v_client_id IS NULL THEN
    INSERT INTO public.clients (name, whatsapp, email, cpf, cep, street, number, complement, neighborhood, city, state, reference)
    VALUES (
      NULLIF(TRIM(COALESCE(_name, '')), ''),
      v_digits,
      COALESCE(_email, ''), COALESCE(_cpf, ''), COALESCE(_cep, ''), COALESCE(_street, ''),
      COALESCE(_number, ''), COALESCE(_complement, ''), COALESCE(_neighborhood, ''),
      COALESCE(_city, ''), COALESCE(_state, ''), COALESCE(_reference, '')
    )
    RETURNING id INTO v_client_id;
  ELSE
    UPDATE public.clients SET
      name = COALESCE(NULLIF(TRIM(COALESCE(_name, '')), ''), name),
      whatsapp = COALESCE(NULLIF(v_digits, ''), whatsapp),
      email = COALESCE(NULLIF(_email, ''), email),
      cpf = COALESCE(NULLIF(_cpf, ''), cpf),
      cep = COALESCE(NULLIF(_cep, ''), cep),
      street = COALESCE(NULLIF(_street, ''), street),
      number = COALESCE(NULLIF(_number, ''), number),
      complement = COALESCE(NULLIF(_complement, ''), complement),
      neighborhood = COALESCE(NULLIF(_neighborhood, ''), neighborhood),
      city = COALESCE(NULLIF(_city, ''), city),
      state = COALESCE(NULLIF(_state, ''), state),
      reference = COALESCE(NULLIF(_reference, ''), reference)
    WHERE id = v_client_id;
  END IF;

  UPDATE public.orders SET
    client_id = COALESCE(client_id, v_client_id),
    client_name = COALESCE(NULLIF(_name, ''), client_name),
    client_phone = COALESCE(NULLIF(_phone, ''), client_phone),
    payment_method = COALESCE(NULLIF(_payment_method, ''), payment_method),
    status = 'confirmed'::order_status,
    notes = TRIM(BOTH E'\n' FROM COALESCE(NULLIF(notes, ''), '') || E'\n' ||
      'Confirmado pelo cliente em ' || to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') ||
      CASE WHEN _address IS NOT NULL AND _address <> '' THEN E'\nEndereço: ' || _address ELSE '' END ||
      CASE WHEN _reference IS NOT NULL AND _reference <> '' THEN E'\nReferência: ' || _reference ELSE '' END ||
      CASE WHEN _payment_method = 'cartao' AND COALESCE(_installments,1) > 0 THEN E'\nPagamento: Crédito ' || _installments || 'x' ELSE '' END),
    updated_at = now()
  WHERE id = o.id;

  RETURN jsonb_build_object('id', o.id, 'status', 'confirmed', 'client_id', v_client_id);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.confirm_order_by_token(text, text, text, text, integer, text, text, text, text, text, text, text, text, text, text, text) TO anon, authenticated;