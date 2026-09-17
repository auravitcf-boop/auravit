import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const phoneSchema = z.string().trim().min(10).max(20);

const listSchema = z.object({ phone: phoneSchema });
const doneSchema = z.object({ phone: phoneSchema, stopId: z.string().uuid(), done: z.boolean() });
const paymentSchema = z.object({
  phone: phoneSchema,
  stopId: z.string().uuid(),
  method: z.string().min(1).max(30),
  installments: z.number().int().min(1).max(12).nullable().optional(),
});
const startSchema = z.object({ phone: phoneSchema, routeId: z.string().uuid() });

const ACCESS_ERROR = "Não foi possível validar o acesso.";

const digits = (v: string) => v.replace(/\D/g, "");

async function findActiveDeliverer(rawPhone: string) {
  const phone = digits(rawPhone);
  if (phone.length < 10 || phone.length > 15) throw new Error(ACCESS_ERROR);

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data, error } = await supabaseAdmin
    .from("deliverers")
    .select("id, name, phone, active")
    .eq("active", true);

  if (error) throw new Error(ACCESS_ERROR);

  const match = (data ?? []).find((d) => digits(d.phone ?? "") === phone);
  if (!match) throw new Error(ACCESS_ERROR);

  return { deliverer: match, supabaseAdmin };
}

/** Lista as rotas liberadas atribuídas ao entregador ativo dono do telefone. */
export const listRoutesByPhone = createServerFn({ method: "POST" })
  .inputValidator((data) => listSchema.parse(data))
  .handler(async ({ data }) => {
    const { deliverer, supabaseAdmin } = await findActiveDeliverer(data.phone);

    const { data: routes, error } = await supabaseAdmin
      .from("delivery_routes")
      .select("*, deliverers(name), delivery_route_stops(*)")
      .eq("deliverer_id", deliverer.id)
      .eq("released", true)
      .order("route_date", { ascending: false });

    if (error) throw new Error("Não foi possível carregar as rotas.");

    const protectedRoutes = (routes ?? []).map((route) => ({
      ...route,
      delivery_route_stops: route.started_at ? route.delivery_route_stops : [],
    }));

    return { delivererName: deliverer.name as string, routes: protectedRoutes };
  });

/** Inicia uma rota liberada do entregador e coloca seus pedidos em entrega. */
export const startRouteByPhone = createServerFn({ method: "POST" })
  .inputValidator((data) => startSchema.parse(data))
  .handler(async ({ data }) => {
    const { deliverer, supabaseAdmin } = await findActiveDeliverer(data.phone);

    const { data: route, error: routeError } = await supabaseAdmin
      .from("delivery_routes")
      .select("id, deliverer_id, released, status")
      .eq("id", data.routeId)
      .maybeSingle();

    if (
      routeError ||
      !route ||
      route.deliverer_id !== deliverer.id ||
      !route.released ||
      route.status === "archived"
    ) {
      throw new Error(ACCESS_ERROR);
    }

    const { data: startedAt, error } = await supabaseAdmin.rpc("start_route_by_phone", {
      _route_id: data.routeId,
      _phone: data.phone,
    });
    if (error) throw new Error("Não foi possível iniciar a rota.");
    return { ok: true, startedAt: startedAt as string };
  });

/** Marca/desmarca uma parada como entregue, apenas em rotas do próprio entregador. */
export const setStopDoneByPhone = createServerFn({ method: "POST" })
  .inputValidator((data) => doneSchema.parse(data))
  .handler(async ({ data }) => {
    const { deliverer, supabaseAdmin } = await findActiveDeliverer(data.phone);

    const { data: stop, error } = await supabaseAdmin
      .from("delivery_route_stops")
      .select("id, route_id, order_id, delivery_routes!inner(deliverer_id, started_at)")
      .eq("id", data.stopId)
      .maybeSingle();

    if (
      error ||
      !stop ||
      (stop as any).delivery_routes?.deliverer_id !== deliverer.id ||
      !(stop as any).delivery_routes?.started_at
    ) {
      throw new Error(ACCESS_ERROR);
    }

    const { error: upErr } = await supabaseAdmin
      .from("delivery_route_stops")
      .update({ done: data.done })
      .eq("id", data.stopId);

    if (upErr) throw new Error("Não foi possível atualizar a entrega.");

    const orderId = (stop as any).order_id as string | null;
    if (orderId) {
      await supabaseAdmin
        .from("orders")
        .update({
          status: data.done ? "delivered" : "delivering",
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .neq("status", "cancelled");
    }

    return { ok: true };
  });


/** Atualiza forma de pagamento/parcelas de uma parada do próprio entregador. */
export const setStopPaymentByPhone = createServerFn({ method: "POST" })
  .inputValidator((data) => paymentSchema.parse(data))
  .handler(async ({ data }) => {
    const { deliverer, supabaseAdmin } = await findActiveDeliverer(data.phone);

    const { data: stop, error } = await supabaseAdmin
      .from("delivery_route_stops")
      .select("id, route_id, delivery_routes!inner(deliverer_id, started_at)")
      .eq("id", data.stopId)
      .maybeSingle();

    if (
      error ||
      !stop ||
      (stop as any).delivery_routes?.deliverer_id !== deliverer.id ||
      !(stop as any).delivery_routes?.started_at
    ) {
      throw new Error(ACCESS_ERROR);
    }

    const { error: upErr } = await supabaseAdmin
      .from("delivery_route_stops")
      .update({ payment_method: data.method, installments: data.installments ?? null })
      .eq("id", data.stopId);

    if (upErr) throw new Error("Não foi possível atualizar o pagamento.");
    return { ok: true };
  });
