import { isValidCPF } from "./format";

export interface OrderLinkData {
  name: string; whatsapp: string; cpf: string; cep: string; street: string; number: string;
  neighborhood: string; city: string; state: string;
}

/** Retorna os rótulos dos campos obrigatórios que faltam no link do pedido. */
export function missingOrderLinkFields(d: OrderLinkData): string[] {
  const missing: string[] = [];
  if (d.name.trim().length < 2) missing.push("Nome completo");
  if (d.whatsapp.replace(/\D/g, "").length < 10) missing.push("WhatsApp com DDD");
  if (!d.cpf.replace(/\D/g, "")) missing.push("CPF");
  else if (!isValidCPF(d.cpf)) missing.push("CPF inválido");
  if (d.cep.replace(/\D/g, "").length !== 8) missing.push("CEP");
  if (!d.street.trim()) missing.push("Rua");
  if (!d.number.trim()) missing.push("Número");
  if (!d.neighborhood.trim()) missing.push("Bairro");
  if (!d.city.trim()) missing.push("Cidade");
  if (!d.state.trim()) missing.push("Estado");
  return missing;
}
