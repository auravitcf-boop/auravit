-- Renomear categoria principal falhava com "UPDATE requires a WHERE clause":
-- o banco recusa UPDATE sem WHERE, e a troca do nome nas opções de ocultar não tinha.
-- Agora só mexe nas linhas que guardam o nome antigo.
create or replace function private.catalog_categories_after_rename()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.name is distinct from old.name and new.parent_id is null then
    update public.products set category = new.name where category_id in (
      with recursive down as (
        select new.id as id
        union all
        select c.id from public.catalog_categories c join down on c.parent_id = down.id
      ) select id from down
    );
    update public.app_settings set
      catalog_hidden_rows = array_replace(catalog_hidden_rows, old.name, new.name),
      catalog_hidden_tabs = array_replace(catalog_hidden_tabs, old.name, new.name)
    where old.name = any(catalog_hidden_rows) or old.name = any(catalog_hidden_tabs);
  end if;
  return null;
end $$;
