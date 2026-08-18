
-- Corrigindo permissões de logística e acesso de entregadores

-- 1. Garantir que a função has_role seja reconhecida corretamente
-- O erro anterior indicava que public.has_role(uuid, app_role) não existia
-- Vamos recriá-la para garantir que os tipos batam exatamente
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- 2. Recriar funções auxiliares de logística com tipos explícitos
CREATE OR REPLACE FUNCTION public.is_my_deliverer(_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.deliverers
    WHERE user_id = _user_id AND active = true
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.can_view_route(_route_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.delivery_routes r
    JOIN public.deliverers d ON d.id = r.deliverer_id
    WHERE r.id = _route_id 
      AND d.user_id = auth.uid()
      AND d.active = true
      AND r.released = true
  );
END;
$$;

-- 3. Habilitar RLS (idempotente)
ALTER TABLE public.deliverers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_route_stops ENABLE ROW LEVEL SECURITY;

-- 4. GRANTS (Crucial para a Data API)
GRANT SELECT ON public.deliverers TO authenticated;
GRANT SELECT ON public.delivery_routes TO authenticated;
GRANT SELECT, UPDATE ON public.delivery_route_stops TO authenticated;

GRANT SELECT ON public.deliverers TO anon;
GRANT SELECT ON public.delivery_routes TO anon;
GRANT SELECT, UPDATE ON public.delivery_route_stops TO anon;

GRANT ALL ON public.deliverers TO service_role;
GRANT ALL ON public.delivery_routes TO service_role;
GRANT ALL ON public.delivery_route_stops TO service_role;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_my_deliverer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_route(uuid) TO authenticated;

-- 5. POLÍTICAS
DROP POLICY IF EXISTS "Deliverers can view their own profile" ON public.deliverers;
CREATE POLICY "Deliverers can view their own profile"
ON public.deliverers
FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Deliverers can view their assigned released routes" ON public.delivery_routes;
CREATE POLICY "Deliverers can view their assigned released routes"
ON public.delivery_routes
FOR SELECT
TO authenticated
USING (
  (EXISTS (
    SELECT 1 FROM public.deliverers d 
    WHERE d.id = deliverer_id AND d.user_id = auth.uid() AND d.active = true
  ) AND released = true)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "Deliverers can view/update their assigned stops" ON public.delivery_route_stops;
CREATE POLICY "Deliverers can view/update their assigned stops"
ON public.delivery_route_stops
FOR ALL
TO authenticated
USING (
  public.can_view_route(route_id)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
)
WITH CHECK (
  public.can_view_route(route_id)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);
