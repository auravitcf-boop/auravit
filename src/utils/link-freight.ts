export type FreightQuote = { type: "motoboy" | "standard"; fee: number } | null;

/**
 * Frete mostrado no link do pedido. Sem taxa definida pelo admin, usa a cotação
 * pela cidade/bairro; sem cotação (ou de outro tipo que o já escolhido), fica "a combinar".
 */
export function resolveLinkFreight(
  order: { deliveryFee: number; deliveryType?: string | null; total: number },
  quote: FreightQuote,
) {
  const fee = Number(order.deliveryFee) || 0;
  const type = order.deliveryType || null;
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
