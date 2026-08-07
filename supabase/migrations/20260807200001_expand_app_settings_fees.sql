-- Adiciona colunas para taxas de crédito de 1x a 12x na tabela app_settings
ALTER TABLE public.app_settings 
ADD COLUMN IF NOT EXISTS fee_credit_3x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_4x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_5x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_6x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_7x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_8x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_9x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_10x numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_credit_11x numeric DEFAULT 0;

-- Conceder permissões para que o authenticated possa ler e service_role possa tudo
GRANT SELECT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
