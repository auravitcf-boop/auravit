export type PaymentMode = "online" | "on_delivery";

/** Transportadora exige pagamento online; motoboy aceita online ou na entrega. */
export function allowedPaymentModes(deliveryType: string | null | undefined): PaymentMode[] {
  return deliveryType === "motoboy" ? ["online", "on_delivery"] : ["online"];
}

export function resolvePaymentMode(deliveryType: string | null | undefined, wanted: PaymentMode): PaymentMode {
  const allowed = allowedPaymentModes(deliveryType);
  return allowed.includes(wanted) ? wanted : allowed[0];
}
