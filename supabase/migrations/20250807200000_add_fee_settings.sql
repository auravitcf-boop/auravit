-- Adiciona suporte a configurações de taxas e melhora integridade da Operação do Dia
CREATE TABLE IF NOT EXISTS public.app_settings (
    id integer PRIMARY KEY DEFAULT 1,
    fee_credit_1x decimal(5,2) DEFAULT 0.00,
    fee_credit_2x decimal(5,2) DEFAULT 0.00,
    fee_credit_12x decimal(5,2) DEFAULT 0.00,
    fee_debit decimal(5,2) DEFAULT 0.00,
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT one_row CHECK (id = 1)
);

-- Concede acesso
GRANT SELECT, INSERT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;

-- RLS
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DO \$\$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'app_settings' AND policyname = 'Admins can manage app settings'
    ) THEN
        CREATE POLICY "Admins can manage app settings" 
        ON public.app_settings 
        FOR ALL 
        TO authenticated 
        USING (public.has_role(auth.uid(), 'admin'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'app_settings' AND policyname = 'Authenticated users can read app settings'
    ) THEN
        CREATE POLICY "Authenticated users can read app settings" 
        ON public.app_settings 
        FOR SELECT 
        TO authenticated 
        USING (true);
    END IF;
END
\$\$;

-- Seed inicial
INSERT INTO public.app_settings (id, fee_credit_1x, fee_credit_2x, fee_credit_12x, fee_debit)
VALUES (1, 3.5, 4.8, 12.5, 1.5)
ON CONFLICT (id) DO NOTHING;
