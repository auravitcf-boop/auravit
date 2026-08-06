DO $$ 
DECLARE
    v_user_id uuid;
    v_deliverer_id uuid;
    v_route_id uuid;
    v_token text := 'test-token-funcional';
BEGIN
    -- 1. Find the user profile ID
    SELECT id INTO v_user_id FROM public.profiles WHERE email = 'pedrquo@gmail.com';
    
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User profile for pedrquo@gmail.com not found';
    END IF;

    -- 2. Handle deliverer
    SELECT id INTO v_deliverer_id FROM public.deliverers WHERE user_id = v_user_id LIMIT 1;
    
    IF v_deliverer_id IS NOT NULL THEN
        UPDATE public.deliverers SET active = true, name = 'Pedro Teste' WHERE id = v_deliverer_id;
    ELSE
        INSERT INTO public.deliverers (name, active, user_id)
        VALUES ('Pedro Teste', true, v_user_id)
        RETURNING id INTO v_deliverer_id;
    END IF;

    -- 3. Create a functional route
    DELETE FROM public.delivery_route_stops WHERE route_id IN (SELECT id FROM public.delivery_routes WHERE secure_token = v_token);
    DELETE FROM public.delivery_routes WHERE secure_token = v_token;
    
    INSERT INTO public.delivery_routes (deliverer_id, name, route_date, released, secure_token)
    VALUES (v_deliverer_id, 'Rota de Teste Funcional', CURRENT_DATE, true, v_token)
    RETURNING id INTO v_route_id;

    -- 4. Add a stop
    INSERT INTO public.delivery_route_stops (route_id, client_name, whatsapp, address, amount, payment_method, position, done)
    VALUES (v_route_id, 'Cliente Teste', '5511999999999', 'Rua de Teste, 123 - Centro, São Paulo - SP', 150.00, 'pix', 0, false);
END $$;