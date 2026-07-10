/**
 * Storage local — mantido apenas para o carrinho anônimo do visitante.
 * Todo o resto (produtos, clientes, pedidos, categorias, despesas)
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
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent(`auravit:${key}`));
}

export const cartStorage = {
  get: () => read<Record<string, number>>(CART_KEY, {}),
  set: (v: Record<string, number>) => write(CART_KEY, v),
  clear: () => write(CART_KEY, {}),
};
