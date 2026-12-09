import { useSyncExternalStore } from "react";
import { cartStorage } from "@/services/storage";

const CART_EVENT = "auravit:auravit:cart";

function subscribe(cb: () => void) {
  window.addEventListener(CART_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CART_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

let cachedSnapshot: Record<string, number> = {};
let cachedRaw = "";

function getSnapshot(): Record<string, number> {
  if (typeof window === "undefined") return cachedSnapshot;
  let raw = "";
  try {
    raw = window.localStorage.getItem("auravit:cart") ?? "";
  } catch {
    return cachedSnapshot;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSnapshot = cartStorage.get();
  }
  return cachedSnapshot;
}

const EMPTY_CART: Record<string, number> = {};

function getServerSnapshot(): Record<string, number> {
  return EMPTY_CART;
}

export function useCart() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useCartCount() {
  const cart = useCart();
  return Object.values(cart).reduce((s, n) => s + n, 0);
}
