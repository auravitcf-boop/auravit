ALTER TABLE google_sync.jobs ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'create';
ALTER TABLE google_sync.scan ADD COLUMN IF NOT EXISTS started_at timestamptz;

CREATE OR REPLACE FUNCTION google_sync.phone_key(p text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  select case when length(regexp_replace(coalesce(p,''),'\D','','g')) >= 8 then right(regexp_replace(p,'\D','','g'), 8) end $$;

CREATE OR REPLACE FUNCTION google_sync.tick()
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare t google_sync.token%rowtype; r record; resp record; body jsonb; person jsonb; v_client public.clients%rowtype; v_match text; v_fired boolean := false;
begin
if google_sync.secret('google_refresh_token') is null then return; end if;
select * into t from google_sync.token where id = 1 for update;
if t.request_id is not null then
select status_code, content, error_msg into resp from net._http_response where id = t.request_id;
if found then
if resp.status_code = 200 then
body := resp.content::jsonb;
update google_sync.token set access_token = body->>'access_token', expires_at = now() + make_interval(secs => (body->>'expires_in')::int - 120), request_id = null where id = 1;
else
raise warning 'google token error: % %', resp.status_code, coalesce(resp.content, resp.error_msg);
update google_sync.token set request_id = null where id = 1;
end if;
select * into t from google_sync.token where id = 1;
end if;
end if;
if (t.access_token is null or t.expires_at < now()) and t.request_id is null then
update google_sync.token set request_id = net.http_post(url := 'https://oauth2.googleapis.com/token', body := jsonb_build_object('client_id', google_sync.secret('google_client_id'), 'client_secret', google_sync.secret('google_client_secret'), 'refresh_token', google_sync.secret('google_refresh_token'), 'grant_type', 'refresh_token'), headers := '{"Content-Type":"application/json"}'::jsonb) where id = 1;
return;
end if;
if t.access_token is null or t.expires_at < now() then return; end if;
for r in select j.client_id, j.request_id, j.stage from google_sync.jobs j where j.request_id is not null loop
select status_code, content, error_msg into resp from net._http_response where id = r.request_id;
continue when not found;
select * into v_client from public.clients where id = r.client_id;
if not found then delete from google_sync.jobs where client_id = r.client_id; continue; end if;
if r.stage = 'search' then
if resp.status_code = 200 then
select x->'person'->>'resourceName' into v_match
from jsonb_array_elements(coalesce(resp.content::jsonb->'results','[]'::jsonb)) x,
     jsonb_array_elements(coalesce(x->'person'->'phoneNumbers','[]'::jsonb)) ph
where google_sync.phone_key(ph->>'value') = google_sync.phone_key(v_client.whatsapp) limit 1;
if v_match is not null then
update public.clients set google_contact_id = v_match, last_google_sync_at = now() where id = r.client_id;
delete from google_sync.jobs where client_id = r.client_id;
insert into google_sync.updates (client_id) values (r.client_id) on conflict (client_id) do update set stage = 'get', request_id = null, attempts = 0, last_error = null, updated_at = now();
else
update google_sync.jobs set stage = 'create', updated_at = now(), request_id = net.http_post(url := 'https://people.googleapis.com/v1/people:createContact', body := google_sync.person_json(v_client), headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || t.access_token), timeout_milliseconds := 30000) where client_id = r.client_id;
end if;
else
update google_sync.jobs set request_id = null, last_error = left(coalesce(resp.content, resp.error_msg, resp.status_code::text), 500), updated_at = now() where client_id = r.client_id;
if resp.status_code = 401 then update google_sync.token set access_token = null where id = 1; end if;
end if;
elsif resp.status_code = 200 then
update public.clients set google_contact_id = resp.content::jsonb->>'resourceName', last_google_sync_at = now() where id = r.client_id;
delete from google_sync.jobs where client_id = r.client_id;
else
-- resposta perdida: não recria às cegas (attempts 99 trava)
update google_sync.jobs set attempts = case when resp.status_code is null then 99 else attempts end, stage = 'search', request_id = null, last_error = left(coalesce(resp.content, resp.error_msg, resp.status_code::text), 500), updated_at = now() where client_id = r.client_id;
if resp.status_code = 401 then update google_sync.token set access_token = null where id = 1; end if;
end if;
end loop;
for r in select c.* from public.clients c where c.google_contact_id is null and c.created_at >= (select sync_from from google_sync.config where id = 1) and not exists (select 1 from google_sync.jobs j where j.client_id = c.id and (j.request_id is not null or j.attempts >= 5)) order by c.created_at limit 2 loop
if not v_fired then
perform net.http_get(url := 'https://people.googleapis.com/v1/people:searchContacts', params := jsonb_build_object('query', '', 'readMask', 'phoneNumbers'), headers := jsonb_build_object('Authorization', 'Bearer ' || t.access_token));
v_fired := true;
end if;
insert into google_sync.jobs (client_id, stage, request_id, attempts) values (r.id, 'search', net.http_get(url := 'https://people.googleapis.com/v1/people:searchContacts', params := jsonb_build_object('query', coalesce(google_sync.phone_key(r.whatsapp), r.whatsapp), 'readMask', 'phoneNumbers', 'pageSize', '30'), headers := jsonb_build_object('Authorization', 'Bearer ' || t.access_token), timeout_milliseconds := 30000), 1)
on conflict (client_id) do update set stage = 'search', request_id = excluded.request_id, attempts = google_sync.jobs.attempts + 1, updated_at = now();
end loop;
end $function$;

