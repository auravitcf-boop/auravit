DO $$
DECLARE
    new_deliverer_id uuid;
    new_route_id uuid;
BEGIN
    -- 1. Create a test deliverer if none exists
    INSERT INTO public.deliverers (name, phone, active)
    VALUES ('Entregador de Teste', '5511999999999', true)
    RETURNING id INTO new_deliverer_id;

    -- 2. Create the route
    INSERT INTO public.delivery_routes (deliverer_id, name, route_date, released, secure_token)
    VALUES (new_deliverer_id, 'Rota de Teste Funcional', CURRENT_DATE, true, 'test-token-funcional')
    RETURNING id INTO new_route_id;

    -- 3. Create the stops (manual stops, no order_id to avoid trigger auth issues)
    INSERT INTO public.delivery_route_stops (route_id, client_name, whatsapp, address, amount, payment_method, position, done)
    VALUES 
    (new_route_id, 'Cliente Teste 1', '5511988888888', 'Rua das Flores, 123 - Centro', 150.00, 'pix', 0, false),
    (new_route_id, 'Cliente Teste 2', '5511977777777', 'Av. Paulista, 1000 - Bela Vista', 280.50, 'cartao', 1, false);
END $$;