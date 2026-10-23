ALTER TABLE public.orders ALTER COLUMN secure_token SET DEFAULT gen_random_uuid();
UPDATE public.orders SET secure_token = gen_random_uuid() WHERE secure_token IS NULL;