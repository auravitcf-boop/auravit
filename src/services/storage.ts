/**
 * Storage local — mantido apenas para o carrinho anônimo do visitante.
 * Os registros comerciais (produtos, clientes, pedidos e categorias)
 * agora vive no Lovable Cloud.
 */

const CART_KEY = "auravit:cart";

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
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked or full — keep working without persistence */
  }
  try {
    window.dispatchEvent(new CustomEvent(`auravit:${key}`));
  } catch {
    /* noop */
  }
}

function sanitizeCart(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== "string" || k.length === 0 || k.length > 200) continue;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n) || n <= 0) continue;
    // Cap absurd quantities from tampered storage
    out[k] = Math.min(Math.floor(n), 999);
  }
  return out;
}

export const cartStorage = {
  get: () => sanitizeCart(read<Record<string, number>>(CART_KEY, {})),
  set: (v: Record<string, number>) => write(CART_KEY, sanitizeCart(v)),
  clear: () => write(CART_KEY, {}),
};

