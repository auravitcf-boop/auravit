
-- 1. Redefine the function to include new columns and ensure it works with modern schema
CREATE OR REPLACE FUNCTION public.create_order_with_items(p_order jsonb, p_items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_order_id uuid;
  v_item jsonb;
  v_client_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  IF NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'admin access required';
  END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'at least one order item is required';
  END IF;

  v_client_id := NULLIF(p_order->>'client_id', '')::uuid;
  IF v_client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.clients WHERE id = v_client_id) THEN
    RAISE EXCEPTION 'client not found';
  END IF;

  INSERT INTO public.orders (
    client_id, client_name, client_phone, status, subtotal, total,
    discount_type, discount_value, discount_amount, delivery_fee,
    notes, delivery_date, created_at, origin
  ) VALUES (
    v_client_id,
    trim(COALESCE(p_order->>'client_name', '')),
    COALESCE(p_order->>'client_phone', ''),
    COALESCE(NULLIF(p_order->>'status', ''), 'pending')::public.order_status,
    COALESCE((p_order->>'subtotal')::numeric, 0),
    COALESCE((p_order->>'total')::numeric, 0),
    COALESCE(NULLIF(p_order->>'discount_type', ''), 'none')::public.discount_type,
    COALESCE((p_order->>'discount_value')::numeric, 0),
    COALESCE((p_order->>'discount_amount')::numeric, 0),
    COALESCE((p_order->>'delivery_fee')::numeric, 0),
    COALESCE(p_order->>'notes', ''),
    NULLIF(p_order->>'delivery_date', '')::date,
    COALESCE(NULLIF(p_order->>'created_at', '')::timestamptz, now()),
    COALESCE(p_order->>'origin', 'site')
  ) RETURNING id INTO v_order_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    IF COALESCE((v_item->>'quantity')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'invalid item quantity';
    END IF;

    INSERT INTO public.order_items (
      order_id, product_id, name, price, quantity, variant,
      doses_per_unit, weeks_per_dose, item_discount_type,
      item_discount_value, line_total
    ) VALUES (
      v_order_id,
      NULLIF(v_item->>'product_id', '')::uuid,
      trim(COALESCE(v_item->>'name', '')),
      COALESCE((v_item->>'price')::numeric, 0),
      (v_item->>'quantity')::numeric,
      COALESCE(NULLIF(v_item->>'variant', ''), 'box'),
      COALESCE((v_item->>'doses_per_unit')::numeric, 0),
      COALESCE((v_item->>'weeks_per_dose')::numeric, 0),
      COALESCE(NULLIF(v_item->>'item_discount_type', ''), 'none')::public.discount_type,
      COALESCE((v_item->>'item_discount_value')::numeric, 0),
      COALESCE((v_item->>'line_total')::numeric, 0)
    );
  END LOOP;

  RETURN v_order_id;
END;
$$;

-- Ensure grants are correct
REVOKE ALL ON FUNCTION public.create_order_with_items(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_with_items(jsonb, jsonb) TO authenticated, service_role;
