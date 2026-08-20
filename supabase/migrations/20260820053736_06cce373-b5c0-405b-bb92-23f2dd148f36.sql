CREATE OR REPLACE FUNCTION public.confirm_order_by_token(
  _token text,
  _name text,
  _phone text,
  _payment_method text,
  _installments integer,
  _address text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o public.orders%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.orders WHERE secure_token::text = _token LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido não encontrado';
  END IF;

  UPDATE public.orders SET
    client_name = COALESCE(NULLIF(_name, ''), client_name),
    client_phone = COALESCE(NULLIF(_phone, ''), client_phone),
    payment_method = COALESCE(NULLIF(_payment_method, ''), payment_method),
    status = 'confirmed'::order_status,
    notes = TRIM(BOTH E'\n' FROM COALESCE(NULLIF(notes, ''), '') || E'\n' ||
      'Confirmado pelo cliente em ' || to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') ||
      CASE WHEN _address IS NOT NULL AND _address <> '' THEN E'\nEndereço: ' || _address ELSE '' END ||
      CASE WHEN _payment_method = 'cartao' AND COALESCE(_installments,1) > 0 THEN E'\nPagamento: Crédito ' || _installments || 'x' ELSE '' END),
    updated_at = now()
  WHERE id = o.id;

  RETURN jsonb_build_object('id', o.id, 'status', 'confirmed');
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_order_by_token(text, text, text, text, integer, text) TO anon, authenticated;