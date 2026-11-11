export type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  subcategory: string;
  brand: string;
  /** Preço de venda da CAIXA (valor principal do produto) */
  price: number;
  listPrice?: number;
  /** Preço promocional (caixa). Quando menor que price, é o valor cobrado. */
  promoPrice?: number;
  costPrice: number;
  shippingCost: number;
  /** Variação opcional: ampola (caixa fracionada) */
  ampoulePrice?: number;
  ampouleListPrice?: number;
  ampoulePromoPrice?: number;
  ampouleCostPrice?: number;
  ampouleShippingCost?: number;
  /** Ampolas por caixa */
  unitsPerBox?: number;
  image: string;
  available: boolean;
  featured: boolean;
  publicVisible: boolean;
  dosesPerUnit: number;
  weeksPerDose: number;
  stock?: StockType;
  stockQuantity?: number | null;
  createdAt: number;
};

export type StockType = "ready" | "preorder";

export type Client = {
  id: string;
  name: string;
  whatsapp: string;
  createdAt: number;
  userId?: string | null;
  email?: string;
  cpf?: string;
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  reference?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  googleContactId?: string | null;
  googleSyncedAt?: number | null;
};

export type DiscountType = "none" | "amount" | "percent";

export type OrderItem = {
  id?: string;
  productId?: string;
  name: string;
  price: number;
  /** Preço cheio (venda sem promoção) quando maior que price; o banco preenche em order_items.list_price. */
  listPrice?: number;
  quantity: number;
  dosesPerUnit: number;
  weeksPerDose: number;
  variant?: "unit" | "box";
  itemDiscountType?: DiscountType;
  itemDiscountValue?: number;
  lineTotal?: number;
  /** Custo + frete por unidade congelados na criação do pedido. */
  unitCost?: number;
  productImage?: string;
};

export type OrderStatusHistory = {
  id: string;
  orderId: string;
  status: OrderStatus;
  changedBy?: string;
  changedByName?: string;
  createdAt: number;
};

export type OrderStatus = "pending" | "waiting_client" | "confirmed" | "delivering" | "delivered" | "dispatched" | "cancelled";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pendente",
  waiting_client: "Aguardando cliente",
  confirmed: "Confirmado",
  delivering: "Saiu para entrega",
  delivered: "Entregue",
  dispatched: "Despachado",
  cancelled: "Cancelado",
};

/** Fluxo padrão que o admin percorre em pedidos vindos do catálogo. */
/** Pedido finalizado: entregue pelo motoboy ou despachado pela transportadora. */
export const isOrderCompleted = (s: string) => s === "delivered" || s === "dispatched";

export const ORDER_STATUS_FLOW: OrderStatus[] = ["confirmed", "delivering", "delivered"];

export type Order = {
  id: string;
  clientId?: string | null;
  clientName: string;
  clientPhone: string;
  items: OrderItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  deliveryFee: number;
  total: number;
  notes?: string;
  status: OrderStatus;
  createdAt: number;
  deliveryDate?: string | null; // YYYY-MM-DD
  followUpDone?: boolean;
  delivererId?: string | null;
  delivererName?: string | null;
  paymentReceived?: boolean;
  paymentMethod?: PaymentMethod | null;
  installments?: number | null;
  /** Parte paga no Pix quando o pagamento é dividido com cartão. */
  deliveryType?: "standard" | "motoboy" | null;
  trackingCode?: string;
  clientEmail?: string;
  clientCpf?: string;
  deliveryCep?: string;
  deliveryStreet?: string;
  deliveryNumber?: string;
  deliveryComplement?: string;
  deliveryNeighborhood?: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryReference?: string;
  statusHistory?: OrderStatusHistory[];
  whatsapp_template?: string | null;
  secureToken?: string;
  origin?: "site" | "link";
};

export type Deliverer = {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  userId?: string | null;
  createdAt: number;
};

export type PaymentMethod = "pix" | "cartao" | "dinheiro";

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  pix: "Pix",
  cartao: "Crédito",
  dinheiro: "Dinheiro",
};

