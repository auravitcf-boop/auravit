-- Update or insert the webhook settings for ID 1
INSERT INTO public.google_contacts_settings (id, webhook_url, integration_type, sync_enabled)
VALUES (1, 'https://hooks.zapier.com/hooks/catch/28466943/468q0nn/', 'webhook', true)
ON CONFLICT (id) DO UPDATE 
SET webhook_url = EXCLUDED.webhook_url,
    integration_type = EXCLUDED.integration_type,
    sync_enabled = EXCLUDED.sync_enabled;