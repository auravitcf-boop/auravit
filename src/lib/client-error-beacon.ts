/**
 * Sends a small, PII-free error report to the server log so device-specific
 * crashes (that we cannot reproduce) become visible.
 */
const SENT = new Set<string>();

export function errorCode(error: unknown): string {
  const msg = String((error as Error)?.message ?? error ?? "");
  let h = 0;
  for (let i = 0; i < msg.length; i++) h = (h * 31 + msg.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36).slice(0, 6).toUpperCase();
}

export function sendClientError(error: unknown, kind: string) {
  if (typeof window === "undefined") return;
  try {
    const e = error as Error;
    const message = String(e?.message ?? error ?? "unknown").slice(0, 500);
    const key = kind + message;
    if (SENT.has(key)) return;
    SENT.add(key);
    const payload = JSON.stringify({
      kind: kind.slice(0, 40),
      message,
      stack: String(e?.stack ?? "").slice(0, 2000),
      // Strip query/hash; order tokens in the path are trimmed to a prefix.
      path: window.location.pathname.replace(/([0-9a-f]{8})[0-9a-f-]{20,}/gi, "$1…").slice(0, 200),
      userAgent: navigator.userAgent.slice(0, 300),
      code: errorCode(error),
    });
    const url = "/api/public/client-error";
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }));
    } else {
      void fetch(url, { method: "POST", body: payload, headers: { "content-type": "application/json" }, keepalive: true });
    }
  } catch {
    /* never let reporting break the page */
  }
}
