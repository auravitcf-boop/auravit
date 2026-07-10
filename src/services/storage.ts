import type { Client, Order, Product } from "@/types";

const KEYS = {
  pin: "auravit:pin",
  products: "auravit:products",
  clients: "auravit:clients",
  orders: "auravit:orders",
  cart: "auravit:cart",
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

export const storage = {
  keys: KEYS,
  getPin: () => read<string | null>(KEYS.pin, null),
  setPin: (pin: string) => write(KEYS.pin, pin),
  clearPin: () => {
    if (typeof window !== "undefined") window.localStorage.removeItem(KEYS.pin);
  },

  getProducts: () => read<Product[]>(KEYS.products, []),
  setProducts: (v: Product[]) => write(KEYS.products, v),

  getClients: () => read<Client[]>(KEYS.clients, []),
  setClients: (v: Client[]) => write(KEYS.clients, v),

  getOrders: () => read<Order[]>(KEYS.orders, []),
  setOrders: (v: Order[]) => write(KEYS.orders, v),

  getCart: () => read<Record<string, number>>(KEYS.cart, {}),
  setCart: (v: Record<string, number>) => write(KEYS.cart, v),
};

export function seedIfEmpty() {
  if (typeof window === "undefined") return;
  if (storage.getProducts().length === 0) {
    const now = Date.now();
    const seed: Product[] = [
      {
        id: crypto.randomUUID(),
        name: "Sérum Facial Aura Glow",
        description: "Vitamina C estabilizada e ácido hialurônico para brilho natural.",
        category: "Skincare",
        price: 189.9,
        image:
          "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop",
        available: true,
        featured: true,
        publicVisible: true,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: "Óleo Corporal Botânico",
        description: "Mistura de óleos vegetais nutritivos com toque seco.",
        category: "Corpo",
        price: 129.0,
        image:
          "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=800&auto=format&fit=crop",
        available: true,
        featured: false,
        publicVisible: true,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: "Vela Aromática Repouso",
        description: "Notas de lavanda e cedro em cera vegetal.",
        category: "Bem-estar",
        price: 89.0,
        image:
          "https://images.unsplash.com/photo-1602874801007-aa24aecbc264?w=800&auto=format&fit=crop",
        available: true,
        featured: true,
        publicVisible: true,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: "Chá Detox Herbal",
        description: "Blend orgânico com hibisco, gengibre e capim-limão.",
        category: "Bem-estar",
        price: 54.9,
        image:
          "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=800&auto=format&fit=crop",
        available: true,
        featured: false,
        publicVisible: true,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: "Suplemento Colágeno Verisol",
        description: "Peptídeos bioativos para pele, cabelo e unhas.",
        category: "Suplementos",
        price: 219.0,
        image:
          "https://images.unsplash.com/photo-1584308972272-9e4e7685e80f?w=800&auto=format&fit=crop",
        available: true,
        featured: true,
        publicVisible: true,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: "Difusor Ultrassônico",
        description: "Design minimalista com iluminação suave e timer.",
        category: "Bem-estar",
        price: 349.0,
        image:
          "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=800&auto=format&fit=crop",
        available: false,
        featured: false,
        publicVisible: true,
        createdAt: now,
      },
    ];
    storage.setProducts(seed);
  }
}
