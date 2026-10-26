/**
 * Some phones (cookies/site data blocked, privacy modes, certain in-app
 * browsers) throw a SecurityError on any `localStorage` access. The auth
 * client touches storage on startup, which crashed every page with
 * "Algo deu errado". When storage is unusable we install an in-memory
 * replacement so the site keeps working (nothing persists between visits).
 */
function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
  } as Storage;
}

function ensure(name: "localStorage" | "sessionStorage") {
  try {
    const s = window[name];
    const probe = "__auravit_probe__";
    s.setItem(probe, "1");
    s.removeItem(probe);
  } catch {
    try {
      Object.defineProperty(window, name, { value: memoryStorage(), configurable: true, writable: true });
    } catch {
      /* cannot override — nothing else to do */
    }
  }
}

export function installStorageFallback() {
  if (typeof window === "undefined") return;
  ensure("localStorage");
  ensure("sessionStorage");
}

installStorageFallback();
