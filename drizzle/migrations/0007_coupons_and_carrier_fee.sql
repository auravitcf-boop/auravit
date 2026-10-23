ALTER TABLE public.delivery_rules ADD COLUMN IF NOT EXISTS carrier_fee numeric;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS coupon_code text;

DROP POLICY IF EXISTS "Allow authenticated full access to delivery_rules" ON public.delivery_rules;
GRANT SELECT ON public.delivery_rules TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.delivery_rules TO authenticated;
CREATE POLICY "Anyone reads delivery_rules" ON public.delivery_rules FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins write delivery_rules" ON public.delivery_rules FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.get_carrier_fee()
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT min(fee) FROM public.carriers WHERE active $$;
GRANT EXECUTE ON FUNCTION public.get_carrier_fee() TO anon, authenticated;

CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  type text NOT NULL DEFAULT 'percent' CHECK (type IN ('free_shipping','amount','percent')),
  value numeric NOT NULL DEFAULT 0 CHECK (value >= 0),
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  used_count integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX coupons_code_lower_idx ON public.coupons (lower(code));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coupons TO authenticated;
GRANT ALL ON public.coupons TO service_role;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage coupons" ON public.coupons FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER coupons_updated_at BEFORE UPDATE ON public.coupons FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.validate_coupon(_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c record;
BEGIN
  SELECT * INTO c FROM public.coupons WHERE lower(code) = lower(trim(_code));
  IF NOT FOUND OR NOT c.active THEN RETURN jsonb_build_object('ok', false, 'error', 'Cupom inválido'); END IF;
  IF c.max_uses IS NOT NULL AND c.used_count >= c.max_uses THEN RETURN jsonb_build_object('ok', false, 'error', 'Cupom esgotado'); END IF;
  RETURN jsonb_build_object('ok', true, 'code', upper(c.code), 'type', c.type, 'value', c.value);
