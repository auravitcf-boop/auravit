export type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  /** Preço de venda (unidade / ampola) */
  price: number;
  /** Preço de custo (admin) */
  costPrice: number;
  /** Valor pago ao freteiro (admin) */
  shippingCost: number;
  /** Preço da caixa (opcional; quando existe, o produto tem 2 variantes) */
  boxPrice?: number;
  boxCostPrice?: number;
  boxShippingCost?: number;
  /** Quantas unidades/ampolas há em uma caixa */
  unitsPerBox?: number;
  image: string;
  available: boolean;
  featured: boolean;
  publicVisible: boolean;
  /** Doses por unidade (ex.: tirzepatida = 6) */
  dosesPerUnit: number;
  /** Semanas entre doses (ex.: 1 dose/semana) */
  weeksPerDose: number;
  /** Disponibilidade de estoque */
  stock?: StockType;
  createdAt: number;
};

export type StockType = "ready" | "preorder";


export type Client = {
  id: string;
  name: string;
  whatsapp: string;
  createdAt: number;
};

export type OrderItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  dosesPerUnit: number;
  weeksPerDose: number;
  variant?: "unit" | "box";
};

export type OrderStatus = "pending" | "confirmed" | "completed" | "cancelled";

export type Order = {
  id: string;
  clientId?: string;
  clientName: string;
  clientPhone: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  createdAt: number;
  followUpDone?: boolean;
};

export type CartItem = {
  productId: string;
  quantity: number;
};

export function productProfit(p: Pick<Product, "price" | "costPrice" | "shippingCost">) {
  return (p.price ?? 0) - (p.costPrice ?? 0) - (p.shippingCost ?? 0);
}

export function productBoxProfit(p: Product) {
  if (!p.boxPrice) return 0;
  return p.boxPrice - (p.boxCostPrice ?? 0) - (p.boxShippingCost ?? 0);
}

export function hasBoxVariant(p: Product) {
  return !!(p.boxPrice && p.boxPrice > 0);
}

/** Chave usada no carrinho — variante box recebe sufixo */
export function cartKey(productId: string, variant: "unit" | "box" = "unit") {
  return variant === "box" ? `${productId}::box` : productId;
}

export function parseCartKey(key: string): { productId: string; variant: "unit" | "box" } {
  if (key.endsWith("::box")) return { productId: key.slice(0, -5), variant: "box" };
  return { productId: key, variant: "unit" };
}
