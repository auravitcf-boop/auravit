
-- Deliverers
CREATE TABLE public.deliverers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deliverers TO authenticated;
GRANT ALL ON public.deliverers TO service_role;
ALTER TABLE public.deliverers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins manage deliverers"
  ON public.deliverers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "authenticated read deliverers"
  ON public.deliverers FOR SELECT TO authenticated
  USING (true);

CREATE TRIGGER trg_deliverers_updated_at
  BEFORE UPDATE ON public.deliverers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Orders: delivery + payment tracking
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS deliverer_id uuid REFERENCES public.deliverers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_received boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_method text;

-- Realtime
ALTER TABLE public.orders REPLICA IDENTITY FULL;
ALTER TABLE public.deliverers REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.deliverers;
