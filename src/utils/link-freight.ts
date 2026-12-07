export type FreightQuote = { type: "motoboy" | "standard"; fee: number } | null;

/**
 * Frete mostrado no link do pedido. Sem taxa definida pelo admin, usa a cotação
 * pela cidade/bairro; sem cotação (ou de outro tipo que o já escolhido), fica "a combinar".
 */
export function resolveLinkFreight(
  order: { deliveryFee: number; deliveryType?: string | null; total: number },
  quote: FreightQuote,
  /** Pedido com cupom de frete grátis: o único caso de frete zero. */
  freeShipping = false,
) {
  const fee = Number(order.deliveryFee) || 0;
  const type = order.deliveryType || null;
  if (freeShipping) return { fee: 0, type: type ?? quote?.type ?? null, pending: false, total: order.total - fee };
  if (fee > 0 && type) return { fee, type, pending: false, total: order.total };
  if (quote && quote.fee > 0 && (!type || type === quote.type)) {
    return { fee: quote.fee, type: quote.type, pending: false, total: order.total - fee + quote.fee };
  }
  return { fee: 0, type, pending: true, total: order.total - fee };
}

/** Cidade/bairro sem acentos, maiúsculas nem pontuação. Mesma regra de private.norm_lugar no banco. */
export function normalizePlace(v: string | null | undefined): string {
  return (v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Taxa do motoboy: a do bairro ou, se ele não estiver cadastrado, a da cidade. Sem taxa, sem motoboy.
 * "Unamar" também acha "Unamar (Tamoios)"; o nome idêntico vem sempre primeiro.
 */
export function findMotoboyRule<T extends { city: string; region?: string | null; fee: number; isActive: boolean }>(
  rules: T[],
  city: string,
  district: string,
): T | null {
  const c = normalizePlace(city);
  if (!c) return null;
  const inCity = rules.filter((r) => r.isActive && r.fee > 0 && normalizePlace(r.city) === c);
  const d = normalizePlace(district);
  const byDistrict = d
    ? (inCity.find((r) => r.region && normalizePlace(r.region) === d) ??
      inCity.find((r) => r.region && normalizePlace(r.region.replace(/\([^)]*\)/g, " ")) === d))
    : null;
  return byDistrict ?? inCity.find((r) => !r.region) ?? null;
}

export type LinkState = { status: string; paid: boolean; payMode: string | null };

/**
 * Link reaberto. "aberto": a cliente ainda preenche e confirma. "pagar": confirmado e falta o Pix.
 * "fechado": só mostra a situação. Pedido confirmado pelo painel com dados faltando continua aberto.
 */
/**
 * Pedido criado pelo admin (não é pedido por link) no Pix, sem "pagar na entrega":
 * o link vai só com "Pague com Pix aqui" e abre direto na tela do Pix.
 */
export function isPixDirect(
  o: { origin?: string | null; paymentMethod?: string | null; allowPayOnDelivery?: boolean } | null | undefined,
): boolean {
  return !!o && o.origin !== "link" && o.paymentMethod === "pix" && !o.allowPayOnDelivery;
}

export function linkStage(s: LinkState, missingData: boolean, freightDefined: boolean): "aberto" | "pagar" | "fechado" {
  if (s.status === "waiting_client") return s.paid && !missingData ? "fechado" : "aberto";
  // A confirmação pelo link deixa o pedido em "pending" até o Pix cair ou o admin confirmar.
  if (s.status !== "confirmed" && s.status !== "pending") return "fechado";
  if (missingData) return "aberto";
  return !s.paid && s.payMode !== "entrega" && freightDefined ? "pagar" : "fechado";
}

/**
 * Andamento na tela do pedido. "Pago" só fica marcado com o pagamento registrado: no "Pagar na entrega"
 * vai para o fim, e some quando o pedido já saiu sem pagamento registrado.
 */
export function orderSteps(s: LinkState): { label: string; done: boolean }[] {
  const onTheWay = s.status === "delivering" || s.status === "dispatched" || s.status === "delivered";
  const delivered = s.status === "delivered";
  const paid = { label: "Pago", done: s.paid };
  const rest = [
    { label: "A caminho", done: onTheWay },
    { label: "Entregue", done: delivered },
  ];
  const first = { label: "Confirmado", done: true };
  if (s.paid) return [first, paid, ...rest];
  if (s.payMode === "entrega") return [first, ...rest, paid];
  return onTheWay ? [first, ...rest] : [first, paid, ...rest];
}
