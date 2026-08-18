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
  paymentMethod2?: PaymentMethod | null;
  amount2?: number | null;
  installments2?: number | null;
  position: number;
  done: boolean;
  notes?: string;
  installments?: number | null;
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
    paymentMethod2: (r.payment_method_2 ?? null) as PaymentMethod | null,
    amount2: r.amount_2 != null ? Number(r.amount_2) : null,
    installments2: r.installments_2 != null ? Number(r.installments_2) : null,
    position: Number(r.position ?? 0),
    done: !!r.done,
    notes: r.notes ?? "",
    installments: r.installments != null ? Number(r.installments) : null,
  };
}

function mapRoute(r: any): DeliveryRoute {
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
    createdAt: new Date(r.created_at).getTime(),
    stops: (r.delivery_route_stops ?? []).map(mapStop).sort((a: RouteStop, b: RouteStop) => a.position - b.position),
  };
}

const SELECT = "*, deliverers(name), delivery_route_stops(*)";

/** Admin: todas as rotas. Entregador: apenas as próprias já liberadas (RLS). */
export async function listRoutes(id?: string, token?: string): Promise<DeliveryRoute[]> {
  let query = (supabase as any)
    .from("delivery_routes")
    .select(SELECT);

  if (id && token) {
    query = query.eq("id", id).eq("secure_token", token);
  }

  const { data, error } = await query
    .order("route_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapRoute);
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
  paymentMethod2?: PaymentMethod | null;
  amount2?: number | null;
  installments2?: number | null;
};

export async function saveRoute(input: RouteInput, stops: StopInput[]): Promise<DeliveryRoute> {
  const row = {
    deliverer_id: input.delivererId,
    name: input.name?.trim() || "Rota",
    route_date: input.routeDate,
    released: input.released ?? false,
    status: input.status ?? "pending",
    notes: input.notes ?? "",
  };

  let routeId = input.id;
  if (routeId) {
    const { error } = await (supabase as any).from("delivery_routes").update(row).eq("id", routeId);
    if (error) throw error;
    const { error: delErr } = await (supabase as any)
      .from("delivery_route_stops").delete().eq("route_id", routeId);
    if (delErr) {
      console.error("Error deleting stops:", delErr);
      throw delErr;
    }
  } else {
    const { data, error } = await (supabase as any)
      .from("delivery_routes").insert(row).select("id").single();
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
      payment_method_2: s.paymentMethod2 ?? null,
      amount_2: s.amount2 ?? null,
      installments_2: s.installments2 ?? null,
      position: i,
      done: s.done ?? false,
      notes: s.notes ?? "",
      installments: s.installments ?? null,
    }));
    const { error } = await (supabase as any).from("delivery_route_stops").insert(payload);
    if (error) {
      console.error("Error inserting stops:", error);
      throw error;
    }
  }

  const { data, error } = await (supabase as any)
    .from("delivery_routes").select(SELECT).eq("id", routeId).single();
  if (error) throw error;
  return mapRoute(data);
}

export async function setRouteReleased(id: string, released: boolean) {
  // Use explicit table name and cast to avoid any potential auto-gen type issues in this turn
  const { error } = await (supabase as any)
    .from("delivery_routes")
    .update({ released })
    .eq("id", id);
    
  if (error) {
    console.error("Supabase error updating route:", error);
    throw error;
  }
}

export async function updateRouteSecurity(id: string, secureToken: string | null, expiresAt: string | null) {
  const { error } = await (supabase as any)
    .from("delivery_routes")
    .update({ 
      secure_token: secureToken,
      expires_at: expiresAt
    })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteRoute(id: string) {
  const { error } = await (supabase as any).from("delivery_routes").delete().eq("id", id);
  if (error) throw error;
}

export async function setStopDone(id: string, done: boolean) {
  const { error } = await (supabase as any)
    .from("delivery_route_stops").update({ done }).eq("id", id);
  if (error) throw error;
}

export async function updateStopPayment(
  id: string, 
  paymentMethod: PaymentMethod, 
  installments?: number | null,
  paymentMethod2?: PaymentMethod | null,
  amount2?: number | null,
  installments2?: number | null
) {
  const { error } = await (supabase as any)
    .from("delivery_route_stops")
    .update({ 
      payment_method: paymentMethod,
      installments: installments ?? null,
      payment_method_2: paymentMethod2 ?? null,
      amount_2: amount2 ?? null,
      installments_2: installments2 ?? null
    })
    .eq("id", id);
  if (error) throw error;
}

/** Ficha de entregador vinculada ao usuário logado (ou null). */
export async function getMyDeliverer(): Promise<{ id: string; name: string } | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await (supabase as any)
    .from("deliverers").select("id, name").eq("user_id", user.id).maybeSingle();
  if (error) return null;
  return data ?? null;
}

/** Contas cadastradas (admin) — usado para vincular um entregador a um login. */
export async function listProfiles(): Promise<{ id: string; name: string; email: string }[]> {
  const { data, error } = await (supabase as any)
    .from("profiles").select("id, name, email").order("email", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({ id: r.id, name: r.name ?? "", email: r.email ?? "" }));
}
