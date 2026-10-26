/**
 * Some phones (cookies/site data blocked, privacy modes, certain in-app
 * browsers) throw a SecurityError on any `localStorage` access. The auth
 * client touches storage on startup, which crashed every page with
 * "Algo deu errado". When storage is unusable we install an in-memory
 * replacement so the site keeps working (nothing persists between visits).
 *
 * The same logic runs twice: as an inline <head> script (before any bundle)
 * and as the first import of start.ts / router.tsx / __root.tsx.
 */
function guard() {
  if (typeof window === "undefined") return;
  var mem = function () {
    var m: Record<string, string> = {};
    return {
      get length() { return Object.keys(m).length; },
      clear: function () { m = {}; },
      getItem: function (k: string) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      key: function (i: number) { return Object.keys(m)[i] ?? null; },
      removeItem: function (k: string) { delete m[k]; },
      setItem: function (k: string, v: string) { m[k] = String(v); },
    };
  };
  (["localStorage", "sessionStorage"] as const).forEach(function (n) {
    try {
      var s = (window as any)[n];
      s.setItem("__av_probe__", "1");
      s.removeItem("__av_probe__");
    } catch (_e) {
      var store = mem();
      var desc = { configurable: true, enumerable: true, get: function () { return store; } };
      try { Object.defineProperty(window, n, desc); } catch (_a) {}
      try { Object.defineProperty(Object.getPrototypeOf(window), n, desc); } catch (_b) {}
      try { Object.defineProperty(Window.prototype, n, desc); } catch (_c) {}
    }
  });
}

/** Inline-script version, injected first in <head>. */
export const STORAGE_GUARD_SCRIPT = `(${guard.toString()})();`;

export function installStorageFallback() {
  guard();
}

installStorageFallback();
