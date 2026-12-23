export type Product = {
  id: string;
  name: string;
  description: string;
  /** Nome da categoria principal (raiz da árvore); é o que o menu e os carrosséis da loja usam. */
  category: string;
  /** Nó da árvore de categorias escolhido no cadastro (pode ser categoria, subcategoria ou sub da sub). */
  categoryId?: string | null;
  /** Dosagem / volume / versão do produto (não é a subcategoria da árvore). */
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
  /** Caixas fechadas; null = produto sem controle de estoque. */
  closedBoxes?: number | null;
  /** Ampolas soltas de caixas já abertas. */
  looseAmpoules?: number | null;
  /** Medicamento (caixa/ampola), perfume ou outro item. */
  productType?: ProductType;
  /** Detalhes que dependem do tipo (ex.: concentração e gênero do perfume). */
  details?: ProductDetails;
  /** "Compre junto": produtos sugeridos para levar junto, na ordem escolhida. */
  relatedProductIds?: string[];
  createdAt: number;
};

export type ProductType = "medicine" | "perfume" | "other";

export type ProductDetails = {
  concentration?: string;
  gender?: string;
  family?: string;
  /** Fotos extras do produto (a principal continua em image). */
  gallery?: string[];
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

export type OrderStatus =
  | "pending"
  | "waiting_client"
  | "confirmed"
  | "received"
  | "separating"
  | "delivering"
  | "delivered"
  | "dispatched"
  | "completed"
  | "cancelled";

/** Único mapa de tradução dos códigos salvos no banco para os textos exibidos. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pendente",
  waiting_client: "Aguardando",
  confirmed: "Confirmado",
  received: "Recebido",
  separating: "Separando",
  delivering: "Motoboy",
  delivered: "Entregue",
  dispatched: "Despachado",
  completed: "Concluído",
  cancelled: "Cancelado",
};

/** Códigos novos ou desconhecidos continuam visíveis como vieram do banco. */
export const orderStatusLabel = (status: string): string => ORDER_STATUS_LABEL[status as OrderStatus] ?? status;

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
  /** Quanto já entrou (Pix). Com paymentReceived=false e valor > 0 = pago em parte. */
  paidAmount?: number | null;
  paymentMethod?: PaymentMethod | null;
  installments?: number | null;
  /** Parte paga no Pix quando o pagamento é dividido com cartão. */
  deliveryType?: "standard" | "motoboy" | null;
  trackingCode?: string;
  /** Expedição: retrato dos produtos separados. Vazio = ainda não separado. */
  pickedItems?: string | null;
  /** Pedido confirmado pelo link sem taxa de entrega definida. */
  freightPending?: boolean;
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
  /** Ponto de retirada escolhido no checkout (só transportadora). */
  pickupPoint?: PickupChoice | null;
  statusHistory?: OrderStatusHistory[];
  whatsapp_template?: string | null;
  secureToken?: string;
  /** Código curto do link: auravit.site/p/<shortCode>. */
  shortCode?: string | null;
  origin?: "site" | "link";
  /** Admin liberou "Pagar na entrega" neste pedido por link. */
  allowPayOnDelivery?: boolean;
};

