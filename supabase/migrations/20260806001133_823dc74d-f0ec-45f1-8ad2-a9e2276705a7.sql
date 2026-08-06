CREATE OR REPLACE FUNCTION public.log_order_status_change()
RETURNS TRIGGER AS $$
DECLARE
    user_name TEXT;
    current_uid UUID;
BEGIN
    IF (TG_OP = 'INSERT' OR (OLD.status IS NULL OR OLD.status <> NEW.status)) THEN
        current_uid := auth.uid();
        
        IF current_uid IS NOT NULL THEN
            -- Attempt to get name from profiles
            BEGIN
                SELECT name INTO user_name FROM public.profiles WHERE id = current_uid;
            EXCEPTION WHEN OTHERS THEN
                user_name := NULL;
            END;
        END IF;
        
        INSERT INTO public.order_status_history (order_id, status, changed_by, changed_by_name)
        VALUES (NEW.id, NEW.status, current_uid, COALESCE(user_name, 'Sistema'));
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public;

-- Revoke execute from public to harden
REVOKE EXECUTE ON FUNCTION public.log_order_status_change() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_order_status_change() TO authenticated, service_role;
