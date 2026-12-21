export type WaStatus = "confirmed" | "delivering" | "delivered" | "dispatched";

/** Marca na 1ª linha das mensagens automáticas: a extensão Auravit lê, troca o texto pelo modelo dela
 *  (Mensagens › Saem sozinhas) e tira a marca antes de enviar. O texto do site que vem depois não é usado.
 *  t: confirmado | saiu | entregue | despachado | rastreio | followup */
export function avisoExtensao(dados: Record<string, string | null | undefined>) {
  const limpo = Object.fromEntries(Object.entries(dados).filter(([, v]) => v != null && v !== ""));
  return `[[av:${JSON.stringify(limpo)}]]\n`;
}

export function fillTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

/** JSON-escapes values so a message with quotes/newlines can't break the request body. */
export function buildBody(bodyTpl: string, phone: string, message: string) {
  const esc = (v: string) => JSON.stringify(v).slice(1, -1);
  return fillTemplate(bodyTpl, { phone: esc(phone), message: esc(message) });
}

export function normalizePhone(raw: string) {
  const d = (raw || "").replace(/\D/g, "");
  if (!d) return "";
  return d.startsWith("55") && d.length >= 12 ? d : `55${d}`;
}

/** Link curto do rastreio do pedido: auravit.site/r/AV876C6B (variável {link_rastreio}). */
export function orderTrackingLink(orderId: string) {
  return `auravit.site/r/AV${orderId.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

/** Ponto de retirada escolhido no checkout ({ponto_retirada}); vazio quando é entrega em casa. */
export function pickupPointText(p: { nome?: string; endereco?: string; cep?: string } | null | undefined) {
  if (!p?.nome || !p.endereco) return "";
  return `${p.nome} - ${p.endereco}${p.cep ? `, CEP ${p.cep}` : ""}`;
}

const brl = (n: number) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Server-side mirror of the order menu template variables ({cliente}, {itens}, {total}...). */
export function renderOrderTemplate(
  tpl: string,
  o: {
    id: string;
    client_name: string | null;
    subtotal: number;
    discount_amount?: number | null;
    delivery_fee: number;
    total: number;
    notes?: string | null;
    pickup_point?: { nome?: string; endereco?: string; cep?: string } | null;
  },
  items: { name: string; quantity: number; price: number; variant: string }[],
) {
  const itens = items
    .map((it) => {
      const base = (it.name || "").replace(/\s*·\s*(Caixa|Ampola)\s*$/i, "").trim();
      const suf = it.variant === "box" ? " · Caixa" : it.variant === "unit" ? " · Ampola" : "";
      return `* ${it.quantity}x ${base}${suf} — ${brl(it.price * it.quantity)}`;
    })
    .join("\n");
  const map: Record<string, string> = {
    "{cliente}": (o.client_name || "").split(" ")[0] || "",
    "{cliente_completo}": o.client_name || "",
    "{itens}": itens,
    "{subtotal}": brl(o.subtotal),
    "{desconto}": brl(o.discount_amount ?? 0),
    "{frete}": o.delivery_fee > 0 ? brl(o.delivery_fee) : "grátis",
    "{total}": brl(o.total),
    "{observacoes}": o.notes?.trim() || "—",
    "{link_rastreio}": orderTrackingLink(o.id),
    "{ponto_retirada}": pickupPointText(o.pickup_point),
  };
  return tpl.replace(/\{[a-z_]+\}/gi, (m) => map[m.toLowerCase()] ?? m);
}
