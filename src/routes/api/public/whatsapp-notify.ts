import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  avisoExtensao,
  fillTemplate,
  normalizePhone,
  orderTrackingLink,
  pickupPointText,
  renderOrderTemplate,
} from "@/lib/whatsapp-message";

const Body = z.object({
  orderId: z.string().uuid(),
  historyId: z.string().uuid().nullable().optional(),
  status: z.enum(["confirmed", "delivering", "delivered", "dispatched"]),
});

export const Route = createFileRoute("/api/public/whatsapp-notify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response(null, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: s } = await supabaseAdmin.from("whatsapp_settings").select("*").eq("id", 1).single();
        const token = request.headers.get("x-hook-token");
        if (!s || !token || token !== s.hook_token) return new Response(null, { status: 401 });
        if (!s.enabled) return new Response(null, { status: 204 });

        const { orderId, status } = parsed.data;
        const { data: history } = parsed.data.historyId ? await supabaseAdmin
          .from("order_status_history").select("id").eq("id", parsed.data.historyId).eq("order_id", orderId).eq("status", status).maybeSingle() : { data: null };
        // Reserve (order,status) once — duplicates are skipped.
        const { error: resErr } = await supabaseAdmin
          .from("whatsapp_notifications")
          .insert({ order_id: orderId, status, history_id: history?.id ?? null });
        if (resErr) return new Response(null, { status: 204 });

        const { data: orderRow } = await supabaseAdmin
          .from("orders")
          .select("id, client_name, client_phone, total, subtotal, discount_amount, delivery_fee, notes, pickup_point, delivery_type, tracking_code")
          .eq("id", orderId)
          .single();
        // pickup_point ainda não está nos tipos gerados do Supabase.
        const o = orderRow as unknown as {
          id: string;
          client_name: string | null;
          client_phone: string | null;
          total: number;
          subtotal: number;
          discount_amount: number | null;
          delivery_fee: number;
          notes: string | null;
          pickup_point: Parameters<typeof pickupPointText>[0];
          delivery_type: string | null;
          tracking_code: string | null;
        } | null;
        const phone = normalizePhone(o?.client_phone ?? "");
        let result: { ok: boolean; error?: string; queueId?: number } = { ok: false, error: "Pedido sem telefone" };
        if (o && phone) {
          const { data: custom } = await supabaseAdmin
            .from("order_message_templates")
            .select("content")
            .eq("auto_status", status)
            .maybeSingle();
          let msg: string;
          if (custom?.content) {
            const { data: items } = await supabaseAdmin
              .from("order_items")
              .select("name, quantity, price, variant")
              .eq("order_id", orderId);
            msg = renderOrderTemplate(custom.content, o, items ?? []);
          } else {
            const tpl =
              status === "confirmed"
                ? s.msg_confirmed
                : status === "delivering"
                  ? s.msg_delivering
                  : status === "dispatched"
                    ? s.msg_dispatched
                    : s.msg_delivered;
            msg = fillTemplate(tpl, {
              nome: (o.client_name || "").split(" ")[0] || "",
              codigo: `#AV${o.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`,
              total: Number(o.total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
              link_rastreio: orderTrackingLink(o.id),
              ponto_retirada: pickupPointText(o.pickup_point),
            });
          }
          // O texto que vale é o modelo da extensão: a marca diz o que aconteceu e leva os dados do pedido.
          const marca = avisoExtensao({
            t: { confirmed: "confirmado", delivering: "saiu", delivered: "entregue", dispatched: "despachado" }[status],
            p: o.id,
            nome: o.client_name,
            total: Number(o.total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
            link: orderTrackingLink(o.id),
            entrega: o.delivery_type === "standard" ? "transp" : "moto",
            codigo: o.tracking_code,
          });
          const { sendViaExtension } = await import("@/lib/whatsapp.server");
          result = await sendViaExtension(s, phone, marca + msg, "pedido", 12);
        }
        await supabaseAdmin
          .from("whatsapp_notifications")
          .update({ ok: result.ok, error: result.error ?? null, queue_id: result.queueId ?? null, sent_at: new Date().toISOString() })
          .eq("order_id", orderId)
          .eq("status", status);
        if (!result.ok) console.error("[whatsapp-notify]", orderId, status, result.error);
        return Response.json({ ok: result.ok });
      },
    },
  },
});
