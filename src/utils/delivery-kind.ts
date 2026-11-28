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
