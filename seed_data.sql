DO $$ 
DECLARE
    v_user_id uuid;
    v_deliverer_id uuid;
    v_route_id uuid;
    v_token text := 'test-token-' || gen_random_uuid();
BEGIN
    -- 1. Find the user
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'pedrquo@gmail.com';
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE 'User pedrquo@gmail.com not found';
        RETURN;
    END IF;

    -- 2. Upsert deliverer
    INSERT INTO public.deliverers (name, active, auth_user_id)
    VALUES ('Pedro Teste', true, v_user_id)
    ON CONFLICT (auth_user_id) DO UPDATE 
    SET active = true, name = 'Pedro Teste'
    RETURNING id INTO v_deliverer_id;

    -- 3. Create a functional route
    INSERT INTO public.delivery_routes (deliverer_id, name, route_date, released, secure_token)
    VALUES (v_deliverer_id, 'Rota de Teste Funcional', CURRENT_DATE, true, v_token)
    RETURNING id INTO v_route_id;

    -- 4. Add a stop
    INSERT INTO public.delivery_route_stops (route_id, client_name, whatsapp, address, amount, payment_method, position, done)
    VALUES (v_route_id, 'Cliente Teste', '5511999999999', 'Rua de Teste, 123 - Centro, São Paulo - SP', 150.00, 'pix', 0, false);

    RAISE NOTICE 'Route created with token: %', v_token;
END $$;
