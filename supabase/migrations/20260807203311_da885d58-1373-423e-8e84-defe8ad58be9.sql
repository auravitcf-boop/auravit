CREATE TABLE public.delivery_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  district_name text NOT NULL,
  city_name text NOT NULL,
  state text NOT NULL DEFAULT '',
  fee numeric NOT NULL DEFAULT 0,
  is_free boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.delivery_configs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_configs TO authenticated;
GRANT ALL ON public.delivery_configs TO service_role;

ALTER TABLE public.delivery_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read active delivery areas"
ON public.delivery_configs FOR SELECT TO anon, authenticated
USING (is_active = true);

CREATE POLICY "Admins can read all delivery areas"
ON public.delivery_configs FOR SELECT TO authenticated
USING (private.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert delivery areas"
ON public.delivery_configs FOR INSERT TO authenticated
WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update delivery areas"
ON public.delivery_configs FOR UPDATE TO authenticated
USING (private.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete delivery areas"
ON public.delivery_configs FOR DELETE TO authenticated
USING (private.has_role(auth.uid(), 'admin'::app_role));

CREATE UNIQUE INDEX delivery_configs_unique_area
ON public.delivery_configs (lower(trim(district_name)), lower(trim(city_name)));

CREATE TRIGGER trg_delivery_configs_updated_at
BEFORE UPDATE ON public.delivery_configs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();