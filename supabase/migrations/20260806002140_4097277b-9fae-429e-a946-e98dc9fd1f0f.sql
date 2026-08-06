CREATE TABLE IF NOT EXISTS public.google_contacts_settings (
  id integer PRIMARY KEY DEFAULT 1,
  client_id text,
  client_secret text,
  refresh_token text,
  account_email text,
  sync_enabled boolean NOT NULL DEFAULT true,
  oauth_state text,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT google_contacts_settings_singleton CHECK (id = 1)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.google_contacts_settings TO authenticated;
GRANT ALL ON public.google_contacts_settings TO service_role;

ALTER TABLE public.google_contacts_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage google contacts settings" ON public.google_contacts_settings;
CREATE POLICY "Admins manage google contacts settings"
ON public.google_contacts_settings
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

DROP TRIGGER IF EXISTS t_google_contacts_settings_updated ON public.google_contacts_settings;
CREATE TRIGGER t_google_contacts_settings_updated
BEFORE UPDATE ON public.google_contacts_settings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.google_contacts_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.google_contacts_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_name text NOT NULL,
  contact_phone text,
  status text NOT NULL DEFAULT 'success',
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.google_contacts_sync_log TO authenticated;
GRANT ALL ON public.google_contacts_sync_log TO service_role;

ALTER TABLE public.google_contacts_sync_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read google contacts sync log" ON public.google_contacts_sync_log;
CREATE POLICY "Admins read google contacts sync log"
ON public.google_contacts_sync_log
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));
