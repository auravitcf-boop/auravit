-- Permissões para delivery_routes
GRANT SELECT ON public.delivery_routes TO authenticated;
GRANT SELECT ON public.delivery_routes TO anon; -- Necessário para visualização pública via secure_token
GRANT ALL ON public.delivery_routes TO service_role;

-- Permissões para delivery_route_stops
GRANT SELECT, UPDATE ON public.delivery_route_stops TO authenticated;
GRANT SELECT ON public.delivery_route_stops TO anon;
GRANT ALL ON public.delivery_route_stops TO service_role;

-- Permissões para deliverers (necessário para o loader de rotas)
GRANT SELECT ON public.deliverers TO authenticated;
GRANT SELECT ON public.deliverers TO anon;
GRANT ALL ON public.deliverers TO service_role;

-- RLS para deliverers
ALTER TABLE public.deliverers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Qualquer pessoa pode checar se entregador existe por telefone"
ON public.deliverers FOR SELECT
TO anon, authenticated
USING (true);

-- RLS para delivery_routes
ALTER TABLE public.delivery_routes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Entregadores veem suas próprias rotas"
ON public.delivery_routes FOR SELECT
TO authenticated
USING (
  deliverer_id IN (
    SELECT id FROM public.deliverers WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Visualização pública via token"
ON public.delivery_routes FOR SELECT
TO anon, authenticated
USING (released = true);

-- RLS para delivery_route_stops
ALTER TABLE public.delivery_route_stops ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Entregadores gerenciam suas paradas"
ON public.delivery_route_stops FOR SELECT
TO authenticated
USING (
  route_id IN (
    SELECT id FROM public.delivery_routes 
    WHERE deliverer_id IN (SELECT id FROM public.deliverers WHERE user_id = auth.uid())
  )
);

CREATE POLICY "Entregadores atualizam status das paradas"
ON public.delivery_route_stops FOR UPDATE
TO authenticated
USING (
  route_id IN (
    SELECT id FROM public.delivery_routes 
    WHERE deliverer_id IN (SELECT id FROM public.deliverers WHERE user_id = auth.uid())
  )
)
WITH CHECK (
  route_id IN (
    SELECT id FROM public.delivery_routes 
    WHERE deliverer_id IN (SELECT id FROM public.deliverers WHERE user_id = auth.uid())
  )
);

CREATE POLICY "Visualização pública de paradas via rota liberada"
ON public.delivery_route_stops FOR SELECT
TO anon, authenticated
USING (
  route_id IN (SELECT id FROM public.delivery_routes WHERE released = true)
);