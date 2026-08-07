CREATE TABLE public.delivery_configs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    district_name text NOT NULL,
    city_name text NOT NULL,
    fee numeric NOT NULL DEFAULT 0,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    UNIQUE(district_name, city_name)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_configs TO authenticated;
GRANT SELECT ON public.delivery_configs TO anon;
GRANT ALL ON public.delivery_configs TO service_role;

ALTER TABLE public.delivery_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read active delivery configs"
ON public.delivery_configs
FOR SELECT
TO public
USING (is_active = true);

CREATE POLICY "Admins can manage delivery configs"
ON public.delivery_configs
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Seed some example data for testing
INSERT INTO public.delivery_configs (district_name, city_name, fee)
VALUES 
('Centro', 'São Paulo', 15.00),
('Vila Madalena', 'São Paulo', 20.00),
('Pinheiros', 'São Paulo', 18.00);
