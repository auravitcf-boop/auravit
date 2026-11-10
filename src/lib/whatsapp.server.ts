import { buildBody } from "./whatsapp-message";

export async function sendViaExtension(
  s: { endpoint: string; auth_header: string; auth_prefix: string; body_template: string },
  phone: string,
  message: string,
): Promise<{ ok: boolean; error?: string }> {
  const key = process.env["WHATSAPP_EXT_API_KEY"];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const url = s.endpoint.replace("{token}", encodeURIComponent(key ?? ""));
  if (key && s.auth_header.trim() && !s.endpoint.includes("{token}")) headers[s.auth_header.trim()] = `${s.auth_prefix}${key}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { method: "POST", headers, body: buildBody(s.body_template, phone, message), signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 300)}` };
    try { const j = JSON.parse(text); if (j && j.success === false) return { ok: false, error: String(j.message ?? "Falha").slice(0, 300) }; } catch {}
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.name === "AbortError" ? "Tempo esgotado (8s)" : String(e?.message ?? e).slice(0, 300) };
  } finally {
    clearTimeout(t);
  }
}
