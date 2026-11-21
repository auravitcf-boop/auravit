import { supabase } from "@/integrations/supabase/client";
import { mapOrder, mapOrderItem } from "./db";
import type { Order, PickupChoice } from "@/types";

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

/** Link curto: troca o código (/p/K7m2Qx9a) pelo token do pedido. null = código não existe. */
export async function getOrderTokenByCode(code: string, signal?: AbortSignal): Promise<string | null> {
  const c = code.trim();
  if (c.length !== 8) return null;
  const request = supabase.rpc("order_token_by_code" as any, { _code: c } as any);
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw error;
  return (data as unknown as string | null) || null;
}

/**
 * Carrega o pedido já no servidor (loader da rota), para a página chegar pronta no celular.
 * Se demorar mais de 4 s ou falhar, devolve `undefined` e a página busca sozinha no navegador.
 */
export type PreloadedOrder = { token: string | null; order: Order | null | undefined };

async function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, ms = 4000): Promise<T | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fn(controller.signal);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

export async function preloadOrderByToken(token: string): Promise<PreloadedOrder> {
  return { token, order: await withTimeout((s) => getOrderByToken(token, s)) };
}

export async function preloadOrderByCode(code: string): Promise<PreloadedOrder | undefined> {
  return withTimeout(async (s) => {
    const token = await getOrderTokenByCode(code, s);
    return { token, order: token ? await getOrderByToken(token, s) : null };
  });
}

/** Ponto de retirada escolhido no link (null = Receber em casa). Função da SQL 16. */
export async function setOrderPickupByToken(token: string, point: PickupChoice | null): Promise<void> {
  const { error } = await supabase.rpc("set_order_pickup_by_token" as any, { _token: token, _point: point } as any);
  if (error) throw error;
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