export type CartItem = {
  productId: string;
  quantity: number;
};

/** Lucro da CAIXA (valor principal). */
export function productProfit(p: Pick<Product, "price" | "costPrice" | "shippingCost">) {
  return (p.price ?? 0) - (p.costPrice ?? 0) - (p.shippingCost ?? 0);
}

/** Lucro da variação ampola. */
export function productAmpouleProfit(p: Product) {
  if (!p.ampoulePrice) return 0;
  return p.ampoulePrice - (p.ampouleCostPrice ?? 0) - (p.ampouleShippingCost ?? 0);
}

/** O produto também é vendido fracionado em ampolas? */
export function hasAmpouleVariant(p: Product) {
  return !!(p.ampoulePrice && p.ampoulePrice > 0);
}

/** Custo unitário (custo + frete) do item, considerando variante caixa/ampola. */
export function itemUnitCost(item: Pick<OrderItem, "productId" | "variant" | "unitCost">, products: Product[]): number {
  if (item.unitCost != null) return item.unitCost;
  if (!item.productId) return 0;
  const p = products.find((x) => x.id === item.productId);
  if (!p) return 0;
  if (item.variant === "unit") return (p.ampouleCostPrice ?? 0) + (p.ampouleShippingCost ?? 0);
  return (p.costPrice ?? 0) + (p.shippingCost ?? 0);
}

/** Custo, receita e lucro de um pedido. A taxa de entrega é neutra (repassada). */
export function computeOrderProfit(
  order: { items: OrderItem[]; total: number; deliveryFee?: number },
  products: Product[],
) {
  const cost = order.items.reduce((s, it) => s + itemUnitCost(it, products) * (it.quantity ?? 0), 0);
  const revenue = (order.total ?? 0) - (order.deliveryFee ?? 0);
  const profit = revenue - cost;
  const margin = revenue > 0 ? profit / revenue : 0;
  return { cost, revenue, profit, margin };
}

export function cartKey(productId: string, variant: "unit" | "box" = "unit") {
  return variant === "box" ? `${productId}::box` : productId;
}

export function parseCartKey(key: string): { productId: string; variant: "unit" | "box" } {
  if (key.endsWith("::box")) return { productId: key.slice(0, -5), variant: "box" };
  return { productId: key, variant: "unit" };
}

export function computeLineTotal(
  item: Pick<OrderItem, "price" | "quantity" | "itemDiscountType" | "itemDiscountValue">,
) {
  const base = (item.price ?? 0) * (item.quantity ?? 0);
  const t = item.itemDiscountType ?? "none";
  const v = item.itemDiscountValue ?? 0;
  if (t === "amount") return Math.max(0, base - v);
  if (t === "percent") return Math.max(0, base * (1 - v / 100));
  return base;
}

export function computeOrderTotals(
  items: OrderItem[],
  discountType: DiscountType,
  discountValue: number,
  deliveryFee: number = 0,
) {
  const subtotal = items.reduce((s, it) => s + computeLineTotal(it), 0);
  const discountAmount =
    discountType === "amount"
      ? Math.min(subtotal, discountValue)
      : discountType === "percent"
        ? subtotal * (discountValue / 100)
        : 0;
  const fee = Math.max(0, Number(deliveryFee) || 0);
  const total = Math.max(0, subtotal - discountAmount) + fee;
  return { subtotal, discountAmount, deliveryFee: fee, total };
}

/** Preço efetivo cobrado: promocional quando válido e menor que o normal. */
export function effectivePrice(normal: number | undefined, promo: number | undefined) {
  const n = normal ?? 0;
  return promo != null && promo > 0 && promo < n ? promo : n;
}

/** Desconto de promoção dos itens: (preço cheio − preço cobrado) × quantidade. */
export function promoSavings(items: Pick<OrderItem, "price" | "quantity" | "listPrice">[]) {
  return items.reduce((s, it) => s + Math.max(0, (it.listPrice ?? it.price) - it.price) * (it.quantity ?? 0), 0);
}
