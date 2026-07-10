import type { Client, Order, Product } from "@/types";

const KEYS = {
  pin: "auravit:pin",
  products: "auravit:products",
  clients: "auravit:clients",
  orders: "auravit:orders",
  cart: "auravit:cart",
  categories: "auravit:categories",
  settings: "auravit:settings",
} as const;

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent(`auravit:${key}`));
}

function normalizeProduct(p: any): Product {
  return {
    id: p.id,
    name: p.name ?? "",
    description: p.description ?? "",
    category: p.category ?? "Geral",
    price: Number(p.price ?? 0),
    costPrice: Number(p.costPrice ?? 0),
    shippingCost: Number(p.shippingCost ?? 0),
    boxPrice: p.boxPrice != null ? Number(p.boxPrice) : undefined,
    boxCostPrice: p.boxCostPrice != null ? Number(p.boxCostPrice) : undefined,
    boxShippingCost: p.boxShippingCost != null ? Number(p.boxShippingCost) : undefined,
    unitsPerBox: p.unitsPerBox != null ? Number(p.unitsPerBox) : undefined,
    image: p.image ?? "",
    available: p.available ?? true,
    featured: p.featured ?? false,
    publicVisible: p.publicVisible ?? true,
    dosesPerUnit: Number(p.dosesPerUnit ?? 1),
    weeksPerDose: Number(p.weeksPerDose ?? 1),
    stock: p.stock === "preorder" ? "preorder" : "ready",
    createdAt: Number(p.createdAt ?? Date.now()),
  };
}


function normalizeClient(c: any): Client {
  return {
    id: c.id,
    name: c.name ?? "",
    whatsapp: c.whatsapp ?? c.phone ?? "",
    createdAt: Number(c.createdAt ?? Date.now()),
  };
}

function normalizeOrder(o: any): Order {
  return {
    id: o.id,
    clientId: o.clientId,
    clientName: o.clientName ?? "",
    clientPhone: o.clientPhone ?? "",
    items: (o.items ?? []).map((it: any) => ({
      productId: it.productId,
      name: it.name,
      price: Number(it.price ?? 0),
      quantity: Number(it.quantity ?? 1),
      dosesPerUnit: Number(it.dosesPerUnit ?? 1),
      weeksPerDose: Number(it.weeksPerDose ?? 1),
      variant: it.variant ?? "unit",
    })),
    total: Number(o.total ?? 0),
    status: o.status ?? "pending",
    createdAt: Number(o.createdAt ?? Date.now()),
    followUpDone: !!o.followUpDone,
  };
}

export const storage = {
  keys: KEYS,
  getPin: () => read<string | null>(KEYS.pin, null),
  setPin: (pin: string) => write(KEYS.pin, pin),
  clearPin: () => {
    if (typeof window !== "undefined") window.localStorage.removeItem(KEYS.pin);
  },

  getProducts: () => read<any[]>(KEYS.products, []).map(normalizeProduct),
  setProducts: (v: Product[]) => write(KEYS.products, v),

  getClients: () => read<any[]>(KEYS.clients, []).map(normalizeClient),
  setClients: (v: Client[]) => write(KEYS.clients, v),

  getOrders: () => read<any[]>(KEYS.orders, []).map(normalizeOrder),
  setOrders: (v: Order[]) => write(KEYS.orders, v),

  getCart: () => read<Record<string, number>>(KEYS.cart, {}),
  setCart: (v: Record<string, number>) => write(KEYS.cart, v),

  getCategories: () => read<string[]>(KEYS.categories, []),
  setCategories: (v: string[]) => write(KEYS.categories, v),
};

/**
 * Lista consolidada de categorias: união entre storage customizado e as
 * categorias efetivamente usadas nos produtos.
 */
export function allCategories(): string[] {
  const fromProducts = Array.from(new Set(storage.getProducts().map((p) => p.category).filter(Boolean)));
  const stored = storage.getCategories();
  return Array.from(new Set([...stored, ...fromProducts])).sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

export function seedIfEmpty() {
  if (typeof window === "undefined") return;
  if (storage.getProducts().length === 0) {
    const now = Date.now();
    const base = {
      available: true,
      featured: false,
      publicVisible: true,
      createdAt: now,
    };
    const seed: Product[] = [
      {
        ...base,
        id: crypto.randomUUID(),
        name: "Tirzepatida 15 mg",
        description:
          "Ampola de tirzepatida — protocolo semanal com até 6 doses de 2,5 mg por unidade.",
        category: "Tirzepatida",
        price: 1290,
        costPrice: 720,
        shippingCost: 60,
        boxPrice: 6900,
        boxCostPrice: 4100,
        boxShippingCost: 90,
        unitsPerBox: 6,
        image:
          "https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=800&auto=format&fit=crop",
        featured: true,
        dosesPerUnit: 6,
        weeksPerDose: 1,
      },
      {
        ...base,
        id: crypto.randomUUID(),
        name: "Semaglutida 5 mg",
        description:
          "Peptídeo semanal para controle glicêmico e composição corporal.",
        category: "Peptídeos",
        price: 890,
        costPrice: 480,
        shippingCost: 55,
        image:
          "https://images.unsplash.com/photo-1631549916768-4119b2e5f926?w=800&auto=format&fit=crop",
        featured: true,
        dosesPerUnit: 4,
        weeksPerDose: 1,
      },
      {
        ...base,
        id: crypto.randomUUID(),
        name: "BPC-157 5 mg",
        description: "Peptídeo de recuperação tecidual. Protocolo diário.",
        category: "Peptídeos",
        price: 420,
        costPrice: 210,
        shippingCost: 45,
        image:
          "https://images.unsplash.com/photo-1584308972272-9e4e7685e80f?w=800&auto=format&fit=crop",
        dosesPerUnit: 30,
        weeksPerDose: 0.15,
      },
      {
        ...base,
        id: crypto.randomUUID(),
        name: "Kit aplicação (seringas + agulhas)",
        description: "10 seringas 0,3 ml com agulhas ultrafinas.",
        category: "Acessórios",
        price: 89,
        costPrice: 32,
        shippingCost: 18,
        image:
          "https://images.unsplash.com/photo-1615486364245-3d63e3d2c4d3?w=800&auto=format&fit=crop",
        dosesPerUnit: 1,
        weeksPerDose: 1,
      },
    ];
    storage.setProducts(seed);
  }
}
