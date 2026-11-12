/** Puts a WhatsApp message in the Auravit queue (whatsapp.fila); the Chrome extension sends it.
 *  Server-only: calls wa_enviar_servidor with the service role, so no endpoint or API key is needed.
 *  ok = queued (sending happens when WhatsApp Web is open in Chrome). */
export async function sendViaExtension(
  _settings: unknown,
  phone: string,
  message: string,
  origem = "site",
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).rpc("wa_enviar_servidor", {
      p_telefone: phone,
      p_mensagem: message,
      p_origem: origem,
    });
    if (error) return { ok: false, error: String(error.message ?? error).slice(0, 300) };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 300) };
  }
}
