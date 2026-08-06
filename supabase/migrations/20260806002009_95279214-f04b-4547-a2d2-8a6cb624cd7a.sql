-- Disable trigger temporarily
ALTER TABLE public.orders DISABLE TRIGGER trg_orders_enforce_client;

-- 1. Create a test product if none exists
DO $$ 
DECLARE 
    v_product_id uuid;
BEGIN
    SELECT id INTO v_product_id FROM public.products LIMIT 1;
    IF v_product_id IS NULL THEN
        INSERT INTO public.products (name, description, category, price, cost_price, shipping_cost, available, public_visible, stock)
        VALUES ('Produto Teste Premium', 'Descrição do produto teste', 'Geral', 150.00, 100.00, 10.00, true, true, 'ready')
        RETURNING id INTO v_product_id;
    END IF;
END $$;

-- 2. Create a test client
INSERT INTO public.clients (name, whatsapp)
VALUES ('Cliente Teste', '5511999999999');

-- 3. Create a test deliverer
INSERT INTO public.deliverers (name, phone, active)
VALUES ('Entregador Teste', '5511888888888', true);

-- 4. Create an order and its items
DO $$
DECLARE
    v_client_id uuid;
    v_product_id uuid;
    v_order_id uuid;
    v_deliverer_id uuid;
    v_route_id uuid;
BEGIN
    SELECT id INTO v_client_id FROM public.clients WHERE name = 'Cliente Teste' ORDER BY created_at DESC LIMIT 1;
    SELECT id INTO v_product_id FROM public.products ORDER BY created_at DESC LIMIT 1;
    SELECT id INTO v_deliverer_id FROM public.deliverers WHERE name = 'Entregador Teste' ORDER BY created_at DESC LIMIT 1;

    -- Insert Order
    INSERT INTO public.orders (client_id, client_name, client_phone, status, subtotal, discount_amount, delivery_fee, total, notes)
    VALUES (v_client_id, 'Cliente Teste', '5511999999999', 'confirmed', 150.00, 0, 50.00, 200.00, 'Pedido de teste gerado automaticamente')
    RETURNING id INTO v_order_id;

    -- Insert Order Item
    INSERT INTO public.order_items (order_id, product_id, name, price, quantity, variant, line_total)
    VALUES (v_order_id, v_product_id, 'Produto Teste Premium', 150.00, 1, 'unit', 150.00);

    -- 5. Create a test route with this order
    INSERT INTO public.delivery_routes (deliverer_id, name, route_date, released, status)
    VALUES (v_deliverer_id, 'Rota de Teste Especial', CURRENT_DATE, true, 'pending')
    RETURNING id INTO v_route_id;

    -- Insert Route Stop
    INSERT INTO public.delivery_route_stops (route_id, order_id, client_name, whatsapp, address, amount, payment_method, position)
    VALUES (v_route_id, v_order_id, 'Cliente Teste', '5511999999999', 'Rua Teste, 123 - Centro', 200.00, 'pix', 0);
END $$;

-- Re-enable trigger
ALTER TABLE public.orders ENABLE TRIGGER trg_orders_enforce_client;
