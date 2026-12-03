import { digitsOnly, fullDeliveryAddress, maskCEP, maskCPF, maskPhone } from "./format";

export type DeliveryFilter = "all" | "motoboy" | "standard";
type WithDelivery = { deliveryType?: string | null; status: string };

/** Filtro de tipo de entrega da tela de Pedidos. */
export function matchesDelivery(o: WithDelivery, f: DeliveryFilter): boolean {
  return f === "all" || o.deliveryType === f;
}

/** Pedidos que podem entrar numa rota de motoboy: nunca os de transportadora. */
export function isRouteCandidate(o: WithDelivery): boolean {
  return (o.status === "confirmed" || o.status === "delivering") && o.deliveryType !== "standard";
}

/* ---------- Expedição ---------- */

type PickItem = {
  id?: string;
  productId?: string;
  name: string;
  quantity: number;
  variant?: "unit" | "box";
  productImage?: string;
};

type Address = Parameters<typeof fullDeliveryAddress>[0];

type ClientAddress = {
  name?: string;
  whatsapp?: string;
  cpf?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  cep?: string;
  reference?: string;
};

export const pickItemName = (i: { name: string }) => i.name.replace(/\s*·\s*(Caixa|Ampola)\s*$/i, "").trim();
export const pickItemKind = (i: { variant?: string }) => (i.variant === "box" ? "Caixa" : "Ampola");

/** Retrato dos produtos do pedido. Gravado ao separar: se os itens mudarem depois, ele deixa de bater. */
export function pickSignature(items: PickItem[]): string {
  const sum = new Map<string, number>();
  for (const i of items) {
    const key = `${i.productId ?? pickItemName(i)}|${i.variant ?? "unit"}`;
    sum.set(key, (sum.get(key) ?? 0) + Number(i.quantity || 0));
  }
  return [...sum]
    .map(([k, q]) => `${k}|${q}`)
    .sort()
    .join(";");
}

export type ExpeditionStage = "pick" | "carrier" | "motoboy" | "route";

/** Em que etapa da Expedição o pedido está. null = fora da Expedição. */
export function expeditionStage(
  o: { status: string; deliveryType?: string | null; items: PickItem[]; pickedItems?: string | null },
  inRoute: boolean,
): ExpeditionStage | null {
  if (o.status !== "confirmed" || o.items.length === 0) return null;
  if (!o.pickedItems || o.pickedItems !== pickSignature(o.items)) return "pick";
  if (o.deliveryType === "standard") return "carrier";
  return inRoute ? "route" : "motoboy";
}

/** Lista de separação: soma por produto e formato. */
export function pickList(orders: { items: PickItem[] }[]) {
  const sum = new Map<string, { key: string; name: string; kind: string; image?: string; quantity: number }>();
  for (const o of orders)
    for (const i of o.items) {
      const key = `${i.productId ?? pickItemName(i)}|${i.variant ?? "unit"}`;
      const cur = sum.get(key) ?? {
        key,
        name: pickItemName(i),
        kind: pickItemKind(i),
        image: i.productImage,
        quantity: 0,
      };
      cur.quantity += Number(i.quantity || 0);
      sum.set(key, cur);
    }
  return [...sum.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.kind.localeCompare(b.kind));
}

/** Códigos de rastreio usados em mais de um pedido. */
export function repeatedCodes(codes: string[]): Set<string> {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const c of codes.map((x) => x.trim().toUpperCase()).filter(Boolean)) (seen.has(c) ? dup : seen).add(c);
  return dup;
}

const clientAsAddress = (c?: ClientAddress | null): Address => ({
  deliveryStreet: c?.street,
  deliveryNumber: c?.number,
  deliveryComplement: c?.complement,
  deliveryNeighborhood: c?.neighborhood,
  deliveryCity: c?.city,
  deliveryState: c?.state,
  deliveryCep: c?.cep,
  deliveryReference: c?.reference,
});

/** Endereço da entrega: o do pedido vem primeiro; a ficha do cliente só entra se o pedido não tiver rua. */
export function orderAddress(o: Address & { notes?: string | null }, c?: ClientAddress | null): string {
  if (o.deliveryStreet?.trim()) return fullDeliveryAddress(o) ?? "";
  const note = (o.notes ?? "").split("\n").find((l) => l.toLowerCase().replace(/ç/g, "c").startsWith("endereco:"));
  if (note) return note.slice(note.indexOf(":") + 1).trim();
  return fullDeliveryAddress(clientAsAddress(c)) ?? fullDeliveryAddress(o) ?? "";
}

/** Dados da etiqueta, uma informação por linha. Com ponto de retirada, o destino é o ponto. */
export function labelText(
  o: Address & {
    clientName: string;
    clientPhone: string;
    clientCpf?: string;
    pickupPoint?: { nome: string; endereco: string; cep?: string } | null;
  },
  c?: ClientAddress | null,
): string {
  const cpf = digitsOnly(o.clientCpf || c?.cpf || "");
  const phone = o.clientPhone || c?.whatsapp || "";
  const p = o.pickupPoint;
  const a = o.deliveryStreet?.trim() ? o : c?.street?.trim() ? clientAsAddress(c) : o;
  const t = (v?: string) => (v ?? "").trim();
  const place = p
    ? [p.nome, p.endereco, p.cep ? `CEP ${maskCEP(p.cep)}` : ""]
    : [
        [t(a.deliveryStreet), t(a.deliveryNumber)].filter(Boolean).join(", "),
        t(a.deliveryComplement),
        t(a.deliveryNeighborhood),
        [t(a.deliveryCity), t(a.deliveryState)].filter(Boolean).join(" - "),
        t(a.deliveryCep) ? `CEP ${maskCEP(t(a.deliveryCep))}` : "",
        t(a.deliveryReference) ? `Ref.: ${t(a.deliveryReference)}` : "",
      ];
  return [o.clientName || c?.name || "", cpf ? `CPF ${maskCPF(cpf)}` : "", phone ? maskPhone(phone) : "", ...place]
    .filter(Boolean)
    .join("\n");
}
