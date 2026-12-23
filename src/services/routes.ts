import { announceStatusChange } from "@/services/notice-hold";
import { supabase } from "@/integrations/supabase/client";
import type { PaymentMethod } from "@/types";

export type RouteStop = {
  id: string;
  routeId: string;
  orderId?: string | null;
  clientName: string;
  whatsapp: string;
  address: string;
  amount: number;
  paymentMethod?: PaymentMethod | null;
  position: number;
  done: boolean;
  notes?: string;
  installments?: number | null;
  /** Pedido já pago no admin: entregador não cobra. */
  prepaid?: boolean;
};

export type DeliveryRoute = {
  id: string;
  delivererId: string;
  delivererName?: string | null;
  name: string;
  routeDate: string; // YYYY-MM-DD
  released: boolean;
  status: string;
  notes?: string;
  secureToken?: string | null;
  expiresAt?: string | null;
  startedAt?: string | null;
  /** Código do link curto auravit.site/e/<código> (null até o SQL rota_curta ser instalado). */
  shortCode?: string | null;
  createdAt: number;
  stops: RouteStop[];
};

function mapStop(r: any): RouteStop {
  return {
    id: r.id,
    routeId: r.route_id,
    orderId: r.order_id ?? null,
    clientName: r.client_name ?? "",
    whatsapp: r.whatsapp ?? "",
    address: r.address ?? "",
    amount: Number(r.amount ?? 0),
    paymentMethod: (r.payment_method ?? null) as PaymentMethod | null,
    position: Number(r.position ?? 0),
    done: !!r.done,
    notes: r.notes ?? "",
    installments: r.installments != null ? Number(r.installments) : null,
    prepaid: !!r.prepaid,
  };
}

export function mapRoute(r: any): DeliveryRoute {
  return {
    id: r.id,
    delivererId: r.deliverer_id,
    delivererName: r.deliverers?.name ?? null,
    name: r.name ?? "Rota",
    routeDate: r.route_date,
    released: !!r.released,
    status: r.status ?? "pending",
    notes: r.notes ?? "",
    secureToken: r.secure_token ?? null,
    expiresAt: r.expires_at ?? null,
    startedAt: r.started_at ?? null,
    shortCode: r.short_code ?? null,
    createdAt: new Date(r.created_at).getTime(),
    stops: (r.delivery_route_stops ?? []).map(mapStop).sort((a: RouteStop, b: RouteStop) => a.position - b.position),
  };
}

const SELECT = "*, deliverers(name), delivery_route_stops(*)";

