export type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  /** Preço de venda ao público */
  price: number;
  /** Preço de custo (admin) */
  costPrice: number;
  /** Valor pago ao freteiro (admin) */
  shippingCost: number;
  image: string;
  available: boolean;
  featured: boolean;
  publicVisible: boolean;
  /** Doses por unidade (ex.: tirzepatida = 6) */
  dosesPerUnit: number;
  /** Semanas entre doses (ex.: 1 dose/semana) */
  weeksPerDose: number;
  createdAt: number;
};

export type Client = {
  id: string;
  name: string;
  /** WhatsApp / telefone principal */
  whatsapp: string;
  createdAt: number;
};

export type OrderItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  /** snapshot para cálculo de follow-up */
  dosesPerUnit: number;
  weeksPerDose: number;
};

export type OrderStatus = "pending" | "confirmed" | "completed" | "cancelled";

export type Order = {
  id: string;
  clientId?: string;
  clientName: string;
  /** WhatsApp do cliente */
  clientPhone: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  createdAt: number;
  /** true quando equipe já contatou o cliente */
  followUpDone?: boolean;
};

export type CartItem = {
  productId: string;
  quantity: number;
};

export function productProfit(p: Pick<Product, "price" | "costPrice" | "shippingCost">) {
  return (p.price ?? 0) - (p.costPrice ?? 0) - (p.shippingCost ?? 0);
}
