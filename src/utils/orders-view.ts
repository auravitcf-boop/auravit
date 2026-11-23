/** Como a lista de pedidos do admin aparece: cartões em grade (padrão) ou uma linha por pedido. */
export type OrdersView = "grid" | "list";

export const ORDERS_VIEW_KEY = "auravit:orders-view";

/** Lê a escolha salva. Sem storage (ou com valor inesperado) o padrão é a grade. */
export function readOrdersView(): OrdersView {
  try {
    return window.localStorage.getItem(ORDERS_VIEW_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

/** Guarda a escolha. Se o navegador bloquear o storage, a escolha só vale para a visita. */
export function writeOrdersView(v: OrdersView) {
  try {
    window.localStorage.setItem(ORDERS_VIEW_KEY, v);
  } catch {
    /* storage bloqueado ou cheio — segue funcionando sem persistir */
  }
}
