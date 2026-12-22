-- Esconde o preço de custo de quem não é administrador.
-- PUBLIQUE O SITE ANTES de rodar: a versão nova lê os itens de "Meus pedidos" por my_order_items().
--
-- Por onde o custo saía:
--   1) products: visitante e cliente logado liam a tabela inteira (cost_price, shipping_cost, ampoule_*).
--   2) get_order_by_token: devolvia o item inteiro, com unit_cost e unit_shipping_cost.
--   3) order_items: o cliente logado lia as linhas dos próprios pedidos, com as mesmas colunas.
-- A loja continua lendo products_public, que não tem custo. O admin continua lendo as tabelas.
--
-- Roda numa transação só. As conferências do começo e do fim cancelam tudo se algo não bater.

BEGIN;

-- 0) Nada que rode com a permissão do cliente pode depender das tabelas que vão fechar.
DO $$
DECLARE v text;
BEGIN
  SELECT string_agg(n.nspname || '.' || p.proname, ', ') INTO v
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname IN ('public', 'private') AND p.prokind = 'f' AND NOT p.prosecdef
     AND p.prosrc ~* '\m(from|join|update)\s+(only\s+)?(public\.)?(products|order_items)\M'
     AND p.prosrc !~* 'has_role'
     AND p.proname <> 'set_product_order'; -- só o admin usa, e ele continua com acesso
  IF v IS NOT NULL THEN
    RAISE EXCEPTION 'Parei sem mudar nada. Funções que leem produtos ou itens com a permissão do cliente: %', v;
  END IF;

  SELECT string_agg(tablename || ' › ' || policyname, ', ') INTO v
    FROM pg_policies
   WHERE schemaname IN ('public', 'storage') AND tablename NOT IN ('products', 'order_items')
     AND concat(qual, ' ', with_check) ~* '\m(from|join)\s+\(*(public\.)?(products|order_items)\M';
  IF v IS NOT NULL THEN
    RAISE EXCEPTION 'Parei sem mudar nada. Regras de outras tabelas que dependem de produtos ou itens: %', v;
  END IF;

  SELECT string_agg(column_name, ', ') INTO v FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'products_public'
     AND (column_name LIKE '%cost%' OR column_name LIKE '%shipping%');
  IF v IS NOT NULL THEN
    RAISE EXCEPTION 'Parei sem mudar nada. products_public mostra custo: %', v;
  END IF;
END $$;

-- 1) Loja: a view passa a ler com a permissão do dono, e só pode ser lida.
--    O REVOKE vem antes do GRANT porque o Supabase libera escrita em view nova por padrão.
ALTER VIEW public.products_public SET (security_invoker = false);
REVOKE ALL ON public.products_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.products_public TO anon, authenticated;

-- 2) Tabelas: ficam só as regras de administrador para ler produtos, e sai a do cliente em order_items.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT tablename, policyname FROM pg_policies
     WHERE schemaname = 'public' AND permissive = 'PERMISSIVE' AND cmd IN ('SELECT', 'ALL')
       AND ((tablename = 'products' AND (coalesce(qual, '') !~* 'has_role' OR qual ~* 'public_visible'))
         OR (tablename = 'order_items' AND qual ~* '\mclients\M'))
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.products FROM PUBLIC, anon;
REVOKE SELECT ON public.order_items FROM PUBLIC, anon;

-- 3) "Meus pedidos": itens do próprio cliente, com a foto e sem o custo.
CREATE OR REPLACE FUNCTION public.my_order_items()
RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT to_jsonb(i) - ARRAY['unit_cost', 'unit_shipping_cost'] || jsonb_build_object('product_image', p.image)
    FROM public.order_items i
    JOIN public.orders o ON o.id = i.order_id
    JOIN public.clients c ON c.id = o.client_id
    LEFT JOIN public.products p ON p.id = i.product_id
   WHERE c.user_id = auth.uid()
   ORDER BY i.order_id, i.id
$$;
REVOKE ALL ON FUNCTION public.my_order_items() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_order_items() TO authenticated;

