-- Create custom app role if not exists (defensive)
DO $$ BEGIN
  CREATE TYPE public.delivery_rule_type AS ENUM ('distance', 'fixed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Table for delivery regions/rules
CREATE TABLE IF NOT EXISTS public.delivery_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    city TEXT NOT NULL,
    region TEXT, -- Specific region name (e.g., 'Costa Azul', 'Unamar', 'Hospital Jardim Esperança')
    rule_type public.delivery_rule_type NOT NULL DEFAULT 'fixed',
    max_distance_km NUMERIC, -- Only for distance rules
    fee NUMERIC NOT NULL DEFAULT 0,
    priority INTEGER NOT NULL DEFAULT 0, -- Higher number = higher priority
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Base of operation settings (singleton-ish table or just a row in a general settings table)
-- We'll use a specific table for cleaner management
CREATE TABLE IF NOT EXISTS public.delivery_base (
    id INTEGER PRIMARY KEY CHECK (id = 1), -- Ensure only one row
    address TEXT,
    cep TEXT,
    number TEXT,
    complement TEXT,
    city TEXT,
    state TEXT,
    latitude NUMERIC,
    longitude NUMERIC,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_rules TO authenticated;
GRANT ALL ON public.delivery_rules TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_base TO authenticated;
GRANT ALL ON public.delivery_base TO service_role;

-- RLS
ALTER TABLE public.delivery_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_base ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated full access to delivery_rules" ON public.delivery_rules FOR ALL TO authenticated USING (true);
CREATE POLICY "Allow authenticated full access to delivery_base" ON public.delivery_base FOR ALL TO authenticated USING (true);

-- Seed Initial Data based on requirement
INSERT INTO public.delivery_rules (city, region, rule_type, max_distance_km, fee, priority) VALUES
('Búzios', NULL, 'distance', 33, 70, 0),
('Búzios', NULL, 'distance', 9999, 80, 0),
('Cabo Frio', NULL, 'fixed', NULL, 70, 0),
('Cabo Frio', NULL, 'distance', 37, 70, 1),
('Cabo Frio', NULL, 'distance', 9999, 80, 0),
('Cabo Frio', 'Hospital Jardim Esperança', 'fixed', NULL, 50, 10),
('São Pedro da Aldeia', NULL, 'distance', 33, 70, 0),
('São Pedro da Aldeia', NULL, 'distance', 9999, 80, 0),
('Unamar', NULL, 'fixed', NULL, 15, 10),
('Rio das Ostras', 'Trevo', 'fixed', NULL, 25, 10),
('Rio das Ostras', 'Costa Azul', 'fixed', NULL, 40, 10),
('Rio das Ostras', 'Âncora', 'fixed', NULL, 50, 10),
('Rio das Ostras', 'Mar do Norte', 'fixed', NULL, 60, 10),
('Macaé', NULL, 'distance', 40, 100, 0),
('Macaé', NULL, 'distance', 9999, 130, 0);

-- Initial Base (Placeholder - User will fill)
INSERT INTO public.delivery_base (id, city, state) VALUES (1, 'Cabo Frio', 'RJ');
