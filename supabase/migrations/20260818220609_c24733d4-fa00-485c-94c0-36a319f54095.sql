ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS google_contact_id TEXT;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS google_sync_status TEXT DEFAULT 'pending' CHECK (google_sync_status IN ('synced', 'pending', 'error', 'no_connection'));
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS last_google_sync_at TIMESTAMPTZ;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS google_sync_error TEXT;