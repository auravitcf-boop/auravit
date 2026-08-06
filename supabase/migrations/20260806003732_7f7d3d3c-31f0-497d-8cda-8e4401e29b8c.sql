GRANT EXECUTE ON FUNCTION public.is_my_deliverer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_my_deliverer(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_my_deliverer(uuid) TO anon;

COMMENT ON FUNCTION public.is_my_deliverer(uuid) IS 'Checks if the authenticated user is the deliverer. Fixes permission denied for function is_my_deliverer.';