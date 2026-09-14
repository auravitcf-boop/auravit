ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS installments integer,
  ADD COLUMN IF NOT EXISTS delivery_type text,
  ADD COLUMN IF NOT EXISTS client_email text,
  ADD COLUMN IF NOT EXISTS client_cpf text,
  ADD COLUMN IF NOT EXISTS delivery_cep text,
  ADD COLUMN IF NOT EXISTS delivery_street text,
  ADD COLUMN IF NOT EXISTS delivery_number text,
  ADD COLUMN IF NOT EXISTS delivery_complement text,
  ADD COLUMN IF NOT EXISTS delivery_neighborhood text,
  ADD COLUMN IF NOT EXISTS delivery_city text,
  ADD COLUMN IF NOT EXISTS delivery_state text,
  ADD COLUMN IF NOT EXISTS delivery_reference text;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_installments_valid CHECK (installments IS NULL OR installments BETWEEN 1 AND 12),
  ADD CONSTRAINT orders_delivery_type_valid CHECK (delivery_type IS NULL OR delivery_type IN ('standard', 'motoboy'));

CREATE INDEX IF NOT EXISTS orders_created_at_month_idx ON public.orders (created_at DESC);

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS order_link_template text;

CREATE TABLE public.custom_follow_ups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  client_phone text NOT NULL,
  due_at timestamp with time zone NOT NULL,
  note text,
  template_id text,
  done boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_follow_ups TO authenticated;
GRANT ALL ON public.custom_follow_ups TO service_role;
ALTER TABLE public.custom_follow_ups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "custom_follow_ups_admin_all"
ON public.custom_follow_ups FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX custom_follow_ups_due_at_idx ON public.custom_follow_ups (due_at, done);
CREATE TRIGGER set_custom_follow_ups_updated_at
BEFORE UPDATE ON public.custom_follow_ups
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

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
  v_installments integer;
BEGIN
  SELECT * INTO o FROM public.orders WHERE secure_token::text = _token LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;

  v_digits := regexp_replace(COALESCE(_phone, ''), '\D', '', 'g');
  v_client_id := o.client_id;
  v_installments := CASE
    WHEN _payment_method = 'cartao' THEN greatest(1, least(12, COALESCE(_installments, 1)))
    ELSE NULL
  END;

  IF v_client_id IS NULL AND length(v_digits) >= 8 THEN
    SELECT id INTO v_client_id FROM public.clients
    WHERE regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = v_digits
    ORDER BY created_at ASC LIMIT 1;
  END IF;

  IF v_client_id IS NULL THEN
    INSERT INTO public.clients (name, whatsapp, email, cpf, cep, street, number, complement, neighborhood, city, state, reference)
    VALUES (NULLIF(TRIM(COALESCE(_name, '')), ''), v_digits, COALESCE(_email, ''), COALESCE(_cpf, ''), COALESCE(_cep, ''), COALESCE(_street, ''), COALESCE(_number, ''), COALESCE(_complement, ''), COALESCE(_neighborhood, ''), COALESCE(_city, ''), COALESCE(_state, ''), COALESCE(_reference, ''))
    RETURNING id INTO v_client_id;
  ELSE
    UPDATE public.clients SET
      name = COALESCE(NULLIF(TRIM(COALESCE(_name, '')), ''), name),
      whatsapp = COALESCE(NULLIF(v_digits, ''), whatsapp),
      email = COALESCE(NULLIF(_email, ''), email), cpf = COALESCE(NULLIF(_cpf, ''), cpf),
      cep = COALESCE(NULLIF(_cep, ''), cep), street = COALESCE(NULLIF(_street, ''), street),
      number = COALESCE(NULLIF(_number, ''), number), complement = COALESCE(NULLIF(_complement, ''), complement),
      neighborhood = COALESCE(NULLIF(_neighborhood, ''), neighborhood), city = COALESCE(NULLIF(_city, ''), city),
      state = COALESCE(NULLIF(_state, ''), state), reference = COALESCE(NULLIF(_reference, ''), reference)
    WHERE id = v_client_id;
  END IF;

  UPDATE public.orders SET
    client_id = COALESCE(client_id, v_client_id),
    client_name = COALESCE(NULLIF(_name, ''), client_name),
    client_phone = COALESCE(NULLIF(_phone, ''), client_phone),
    client_email = COALESCE(NULLIF(_email, ''), client_email),
    client_cpf = COALESCE(NULLIF(_cpf, ''), client_cpf),
    delivery_cep = COALESCE(NULLIF(_cep, ''), delivery_cep),
    delivery_street = COALESCE(NULLIF(_street, ''), delivery_street),
    delivery_number = COALESCE(NULLIF(_number, ''), delivery_number),
    delivery_complement = COALESCE(NULLIF(_complement, ''), delivery_complement),
    delivery_neighborhood = COALESCE(NULLIF(_neighborhood, ''), delivery_neighborhood),
    delivery_city = COALESCE(NULLIF(_city, ''), delivery_city),
    delivery_state = COALESCE(NULLIF(_state, ''), delivery_state),
    delivery_reference = COALESCE(NULLIF(_reference, ''), delivery_reference),
    payment_method = COALESCE(NULLIF(_payment_method, ''), payment_method),
    installments = v_installments,
    status = 'confirmed'::order_status,
    updated_at = now()
  WHERE id = o.id;

  RETURN jsonb_build_object('id', o.id, 'status', 'confirmed', 'client_id', v_client_id);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.confirm_order_by_token(text, text, text, text, integer, text, text, text, text, text, text, text, text, text, text, text) TO anon, authenticated;