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
