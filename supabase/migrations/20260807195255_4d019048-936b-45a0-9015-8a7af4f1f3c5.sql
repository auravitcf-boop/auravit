ALTER TABLE public.deliverers ADD CONSTRAINT deliverers_phone_key UNIQUE (phone);
GRANT SELECT ON public.deliverers TO anon; -- Necessário para verificar existência antes do login
