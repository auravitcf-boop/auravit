import { supabase } from "@/integrations/supabase/client";
import { mapOrder, mapOrderItem } from "./db";
import type { Order } from "@/types";

export async function getOrderByToken(token: string, signal?: AbortSignal): Promise<Order | null> {
  const normalizedToken = token.trim();
  if (!normalizedToken) return null;

  const request = supabase.rpc("get_order_by_token", {
    _token: normalizedToken,
  });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);

  if (error) throw error;
  if (!data) return null;

  const row = data as unknown as Record<string, any>;

  return mapOrder(row, ((row.order_items as any[]) ?? []).map(mapOrderItem));
}

export async function confirmOrderLink(
  token: string,
  clientData: {
    name: string;
    whatsapp: string;
    email: string;
    cpf: string;
    cep: string;
    street: string;
    number: string;
    complement: string;
    reference?: string;
    neighborhood: string;
    city: string;
    state: string;
    paymentMethod: any;
    installments?: number;
  },
): Promise<void> {
  const address = [
    [clientData.street, clientData.number].filter(Boolean).join(", "),
    clientData.complement,
    clientData.neighborhood,
    [clientData.city, clientData.state].filter(Boolean).join(" - "),
    clientData.cep,
    clientData.reference ? `Ref.: ${clientData.reference}` : "",
  ]
    .filter((p) => p && String(p).trim())
    .join(" | ");

  const { error } = await supabase.rpc("confirm_order_by_token", {
    _token: token,
    _name: clientData.name,
    _phone: clientData.whatsapp,
    _payment_method: clientData.paymentMethod,
    _installments: clientData.installments ?? 1,
    _address: address,
    _email: clientData.email ?? "",
    _cpf: clientData.cpf ?? "",
    _cep: clientData.cep ?? "",
    _street: clientData.street ?? "",
    _number: clientData.number ?? "",
    _complement: clientData.complement ?? "",
    _neighborhood: clientData.neighborhood ?? "",
    _city: clientData.city ?? "",
    _state: clientData.state ?? "",
    _reference: clientData.reference ?? "",
  } as any);

  if (error) throw error;
}

/** Salva a localização do GPS (lat/lng) no pedido do link. */
export async function setOrderLocation(token: string, lat: number, lng: number): Promise<void> {
  const { error } = await (supabase as any).rpc("set_order_location_by_token", { _token: token, _lat: lat, _lng: lng });
  if (error) throw error;
}
