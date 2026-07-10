-- =========================================================
-- Comparador de custos: cidades, lojas, freteiros, produtos, preços
-- =========================================================

-- ---------- comp_cities ----------
CREATE TABLE public.comp_cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_cities TO authenticated;
GRANT ALL ON public.comp_cities TO service_role;

ALTER TABLE public.comp_cities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "comp_cities admin all"
  ON public.comp_cities FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER comp_cities_updated_at
  BEFORE UPDATE ON public.comp_cities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- comp_stores ----------
CREATE TABLE public.comp_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES public.comp_cities(id) ON DELETE CASCADE,
  name text NOT NULL,
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX comp_stores_city_id_idx ON public.comp_stores(city_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_stores TO authenticated;
GRANT ALL ON public.comp_stores TO service_role;

ALTER TABLE public.comp_stores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "comp_stores admin all"
  ON public.comp_stores FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER comp_stores_updated_at
  BEFORE UPDATE ON public.comp_stores
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- comp_freighters ----------
CREATE TYPE public.comp_freight_type AS ENUM ('fixed', 'per_product', 'per_order');

CREATE TABLE public.comp_freighters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES public.comp_cities(id) ON DELETE CASCADE,
  name text NOT NULL,
  freight_value numeric(12,2) NOT NULL DEFAULT 0,
  freight_type public.comp_freight_type NOT NULL DEFAULT 'fixed',
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX comp_freighters_city_id_idx ON public.comp_freighters(city_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_freighters TO authenticated;
GRANT ALL ON public.comp_freighters TO service_role;

ALTER TABLE public.comp_freighters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "comp_freighters admin all"
  ON public.comp_freighters FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER comp_freighters_updated_at
  BEFORE UPDATE ON public.comp_freighters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- comp_products ----------
CREATE TABLE public.comp_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text,
  category text,
  brand text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX comp_products_name_idx ON public.comp_products(name);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_products TO authenticated;
GRANT ALL ON public.comp_products TO service_role;

ALTER TABLE public.comp_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "comp_products admin all"
  ON public.comp_products FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER comp_products_updated_at
  BEFORE UPDATE ON public.comp_products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- comp_prices ----------
CREATE TABLE public.comp_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.comp_products(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.comp_stores(id) ON DELETE CASCADE,
  price numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, store_id)
);

CREATE INDEX comp_prices_product_id_idx ON public.comp_prices(product_id);
CREATE INDEX comp_prices_store_id_idx ON public.comp_prices(store_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comp_prices TO authenticated;
GRANT ALL ON public.comp_prices TO service_role;

ALTER TABLE public.comp_prices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "comp_prices admin all"
  ON public.comp_prices FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER comp_prices_updated_at
  BEFORE UPDATE ON public.comp_prices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
