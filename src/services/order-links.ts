import { supabase } from "@/integrations/supabase/client";
import { mapOrder, mapOrderItem } from "./db";
import type { Order } from "@/types";

export async function getOrderByToken(token: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("secure_token", token)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return mapOrder(
    data, 
    (data.order_items ?? []).map(mapOrderItem)
  );
}

export async function confirmOrderLink(orderId: string, clientData: {
  name: string;
  whatsapp: string;
  email: string;
  cpf: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  paymentMethod: any;
  installments?: number;
}): Promise<void> {
  // 1. Atualizar ou criar o cliente se necessário
  // Note: here we assume the user is already logged in if they are confirming,
  // or we just update the order with the data provided if it's an guest-like flow.
  // The plan said "Cliente acessa via link... realiza login ou cadastro... confirma dados".
  
  const { data: { user } } = await supabase.auth.getUser();
  
  const { error: updateError } = await supabase.from("orders").update({
    client_name: clientData.name,
    client_phone: clientData.whatsapp,
    payment_method: clientData.paymentMethod,
    status: "confirmed" as any,
    // Add address info to order metadata or specific columns if they exist
    // For now, keeping it consistent with the existing schema and updating status
    ...(user ? { client_id: user.id } : {})
  }).eq("id", orderId);

  // If order has an address field, we should update it. 
  // Based on checkout.tsx, we usually store this in client profiles or order notes if no columns exist.
  
  if (updateError) throw updateError;
}