END $$;
GRANT EXECUTE ON FUNCTION public.validate_coupon(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.create_order_with_items_impl(p_order jsonb, p_items jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $function$
DECLARE
  v_order_id uuid; v_item jsonb; v_client_id uuid; v_is_admin boolean; v_payment_method text; v_installments integer;
  v_code text; c record; v_sub numeric; v_fee numeric; v_disc numeric := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  v_is_admin := private.has_role(auth.uid(), 'admin'::public.app_role);
  v_client_id := NULLIF(p_order->>'client_id', '')::uuid;
  IF NOT v_is_admin THEN
    IF v_client_id IS NULL THEN SELECT id INTO v_client_id FROM public.clients WHERE user_id = auth.uid() LIMIT 1; END IF;
    IF v_client_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.clients WHERE id=v_client_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'client not linked to user'; END IF;
    IF COALESCE(NULLIF(p_order->>'status',''),'pending') NOT IN ('pending','confirmed') THEN RAISE EXCEPTION 'invalid status'; END IF;
    IF COALESCE(NULLIF(p_order->>'discount_type',''),'none') <> 'none' OR COALESCE((p_order->>'discount_value')::numeric,0) <> 0 THEN RAISE EXCEPTION 'discount not allowed'; END IF;
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items)=0 THEN RAISE EXCEPTION 'at least one order item is required'; END IF;
  IF v_client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.clients WHERE id=v_client_id) THEN RAISE EXCEPTION 'client not found'; END IF;
  v_payment_method := NULLIF(p_order->>'payment_method','');
  v_installments := CASE WHEN v_payment_method='cartao' THEN greatest(1,least(12,COALESCE(NULLIF(p_order->>'installments','')::integer,1))) ELSE NULL END;
  INSERT INTO public.orders (client_id,client_name,client_phone,status,subtotal,total,discount_type,discount_value,discount_amount,delivery_fee,notes,delivery_date,created_at,origin,payment_method,installments,delivery_type,client_email,client_cpf,delivery_cep,delivery_street,delivery_number,delivery_complement,delivery_neighborhood,delivery_city,delivery_state,delivery_reference,whatsapp_template)
  VALUES (v_client_id,left(trim(COALESCE(p_order->>'client_name','')),120),left(COALESCE(p_order->>'client_phone',''),30),COALESCE(NULLIF(p_order->>'status',''),'pending')::public.order_status,COALESCE((p_order->>'subtotal')::numeric,0),COALESCE((p_order->>'total')::numeric,0),COALESCE(NULLIF(p_order->>'discount_type',''),'none')::public.discount_type,COALESCE((p_order->>'discount_value')::numeric,0),COALESCE((p_order->>'discount_amount')::numeric,0),COALESCE((p_order->>'delivery_fee')::numeric,0),left(COALESCE(p_order->>'notes',''),2000),NULLIF(p_order->>'delivery_date','')::date,CASE WHEN v_is_admin THEN COALESCE(NULLIF(p_order->>'created_at','')::timestamptz,now()) ELSE now() END,CASE WHEN v_is_admin THEN COALESCE(p_order->>'origin','site') ELSE 'site' END,v_payment_method,v_installments,NULLIF(p_order->>'delivery_type',''),left(COALESCE(p_order->>'client_email',''),320),left(COALESCE(p_order->>'client_cpf',''),20),left(COALESCE(p_order->>'delivery_cep',''),20),left(COALESCE(p_order->>'delivery_street',''),300),left(COALESCE(p_order->>'delivery_number',''),30),left(COALESCE(p_order->>'delivery_complement',''),200),left(COALESCE(p_order->>'delivery_neighborhood',''),150),left(COALESCE(p_order->>'delivery_city',''),150),left(COALESCE(p_order->>'delivery_state',''),10),left(COALESCE(p_order->>'delivery_reference',''),300),NULLIF(p_order->>'whatsapp_template','')) RETURNING id INTO v_order_id;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    IF COALESCE((v_item->>'quantity')::numeric,0)<=0 THEN RAISE EXCEPTION 'invalid item quantity'; END IF;
    INSERT INTO public.order_items (order_id,product_id,name,price,quantity,variant,doses_per_unit,weeks_per_dose,item_discount_type,item_discount_value,line_total)
    VALUES (v_order_id,NULLIF(v_item->>'product_id','')::uuid,left(trim(COALESCE(v_item->>'name','')),200),COALESCE((v_item->>'price')::numeric,0),(v_item->>'quantity')::numeric,COALESCE(NULLIF(v_item->>'variant',''),'box'),COALESCE((v_item->>'doses_per_unit')::numeric,0),COALESCE((v_item->>'weeks_per_dose')::numeric,0),COALESCE(NULLIF(v_item->>'item_discount_type',''),'none')::public.discount_type,COALESCE((v_item->>'item_discount_value')::numeric,0),COALESCE((v_item->>'line_total')::numeric,0));
  END LOOP;

  v_code := NULLIF(trim(COALESCE(p_order->>'coupon_code','')),'');
  IF v_code IS NOT NULL THEN
    SELECT * INTO c FROM public.coupons WHERE lower(code)=lower(v_code) FOR UPDATE;
    IF NOT FOUND OR NOT c.active THEN RAISE EXCEPTION 'Cupom inválido'; END IF;
    IF c.max_uses IS NOT NULL AND c.used_count >= c.max_uses THEN RAISE EXCEPTION 'Cupom esgotado'; END IF;
    SELECT COALESCE(sum(line_total),0) INTO v_sub FROM public.order_items WHERE order_id=v_order_id;
    v_fee := COALESCE((p_order->>'delivery_fee')::numeric,0);
    IF c.type='free_shipping' THEN v_fee := 0;
    ELSIF c.type='amount' THEN v_disc := least(v_sub, c.value);
    ELSE v_disc := least(v_sub, round(v_sub * least(c.value,100) / 100, 2)); END IF;
    UPDATE public.orders SET subtotal=v_sub, delivery_fee=v_fee, discount_amount=v_disc,
      discount_type = CASE WHEN c.type='amount' THEN 'amount' WHEN c.type='percent' THEN 'percent' ELSE 'none' END::public.discount_type,
      discount_value = CASE WHEN c.type='free_shipping' THEN 0 ELSE c.value END,
      total = greatest(0, v_sub - v_disc + v_fee), coupon_code=upper(c.code)
    WHERE id=v_order_id;
    UPDATE public.coupons SET used_count = used_count + 1 WHERE id=c.id;
  END IF;
  RETURN v_order_id;
END;
$function$;