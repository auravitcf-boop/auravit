-- Grant execute permission on the is_my_deliverer function to authenticated and anon roles
-- This function is used in RLS policies, so it needs to be executable by the roles accessing the tables.

GRANT EXECUTE ON FUNCTION public.is_my_deliverer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_my_deliverer(uuid) TO anon;

-- Also ensure can_view_route has proper permissions as it is used in RLS too
GRANT EXECUTE ON FUNCTION public.can_view_route(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_route(uuid) TO anon;

-- Ensure the public schema itself is accessible (usually is, but good to be explicit for functions)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO anon;
