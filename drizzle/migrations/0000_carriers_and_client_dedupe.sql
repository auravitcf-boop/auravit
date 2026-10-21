CREATE TABLE public.carriers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  fee numeric NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.carriers TO authenticated;
GRANT ALL ON public.carriers TO service_role;
ALTER TABLE public.carriers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage carriers" ON public.carriers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER carriers_updated_at BEFORE UPDATE ON public.carriers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.client_duplicate_ignores (
  group_key text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_duplicate_ignores TO authenticated;
GRANT ALL ON public.client_duplicate_ignores TO service_role;
ALTER TABLE public.client_duplicate_ignores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage duplicate ignores" ON public.client_duplicate_ignores FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.merge_clients(_primary uuid, _others uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  _others := array_remove(_others, _primary);
  UPDATE public.orders SET client_id = _primary WHERE client_id = ANY(_others);
  UPDATE public.custom_follow_ups SET client_id = _primary WHERE client_id = ANY(_others);
  DELETE FROM public.clients WHERE id = ANY(_others);
END $$;
GRANT EXECUTE ON FUNCTION public.merge_clients(uuid, uuid[]) TO authenticated;