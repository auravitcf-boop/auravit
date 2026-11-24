CREATE OR REPLACE FUNCTION public.confirm_order_by_token(_token text, _name text, _phone text, _payment_method text, _installments integer, _address text, _email text DEFAULT NULL::text, _cpf text DEFAULT NULL::text, _cep text DEFAULT NULL::text, _street text DEFAULT NULL::text, _number text DEFAULT NULL::text, _complement text DEFAULT NULL::text, _neighborhood text DEFAULT NULL::text, _city text DEFAULT NULL::text, _state text DEFAULT NULL::text, _reference text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public', 'private' AS $function$
DECLARE result jsonb; prev text := current_setting('auravit.history_source', true);
BEGIN
  IF regexp_replace(coalesce(_cpf, ''), '[^0-9]', '', 'g') = '' THEN
    RAISE EXCEPTION 'Informe seu CPF';
  END IF;
  IF length(regexp_replace(_cpf, '[^0-9]', '', 'g')) <> 11 THEN
    RAISE EXCEPTION 'CPF inválido';
  END IF;
  PERFORM set_config('auravit.history_source', 'client', true);
  result := private.confirm_order_by_token_impl(_token,_name,_phone,_payment_method,_installments,_address,_email,_cpf,_cep,_street,_number,_complement,_neighborhood,_city,_state,_reference);
  PERFORM set_config('auravit.history_source', coalesce(prev, ''), true);
  RETURN result;
END $function$;