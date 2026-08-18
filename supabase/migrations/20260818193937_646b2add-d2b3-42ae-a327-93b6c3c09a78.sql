
-- 1. Ensure Table Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deliverers TO authenticated;
GRANT ALL ON public.deliverers TO service_role;

-- 2. Clean up existing policies to avoid conflicts
DROP POLICY IF EXISTS "admins manage deliverers" ON public.deliverers;
DROP POLICY IF EXISTS "admins read deliverers" ON public.deliverers;
DROP POLICY IF EXISTS "Deliverers can view their own profile" ON public.deliverers;
DROP POLICY IF EXISTS "deliverers self read" ON public.deliverers;

-- 3. Create clean, comprehensive policies using the private.has_role helper
-- Admin: full access (ALL covers SELECT, INSERT, UPDATE, DELETE)
CREATE POLICY "admin_all_deliverers" ON public.deliverers
FOR ALL TO authenticated
USING (private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));

-- Deliverer: view own profile
CREATE POLICY "deliverer_view_self" ON public.deliverers
FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- 4. Fix permissions for logistical functions used in other policies
-- Ensure the private schema functions are accessible to the RLS context
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_my_deliverer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_route(uuid) TO authenticated;