/** Admin: todas as rotas. Entregador: apenas as próprias já liberadas (RLS). */
export async function listRoutes(id?: string, token?: string): Promise<DeliveryRoute[]> {
  // Acesso por link exclusivo (entregador sem login): valida o token no servidor.
  if (id && token) {
    const { data, error } = await (supabase as any).rpc("get_route_by_token", {
      _route_id: id,
      _token: token,
    });
    if (error) throw error;
    return data ? [mapRoute(data)] : [];
  }

  const { data, error } = await (supabase as any)
    .from("delivery_routes")
    .select(SELECT)
    .order("route_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapRoute);
}

/** Link curto da rota: troca o código (/e/K7m2Qx9a) pelo número e senha da rota. null = código não existe. */
export async function getRouteLinkByCode(
  code: string,
  signal?: AbortSignal,
): Promise<{ id: string; token: string | null } | null> {
  const c = code.trim();
  if (c.length !== 8) return null;
  const request = (supabase as any).rpc("route_link_by_code", { _code: c });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw error;
  return data && data.id ? { id: String(data.id), token: data.token ? String(data.token) : null } : null;
}

export type RouteInput = {
  id?: string;
  delivererId: string;
  name: string;
  routeDate: string;
  released?: boolean;
  status?: string;
  notes?: string;
};

export type StopInput = Omit<RouteStop, "id" | "routeId" | "done"> & {
  id?: string;
  done?: boolean;
  installments?: number | null;
};

export async function saveRoute(input: RouteInput, stops: StopInput[]): Promise<DeliveryRoute> {
  const row: Record<string, unknown> = {
    deliverer_id: input.delivererId,
    name: input.name?.trim() || "Rota",
    route_date: input.routeDate,
    released: input.released ?? false,
    notes: input.notes ?? "",
  };
  // Em edições o status é controlado pelo gatilho de finalização; só definimos na criação.
  if (input.status) row.status = input.status;
  else if (!input.id) row.status = "active";

  let routeId = input.id;
  if (routeId) {
    const { error } = await (supabase as any).from("delivery_routes").update(row).eq("id", routeId);
    if (error) throw error;
    const { error: delErr } = await (supabase as any).from("delivery_route_stops").delete().eq("route_id", routeId);
    if (delErr) {
      console.error("Error deleting stops:", delErr);
      throw delErr;
    }
  } else {
    const { data, error } = await (supabase as any).from("delivery_routes").insert(row).select("id").single();
    if (error) throw error;
    routeId = data.id as string;
  }

  if (stops.length > 0) {
    const payload = stops.map((s, i) => ({
      route_id: routeId,
      order_id: s.orderId ?? null,
      client_name: s.clientName ?? "",
      whatsapp: s.whatsapp ?? "",
      address: s.address ?? "",
      amount: Number(s.amount) || 0,
      payment_method: s.paymentMethod ?? null,
      position: i,
      done: s.done ?? false,
      notes: s.notes ?? "",
      installments: s.installments ?? null,
      payment_method_2: null,
      amount_2: null,
    }));
    const { error } = await (supabase as any).from("delivery_route_stops").insert(payload);
    if (error) {
      console.error("Error inserting stops:", error);
      throw error;
    }
  }

  const { data, error } = await (supabase as any).from("delivery_routes").select(SELECT).eq("id", routeId).single();
  if (error) throw error;
  return mapRoute(data);
}

export async function setRouteReleased(id: string, released: boolean) {
  // Use explicit table name and cast to avoid any potential auto-gen type issues in this turn
  const { error } = await (supabase as any).from("delivery_routes").update({ released }).eq("id", id);

  if (error) {
    console.error("Supabase error updating route:", error);
    throw error;
  }
}

/** Inicia uma rota por link seguro. A operação é idempotente no banco. */
export async function startRouteByToken(routeId: string, token: string) {
  const { data, error } = await (supabase as any).rpc("start_route_by_token", {
    _route_id: routeId,
    _token: token,
  });
  if (error) throw error;
  return data as string;
}

/** Arquiva/desarquiva uma rota finalizada. */
export async function setRouteArchived(id: string, archived: boolean) {
  const { error } = await (supabase as any)
    .from("delivery_routes")
    .update({ status: archived ? "archived" : "completed", released: false })
    .eq("id", id);
  if (error) throw error;
}

export async function updateRouteSecurity(id: string, secureToken: string | null, expiresAt: string | null) {
  const { error } = await (supabase as any)
    .from("delivery_routes")
    .update({
      secure_token: secureToken,
      expires_at: expiresAt,
    })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteRoute(id: string) {
  const { error } = await (supabase as any).from("delivery_routes").delete().eq("id", id);
  if (error) throw error;
}

export async function setStopDone(id: string, done: boolean, ctx?: { routeId?: string; token?: string }) {
  if (ctx?.routeId && ctx?.token) {
    const { error } = await (supabase as any).rpc("stop_done_by_token", {
      _stop_id: id,
      _route_id: ctx.routeId,
      _token: ctx.token,
      _done: done,
    });
    if (error) throw error;
    return;
  }
  const { data, error } = await (supabase as any)
    .from("delivery_route_stops")
    .update({ done })
    .eq("id", id)
    .select("order_id")
    .maybeSingle();
  if (error) throw error;

  const orderId = data?.order_id;
  if (orderId) {
    await (supabase as any)
      .from("orders")
      .update({ status: done ? "delivered" : "delivering" })
      .eq("id", orderId)
      .neq("status", "cancelled");
    announceStatusChange();
  }
}

export async function updateStopPayment(
  id: string,
  paymentMethod: PaymentMethod,
  installments?: number | null,
  ctx?: { routeId?: string; token?: string },
) {
  if (ctx?.routeId && ctx?.token) {
    const { error: rpcError } = await (supabase as any).rpc("stop_payment_by_token", {
      _stop_id: id,
      _route_id: ctx.routeId,
      _token: ctx.token,
      _method: paymentMethod,
      _installments: installments ?? null,
    });
    if (rpcError) throw rpcError;
    return;
  }
  const { error } = await (supabase as any)
    .from("delivery_route_stops")
    .update({
      payment_method: paymentMethod,
      installments: installments ?? null,
    })
    .eq("id", id);
  if (error) throw error;
}

/** Ficha de entregador vinculada ao usuário logado (ou null). */
export async function getMyDeliverer(): Promise<{ id: string; name: string } | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await (supabase as any)
    .from("deliverers")
    .select("id, name")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return null;
  return data ?? null;
}

/** Contas cadastradas (admin) — usado para vincular um entregador a um login. */
export async function listProfiles(): Promise<{ id: string; name: string; email: string }[]> {
  const { data, error } = await (supabase as any)
    .from("profiles")
    .select("id, name, email")
    .order("email", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({ id: r.id, name: r.name ?? "", email: r.email ?? "" }));
}