-- 4) Link do pedido: a função atual vai inteira para private, e a pública tira o custo da resposta.
DO $$
BEGIN
  IF to_regprocedure('private.get_order_by_token_completo(text)') IS NULL THEN
    ALTER FUNCTION public.get_order_by_token(text) RENAME TO get_order_by_token_completo;
    ALTER FUNCTION public.get_order_by_token_completo(text) SET SCHEMA private;
  END IF;
END $$;
REVOKE ALL ON FUNCTION private.get_order_by_token_completo(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_order_by_token(_token text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v jsonb := private.get_order_by_token_completo(_token)::jsonb;
BEGIN
  IF jsonb_typeof(v -> 'order_items') = 'array' THEN
    v := jsonb_set(v, '{order_items}', (
      SELECT coalesce(jsonb_agg(e.item - ARRAY['unit_cost', 'unit_shipping_cost'] ORDER BY e.n), '[]'::jsonb)
        FROM jsonb_array_elements(v -> 'order_items') WITH ORDINALITY AS e(item, n)));
  END IF;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.get_order_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_by_token(text) TO anon, authenticated, service_role;

-- 5) Conferência: age como visitante, cliente e administrador. Qualquer diferença desfaz tudo.
DO $$
DECLARE
  v_total int; v_visiveis int; v_admin uuid; v_cliente uuid; v_itens int; v_itens_cliente int; n int;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE public_visible) INTO v_total, v_visiveis FROM public.products;
  SELECT count(*) INTO v_itens FROM public.order_items;
  SELECT user_id INTO v_admin FROM public.user_roles WHERE role::text = 'admin' LIMIT 1;
  IF v_admin IS NULL THEN RAISE EXCEPTION 'Desfeito: não achei um administrador para conferir.'; END IF;
  SELECT c.user_id, count(*) INTO v_cliente, v_itens_cliente
    FROM public.clients c JOIN public.orders o ON o.client_id = c.id JOIN public.order_items i ON i.order_id = o.id
   WHERE c.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_roles u WHERE u.user_id = c.user_id)
   GROUP BY c.user_id LIMIT 1;

  IF has_table_privilege('anon', 'public.products', 'SELECT') OR has_any_column_privilege('anon', 'public.products', 'SELECT') THEN
    RAISE EXCEPTION 'Desfeito: o visitante ainda lê products.';
  END IF;
  IF has_table_privilege('anon', 'public.products_public', 'INSERT, UPDATE, DELETE')
     OR has_table_privilege('authenticated', 'public.products_public', 'INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'Desfeito: products_public ficou aberta para escrita.';
  END IF;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO n FROM public.products_public;
  RESET ROLE;
  IF n <> v_visiveis THEN RAISE EXCEPTION 'Desfeito: a loja mostraria % de % produtos.', n, v_visiveis; END IF;

  IF v_cliente IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cliente, 'role', 'authenticated')::text, true),
            set_config('request.jwt.claim.sub', v_cliente::text, true);
    SET LOCAL ROLE authenticated;
    SELECT (SELECT count(*) FROM public.products) + (SELECT count(*) FROM public.order_items) INTO n;
    IF n <> 0 THEN RESET ROLE; RAISE EXCEPTION 'Desfeito: o cliente ainda lê % linhas com custo.', n; END IF;
    SELECT count(*) INTO n FROM public.my_order_items();
    RESET ROLE;
    IF n <> v_itens_cliente THEN RAISE EXCEPTION 'Desfeito: o cliente veria % de % itens.', n, v_itens_cliente; END IF;
  END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true),
          set_config('request.jwt.claim.sub', v_admin::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.products;
  IF n <> v_total THEN RESET ROLE; RAISE EXCEPTION 'Desfeito: o admin veria % de % produtos.', n, v_total; END IF;
  SELECT count(*) INTO n FROM public.order_items;
  RESET ROLE;
  IF n <> v_itens THEN RAISE EXCEPTION 'Desfeito: o admin veria % de % itens.', n, v_itens; END IF;
END $$;

COMMIT;
