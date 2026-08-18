# Plan - Fix Deliverer Registration Failure

The "Cadastrar Entregador" (Register Deliverer) functionality is failing due to inconsistent and conflicting Row Level Security (RLS) policies on the `deliverers` table. Recent security hardening moved role checks to a `private` schema and dropped `public` helper functions, but some migrations re-added public ones or kept legacy policies that don't correctly grant `INSERT` permissions to administrators.

## Proposed Changes

### Database Security (Supabase Migration)

- Consolidate all RLS policies for the `deliverers` table to use `private.has_role`.
- Explicitly add a `FOR INSERT` policy for the `admin` role.
- Ensure the `authenticated` role has `INSERT` and `UPDATE` grants on the `deliverers` table.
- Remove redundant or conflicting legacy policies.

### Frontend

- No changes required in the frontend as the issue is purely server-side (RLS restriction).

## Technical Details

### SQL Migration

```sql
-- 1. Ensure Table Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deliverers TO authenticated;
GRANT ALL ON public.deliverers TO service_role;

-- 2. Clean up existing policies to avoid conflicts
DROP POLICY IF EXISTS "admins manage deliverers" ON public.deliverers;
DROP POLICY IF EXISTS "admins read deliverers" ON public.deliverers;
DROP POLICY IF EXISTS "Deliverers can view their own profile" ON public.deliverers;
DROP POLICY IF EXISTS "deliverers self read" ON public.deliverers;

-- 3. Create clean, comprehensive policies using the private.has_role helper
-- Admin: full access
CREATE POLICY "admin_all_deliverers" ON public.deliverers
FOR ALL TO authenticated
USING (private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));

-- Deliverer: view own profile
CREATE POLICY "deliverer_view_self" ON public.deliverers
FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- 4. Fix permissions for logistical functions used in other policies
-- Ensure functions moved to private are accessible to the RLS context
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated;
```
