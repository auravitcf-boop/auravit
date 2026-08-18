
-- Restringindo o acesso às funções SECURITY DEFINER de logística
-- Revogando permissões públicas por padrão e garantindo acesso apenas via RLS

-- 1. Revogar permissão pública de execução (evita execução direta via API)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_my_deliverer(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.can_view_route(uuid) FROM public, anon, authenticated;

-- 2. Garantir que as funções possam ser chamadas internamente pelo PostgreSQL
-- (Necessário para que as políticas de RLS continuem funcionando)
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_my_deliverer(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.can_view_route(uuid) TO service_role;

-- 3. As políticas de RLS usam o contexto do proprietário da função para SECURITY DEFINER, 
-- então elas continuarão funcionando sem precisar de GRANT direto aos usuários.
