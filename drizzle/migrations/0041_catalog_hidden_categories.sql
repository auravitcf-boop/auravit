-- Categorias que o admin esconde na loja. São duas escolhas independentes:
--   catalog_hidden_rows: não aparece como carrossel em "Todos" (a aba continua no menu);
--   catalog_hidden_tabs: não aparece no menu de categorias (o carrossel continua em "Todos").
alter table public.app_settings
  add column if not exists catalog_hidden_rows text[] not null default '{}',
  add column if not exists catalog_hidden_tabs text[] not null default '{}';

-- A loja lê as configurações por esta função; ela passa a entregar também as duas listas.
create or replace function public.public_app_settings()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce((
    select jsonb_object_agg(e.key, e.value)
    from public.app_settings s, jsonb_each(to_jsonb(s)) e
    where s.id = 1
      and (e.key like 'fee\_credit\_%'
        or e.key in ('fee_debit', 'whatsapp_template', 'pix_key', 'pix_name', 'pix_city', 'show_low_stock',
                     'catalog_hidden_rows', 'catalog_hidden_tabs'))
  ), '{}'::jsonb)
$function$;
