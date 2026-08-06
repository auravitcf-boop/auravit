-- Adicionar permissões explícitas para a tabela delivery_routes
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_routes TO authenticated;
GRANT ALL ON public.delivery_routes TO service_role;

-- Adicionar permissões explícitas para a tabela delivery_route_stops
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_route_stops TO authenticated;
GRANT ALL ON public.delivery_route_stops TO service_role;

-- Garantir que anon possa ler rotas liberadas via token (já existe política mas falta o GRANT)
GRANT SELECT ON public.delivery_routes TO anon;
GRANT SELECT ON public.delivery_route_stops TO anon;
