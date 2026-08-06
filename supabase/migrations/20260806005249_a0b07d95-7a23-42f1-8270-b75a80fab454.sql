ALTER TABLE public.google_contacts_settings ADD COLUMN IF NOT EXISTS webhook_url text;
ALTER TABLE public.google_contacts_settings ADD COLUMN IF NOT EXISTS integration_type text DEFAULT 'google_contacts' CHECK (integration_type IN ('google_contacts', 'webhook'));
GRANT ALL ON public.google_contacts_settings TO authenticated, service_role;