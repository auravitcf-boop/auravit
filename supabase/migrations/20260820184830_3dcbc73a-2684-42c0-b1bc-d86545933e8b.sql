DROP TABLE IF EXISTS public.google_contacts_sync_log;
DROP TABLE IF EXISTS public.google_contacts_settings;
ALTER TABLE public.clients DROP COLUMN IF EXISTS google_sync_status;
ALTER TABLE public.clients DROP COLUMN IF EXISTS google_sync_error;