-- Create order status history table
CREATE TABLE public.order_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
    status TEXT NOT NULL,
    changed_by UUID REFERENCES auth.users(id),
    changed_by_name TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Grant access
GRANT SELECT ON public.order_status_history TO authenticated;
GRANT ALL ON public.order_status_history TO service_role;

-- RLS
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can select status history"
ON public.order_status_history FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert status history"
ON public.order_status_history FOR INSERT TO authenticated
WITH CHECK (auth.uid() = changed_by);

-- Function to handle status change logging
CREATE OR REPLACE FUNCTION public.log_order_status_change()
RETURNS TRIGGER AS $$
DECLARE
    user_name TEXT;
BEGIN
    IF (OLD.status IS NULL OR OLD.status <> NEW.status) THEN
        SELECT name INTO user_name FROM public.profiles WHERE id = auth.uid();
        
        INSERT INTO public.order_status_history (order_id, status, changed_by, changed_by_name)
        VALUES (NEW.id, NEW.status, auth.uid(), COALESCE(user_name, 'Sistema'));
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on orders table
DROP TRIGGER IF EXISTS tr_log_order_status_change ON public.orders;
CREATE TRIGGER tr_log_order_status_change
AFTER UPDATE OF status OR INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.log_order_status_change();
