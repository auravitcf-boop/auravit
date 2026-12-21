-- Chave da extensão do WhatsApp colada no admin (Configurações › Envio automático).
-- A extensão cria a chave (AV-XXXX-XXXX-XXXX); o site guarda só o hash SHA-256 em whatsapp.tokens (nome 'extensao'),
-- o mesmo que wa_ext_ping, wa_ext_pegar e wa_ext_pix_autorizar já conferem. Substitui o comando que era rodado no Lovable.
CREATE OR REPLACE FUNCTION public.wa_ext_chave_definir(p_chave text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, whatsapp
AS $$
DECLARE
  v_chave text := upper(btrim(coalesce(p_chave, '')));
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Só administrador pode trocar a chave da extensão.';
  END IF;
  IF v_chave !~ '^AV-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$' THEN
    RAISE EXCEPTION 'Chave inválida. Copie a chave em Configurações › Envios automáticos, na extensão.';
  END IF;
  UPDATE whatsapp.tokens
     SET hash = encode(sha256(convert_to(v_chave, 'UTF8')), 'hex'), ativo = true
   WHERE nome = 'extensao';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não achei o registro da extensão em whatsapp.tokens.';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_ext_chave_definir(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.wa_ext_chave_definir(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
