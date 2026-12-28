CREATE TABLE public.password_reset_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  failed_attempts integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_reset_codes_user_idx ON public.password_reset_codes (user_id, created_at DESC);
REVOKE ALL ON public.password_reset_codes FROM anon, authenticated;
GRANT ALL ON public.password_reset_codes TO service_role;
ALTER TABLE public.password_reset_codes ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.password_reset_codes IS 'Códigos de uso único gerados pelo admin para troca de senha; acesso apenas pelo servidor (sem políticas).';