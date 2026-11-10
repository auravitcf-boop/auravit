import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizePhone } from "./whatsapp-message";

async function assertAdmin(ctx: any) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Sem permissão");
}

export const getWhatsappKeyStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    return { hasKey: !!process.env["WHATSAPP_EXT_API_KEY"] };
  });

/** Saves the public URL the database calls, derived from where the admin is using the app. */
export const registerWhatsappHook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const origin = new URL(getRequest().url).origin;
    const hook_url = `${origin}/api/public/whatsapp-notify`;
    await context.supabase.from("whatsapp_settings").update({ hook_url }).eq("id", 1);
    return { hook_url };
  });

export const sendTestWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ phone: z.string().min(8).max(20), message: z.string().min(1).max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: s } = await context.supabase.from("whatsapp_settings").select("*").eq("id", 1).single();
    if (!s?.endpoint) return { ok: false, error: "Informe o endereço da API" };
    const { sendViaExtension } = await import("./whatsapp.server");
    return sendViaExtension(s, normalizePhone(data.phone), data.message);
  });

/** Sends one message to a customer through the configured WhatsApp API; never throws on provider failure. */
export const sendWhatsappMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      phone: z.string().min(8).max(20),
      message: z.string().min(1).max(4000),
      kind: z.enum(["followup", "order_link", "order_template"]),
      refId: z.string().max(80).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: s } = await context.supabase.from("whatsapp_settings").select("*").eq("id", 1).single();
    if (!s?.enabled || !s.endpoint) return { ok: false, error: "WhatsApp automático desligado" };
    const phone = normalizePhone(data.phone);
    const { sendViaExtension } = await import("./whatsapp.server");
    const r = await sendViaExtension(s, phone, data.message);
    await context.supabase.from("whatsapp_messages_log").insert({
      kind: data.kind, ref_id: data.refId ?? null, phone, ok: r.ok, error: r.error ?? null,
    });
    return r;
  });

/** Runs today's automatic follow-ups once (after 10h São Paulo) when an admin uses the panel. */
export const runDailyFollowups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { runFollowupsOncePerDay } = await import("./whatsapp-followups.server");
    return (await runFollowupsOncePerDay(supabaseAdmin)) ?? null;
  });