/** Ponto de retirada gravado no pedido (coluna orders.pickup_point). */
export type PickupChoice = {
  id?: string;
  nome: string;
  endereco: string;
  cep?: string;
  horarios?: string;
  distancia_m?: number;
  lat?: number;
  lng?: number;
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

/** Produto que não pode ser divulgado (tirzepatidas proibidas pela Anvisa): fora do sitemap e com noindex. */
export function isRestrictedProduct(p: Pick<Product, "name" | "category">): boolean {
  const txt = `${p.category ?? ""} ${p.name ?? ""}`.toLowerCase();
  return /tirzep|tirzec|tirzedral|gluconex|lipoless|lipoland|\btg\b/.test(txt);
}

/** O produto também é vendido fracionado em ampolas? */
export function hasAmpouleVariant(p: Product) {
  return !!(p.ampoulePrice && p.ampoulePrice > 0);
}

/**
 * Rótulo da variação mostrado ao cliente. Só produtos vendidos em caixa e ampola têm rótulo;
 * os demais (perfumes e outros itens) não mostram "Caixa".
 */
export function variantLabel(p: Product, variant: string): "" | "Caixa" | "Ampola" {
  if (!hasAmpouleVariant(p)) return "";
  return variant === "unit" ? "Ampola" : "Caixa";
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

/**
 * Preço de venda para ganhar o que se quer: margem (% do preço de venda) ou lucro em reais.
 * Retorna null quando não dá para calcular (sem custo, sem alvo ou margem de 100% para cima).
 */
export function priceFromProfit(cost: number, mode: "margin" | "money", target: number): number | null {
  if (!(cost > 0) || !(target > 0)) return null;
  if (mode === "money") return cost + target;
  return target < 100 ? cost / (1 - target / 100) : null;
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
  const fee = Math.max(0, Number(deliveryFee) || 0);
  // Desconto manual em R$ pode chegar ao total do pedido, frete incluído.
  // Em % ele vale sobre os produtos (até 100%).
  const discountAmount = Math.max(
    0,
    discountType === "amount"
      ? Math.min(subtotal + fee, Number(discountValue) || 0)
      : discountType === "percent"
        ? subtotal * (Math.min(100, Number(discountValue) || 0) / 100)
        : 0,
  );
  const total = Math.max(0, subtotal + fee - discountAmount);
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

// ---------- Estoque (caixas fechadas + ampolas soltas) ----------

/** Produto com controle de estoque (caixas fechadas + ampolas soltas). */
export const hasStockControl = (p: Product) => p.closedBoxes != null;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Como o estoque é contado: medicamentos em caixas (e ampolas soltas, se vender ampola);
 * perfumes e outros itens em unidades. No banco é o mesmo campo (closed_boxes).
 */
export function stockWords(p: Product) {
  const caixas = (p.productType ?? "medicine") === "medicine" || hasAmpouleVariant(p);
  return caixas
    ? { um: "caixa", varios: "caixas", curto: "cx", campo: "Caixas fechadas", esgotado: "Caixa esgotada" }
    : { um: "unidade", varios: "unidades", curto: "un", campo: "Unidades", esgotado: "Esgotado" };
}

/** "4 caixas + 3 ampolas" / "5 unidades" (ou "Lançar" quando ainda não tem estoque lançado). */
export function stockLabel(p: Product, short = false) {
  if (!hasStockControl(p)) return short ? "Lançar" : "Sem controle";
  const b = p.closedBoxes ?? 0;
  const a = p.looseAmpoules ?? 0;
  const w = stockWords(p);
  const cx = short ? `${b} ${w.curto}` : plural(b, w.um, w.varios);
  if (!a && !hasAmpouleVariant(p)) return cx;
  return `${cx} + ${short ? `${a} amp` : plural(a, "ampola", "ampolas")}`;
}

/** Total vendável zerado (Esgotado). */
export const isSoldOut = (p: Product) => hasStockControl(p) && (p.closedBoxes ?? 0) <= 0 && (p.looseAmpoules ?? 0) <= 0;

/**
 * Quantas unidades da variante ainda cabem no carrinho, descontando o que já está nele.
 * null = sem limite (produto sem controle de estoque).
 * Ampola usa primeiro as soltas e depois abre caixas fechadas, igual ao banco.
 */
export function stockRoom(p: Product, cart: Record<string, number>, variant: "unit" | "box"): number | null {
  if (!hasStockControl(p)) return null;
  const amp = hasAmpouleVariant(p);
  const boxes = Math.max(0, p.closedBoxes ?? 0);
  const loose = Math.max(0, p.looseAmpoules ?? 0);
  const upb = Math.max(1, p.unitsPerBox ?? 1);
  const inBox = (cart[cartKey(p.id, "box")] ?? 0) + (amp ? 0 : (cart[cartKey(p.id, "unit")] ?? 0));
  const inAmp = amp ? (cart[cartKey(p.id, "unit")] ?? 0) : 0;
  if (variant === "unit" && amp) return Math.max(0, (boxes - inBox) * upb + loose - inAmp);
  const opened = Math.max(0, Math.ceil((inAmp - loose) / upb));
  return Math.max(0, boxes - opened - inBox);
}

/** Total da variante no estoque (sem olhar o carrinho). */
export function stockOf(p: Product, variant: "unit" | "box"): number | null {
  return stockRoom(p, {}, variant);
}

/** Aviso curto para a vitrine: "Só restam 2 caixas" / "Caixa esgotada". Com showLow = false, só avisa esgotado. */
export function stockHint(p: Product, variant: "unit" | "box", showLow = true): string {
  const n = stockOf(p, variant);
  if (n == null) return "";
  const amp = variant === "unit" && hasAmpouleVariant(p);
  const w = amp ? { um: "ampola", varios: "ampolas", esgotado: "Ampola esgotada" } : stockWords(p);
  if (n <= 0) return w.esgotado;
  if (n > 3 || !showLow) return "";
  return n === 1 ? `Só resta 1 ${w.um}` : `Só restam ${n} ${w.varios}`;
}
