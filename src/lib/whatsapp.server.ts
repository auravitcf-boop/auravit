/** Puts a WhatsApp message in the Auravit queue (whatsapp.fila); the Chrome extension sends it.
 *  Server-only: calls wa_enviar_servidor with the service role, so no endpoint or API key is needed.
 *  ok = queued (sending happens when WhatsApp Web is open in Chrome). */
export async function sendViaExtension(
  _settings: unknown,
  phone: string,
  message: string,
  origem = "site",
  /** Espera na fila antes de sair: tempo de o admin escolher "não avisar". */
  segundos = 0,
): Promise<{ ok: boolean; error?: string; queueId?: number }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).rpc("wa_enviar_servidor", {
      p_telefone: phone,
      p_mensagem: message,
      p_origem: origem,
      p_segundos: segundos,
    });
    if (error) return { ok: false, error: String(error.message ?? error).slice(0, 300) };
    const queueId = Number(data?.id);
    return Number.isFinite(queueId) && queueId > 0 ? { ok: true, queueId } : { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 300) };
  }
}

/** Transportadora confirmou entrega: pedido despachado vira "Entregue".
 *  A mensagem ao cliente sai só pelo trigger de status (modelo "Entregue"), uma única vez. */
export async function markDeliveredFromCarrier(admin: any, orderId: string, key?: string): Promise<boolean> {
  const patch: Record<string, unknown> = { whatsapp_rastreio: false };
  if (key) patch.whatsapp_rastreio_ultimo = key;
  await admin.from("orders").update(patch).eq("id", orderId);
  const { data, error } = await admin.rpc("mark_carrier_delivered", { _order_id: orderId });
  if (error) console.error("entregue transportadora", error.message);
  return data === true;
}

/** Avisos do rastreio: para cada pedido com o aviso ligado, manda no WhatsApp a novidade nova da SPX.
 *  Roda pelo cron a cada 30 min (/api/public/whatsapp-followups?tipo=rastreio). */
export async function runTrackingUpdates(
  admin: any,
): Promise<{ vistos: number; enviados: number; desligados: number }> {
  const { fetchSpxEvents, eventKey, isDeliveredText } = await import("@/utils/tracking");
  const { data, error } = await admin
    .from("orders")
    .select("id, client_phone, tracking_code, status, created_at, whatsapp_rastreio, whatsapp_rastreio_ultimo")
    .or("whatsapp_rastreio.eq.true,status.eq.dispatched")
    .eq("delivery_type", "standard")
    .not("tracking_code", "is", null)
    .not("status", "in", "(cancelled,delivered)")
    .order("created_at", { ascending: false })
    .limit(80);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as any[];
  const { data: ws } = await admin.from("whatsapp_settings").select("msg_tracking").eq("id", 1).single();
  const tpl: string =
    ws?.msg_tracking?.trim() || "📦 *Pedido #{codigo}*\n{novidade}{local}\n\nAcompanhe: {link_rastreio}";
  let enviados = 0;
  let desligados = 0;
  const limite = Date.now() - 45 * 86400000;
  for (let i = 0; i < rows.length; i += 6) {
    await Promise.all(
      rows.slice(i, i + 6).map(async (o) => {
        if (new Date(o.created_at).getTime() < limite) {
          await admin.from("orders").update({ whatsapp_rastreio: false }).eq("id", o.id);
          desligados++;
          return;
        }
        try {
          const { events } = await fetchSpxEvents(String(o.tracking_code));
          const e = events[0];
          if (!e) return;
          const key = eventKey(e);
          // Entregue: só muda o status; a mensagem vem do modelo "Entregue", nunca a do rastreio.
          if (isDeliveredText(e.description)) {
            await markDeliveredFromCarrier(admin, o.id, key);
            desligados++;
            return;
          }
          if (!o.whatsapp_rastreio) return;
          if (key === (o.whatsapp_rastreio_ultimo ?? "")) return;
          const code = `AV${String(o.id).slice(0, 6).toUpperCase()}`;
          const local = e.city ? `\n📍 ${e.city}` : "";
          const msg = tpl
            .split("{codigo}").join(code)
            .split("{novidade}").join(e.description)
            .split("{local}").join(local)
            .split("{cidade}").join(e.city ?? "")
            .split("{link_rastreio}").join(`auravit.site/r/${code}`);
          const { avisoExtensao } = await import("@/lib/whatsapp-message");
          const marca = avisoExtensao({
            t: "rastreio",
            p: String(o.id),
            novidade: e.description,
            cidade: e.city,
            link: `auravit.site/r/${code}`,
          });
          const r = await sendViaExtension(null, String(o.client_phone ?? ""), marca + msg, "pedido");
          if (!r.ok) {
            console.error("wa rastreio envio", r.error);
            return;
          }
          enviados++;
          await admin
            .from("orders")
            .update({ whatsapp_rastreio_ultimo: key })
            .eq("id", o.id);
        } catch (err) {
          console.error("wa rastreio", o.id, (err as Error).message);
        }
      }),
    );
  }
  return { vistos: rows.length, enviados, desligados };
}
