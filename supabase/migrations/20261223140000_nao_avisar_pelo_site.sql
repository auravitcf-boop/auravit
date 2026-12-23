-- "Não avisar" ao mudar o status pelo site.
-- 1) A mensagem de status entra na fila agendada para alguns segundos depois.
-- 2) Nesse tempo o admin pode segurar (e desfazer).
-- 3) Só o servidor do site pode pôr mensagem na fila por wa_enviar_servidor.
begin;

drop function if exists public.wa_enviar_servidor(text, text, text);
create function public.wa_enviar_servidor(
  p_telefone text, p_mensagem text, p_origem text default 'site', p_segundos integer default 0)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  return jsonb_build_object('success', true, 'id', whatsapp.enfileirar(
    p_telefone, p_mensagem, 'texto', null, null, null,
    coalesce(nullif(left(p_origem, 30), ''), 'site'),
    now() + make_interval(secs => greatest(0, least(coalesce(p_segundos, 0), 60))), null));
end $$;
revoke all on function public.wa_enviar_servidor(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.wa_enviar_servidor(text, text, text, integer) to service_role;

-- Mensagens de status que ainda dá tempo de segurar.
create or replace function public.wa_avisos_em_espera()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'não permitido' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', f.id, 'nome', o.client_name,
             'falta_ms', floor(extract(epoch from f.agendar_para - now()) * 1000)) order by f.id)
      from public.whatsapp_notifications n
      join whatsapp.fila f on f.id = n.queue_id
      join public.orders o on o.id = n.order_id
     where f.status = 'pendente' and f.agendar_para > now()), '[]'::jsonb);
end $$;

-- Segura (p_nao = true) ou devolve para a fila (false). Volta quantas mudaram:
-- a que a extensão já pegou não muda.
create or replace function public.wa_aviso_segurar(p_ids bigint[], p_nao boolean)
returns integer language plpgsql security definer set search_path to '' as $$
declare n integer;
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'não permitido' using errcode = '42501';
  end if;
  if p_nao then
    update whatsapp.fila f
       set status = 'cancelado', concluido_em = now(), erro = 'Não avisar: escolhido ao mudar o status'
     where f.id = any(p_ids) and f.status = 'pendente'
       and exists (select 1 from public.whatsapp_notifications w where w.queue_id = f.id);
  else
    update whatsapp.fila f
       set status = 'pendente', concluido_em = null, erro = null, agendar_para = now()
     where f.id = any(p_ids) and f.status = 'cancelado'
       and f.erro = 'Não avisar: escolhido ao mudar o status'
       and f.concluido_em > now() - interval '5 minutes'
       and exists (select 1 from public.whatsapp_notifications w where w.queue_id = f.id);
  end if;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.wa_avisos_em_espera() from public, anon;
revoke all on function public.wa_aviso_segurar(bigint[], boolean) from public, anon;
grant execute on function public.wa_avisos_em_espera() to authenticated;
grant execute on function public.wa_aviso_segurar(bigint[], boolean) to authenticated;

-- Histórico do pedido: mostra "Sem aviso" quando a mensagem foi segurada.
create or replace function public.get_order_history(_order_id uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
BEGIN
 IF NOT coalesce(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'Não permitido' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',h.id,'status',h.status,'source',h.source,'eventType',h.event_type,'actor',h.changed_by_name,'createdAt',h.created_at,'messageState',CASE WHEN f.status='enviado' THEN 'sent' WHEN f.status='cancelado' THEN 'skipped' WHEN f.status='erro' OR n.ok=false THEN 'failed' WHEN n.ok=true THEN 'queued' WHEN n.id IS NOT NULL THEN 'pending' ELSE 'unrecorded' END) ORDER BY h.created_at,h.id)
 FROM public.order_status_history h LEFT JOIN public.whatsapp_notifications n ON n.history_id=h.id LEFT JOIN whatsapp.fila f ON f.id=n.queue_id WHERE h.order_id=_order_id),'[]'::jsonb);
END $$;

notify pgrst, 'reload schema';
commit;
