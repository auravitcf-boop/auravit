
-- Garantindo permissões de leitura na tabela profiles para entregadores autenticados
-- Isso é necessário para que a função getMyDeliverer (via RLS ou busca direta) funcione
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;

-- Assegurar que a tabela deliverers tenha as permissões corretas
GRANT SELECT ON public.deliverers TO authenticated;
GRANT SELECT ON public.deliverers TO anon;
