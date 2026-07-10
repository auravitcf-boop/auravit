export type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  image: string;
  available: boolean;
  featured: boolean;
  publicVisible: boolean;
  createdAt: number;
};

export type Client = {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  createdAt: number;
};

export type OrderItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
};

export type OrderStatus = "pending" | "confirmed" | "completed" | "cancelled";

export type Order = {
  id: string;
  clientName: string;
  clientPhone: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  createdAt: number;
};

export type CartItem = {
  productId: string;
  quantity: number;
};
