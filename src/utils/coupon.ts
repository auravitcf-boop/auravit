export type CouponType = "free_shipping" | "amount" | "percent";
export type AppliedCoupon = { code: string; type: CouponType; value: number };

/** Aplica cupom: desconto em R$/% sobre os produtos, ou zera o frete. Nunca negativo. */
export function applyCoupon(subtotal: number, shipping: number, coupon: AppliedCoupon | null) {
  if (!coupon) return { discount: 0, shipping, total: Math.max(0, subtotal + shipping) };
  let discount = 0;
  let ship = shipping;
  if (coupon.type === "free_shipping") ship = 0;
  else if (coupon.type === "amount") discount = Math.min(subtotal, coupon.value);
  else discount = Math.min(subtotal, Math.round(subtotal * Math.min(coupon.value, 100)) / 100);
  return { discount, shipping: ship, total: Math.max(0, subtotal - discount + ship) };
}

/** Frete da transportadora: valor da cidade, senão o valor fixo da transportadora; null = a consultar. */
export function resolveCarrierFee(cityCarrierFee: number | null | undefined, carrierFee: number | null | undefined) {
  if (cityCarrierFee != null) return cityCarrierFee;
  return carrierFee ?? null;
}

export type CouponScope = "any" | "motoboy" | "carrier";
export type CouponRules = { minSubtotal?: number | null; deliveryScope?: CouponScope };

/** Confere valor mínimo (só produtos) e tipo de entrega. Retorna mensagem de erro ou null. */
export function couponEligibility(subtotal: number, deliveryType: "motoboy" | "standard", rules: CouponRules | null) {
  if (!rules) return null;
  const min = rules.minSubtotal ?? 0;
  if (min > 0 && subtotal < min) {
    return `Este cupom vale para compras a partir de ${min.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;
  }
  if (rules.deliveryScope === "motoboy" && deliveryType !== "motoboy") return "Este cupom vale só para entrega por motoboy";
  if (rules.deliveryScope === "carrier" && deliveryType === "motoboy") return "Este cupom vale só para transportadora";
  return null;
}