-- Procurar repetidos (admin)
INSERT INTO google_sync.scan (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.google_duplicates_scan_start() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare t google_sync.token%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  select * into t from google_sync.token where id = 1;
  if t.access_token is null or t.expires_at < now() then return false; end if;
  update google_sync.scan set started_at = now(), request_id = net.http_get(
    url := 'https://people.googleapis.com/v1/people/me/connections',
    params := jsonb_build_object('personFields', 'names,phoneNumbers', 'pageSize', '1000'),
    headers := jsonb_build_object('Authorization', 'Bearer ' || t.access_token), timeout_milliseconds := 60000) where id = 1;
  return true;
end $$;

CREATE OR REPLACE FUNCTION public.google_duplicates_scan_result() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare v_req bigint; resp record;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  select request_id into v_req from google_sync.scan where id = 1;
  if v_req is null then return jsonb_build_object('state', 'idle'); end if;
  select status_code, content, error_msg into resp from net._http_response where id = v_req;
  if not found then return jsonb_build_object('state', 'running'); end if;
  if resp.status_code <> 200 then return jsonb_build_object('state', 'error', 'error', left(coalesce(resp.content, resp.error_msg, ''), 300)); end if;
  return jsonb_build_object('state', 'done', 'groups', coalesce((
    with p as (
      select x->>'resourceName' rn, coalesce(x->'names'->0->>'displayName', '') nm, ph->>'value' phone, google_sync.phone_key(ph->>'value') k
      from jsonb_array_elements(coalesce(resp.content::jsonb->'connections', '[]'::jsonb)) x,
           jsonb_array_elements(coalesce(x->'phoneNumbers', '[]'::jsonb)) ph
    ), d as (select distinct rn, nm, phone, k from p where k is not null),
    g as (select k from d group by k having count(distinct rn) > 1)
    select jsonb_agg(jsonb_build_object('key', g.k,
      'client', (select jsonb_build_object('id', c.id, 'name', c.name, 'contact', c.google_contact_id) from public.clients c where google_sync.phone_key(c.whatsapp) = g.k order by (c.google_contact_id is not null) desc limit 1),
      'contacts', (select jsonb_agg(distinct jsonb_build_object('resourceName', d.rn, 'name', d.nm, 'phone', d.phone)) from d where d.k = g.k)))
    from g), '[]'::jsonb));
end $$;

CREATE OR REPLACE FUNCTION public.google_duplicates_delete(_resource_names text[]) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare n integer;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  insert into google_sync.deletions (resource_name, client_name)
  select x, 'repetido' from unnest(_resource_names) x
  where x like 'people/%' and not exists (select 1 from public.clients c where c.google_contact_id = x);
  get diagnostics n = row_count;
  return n;
end $$;

REVOKE ALL ON FUNCTION public.google_duplicates_scan_start(), public.google_duplicates_scan_result(), public.google_duplicates_delete(text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.google_duplicates_scan_start(), public.google_duplicates_scan_result(), public.google_duplicates_delete(text[]) TO authenticated;