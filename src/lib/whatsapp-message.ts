export type WaStatus = "confirmed" | "delivering" | "delivered";

export function fillTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

/** JSON-escapes values so a message with quotes/newlines can't break the request body. */
export function buildBody(bodyTpl: string, phone: string, message: string) {
  const esc = (v: string) => JSON.stringify(v).slice(1, -1);
  return fillTemplate(bodyTpl, { phone: esc(phone), message: esc(message) });
}

export function normalizePhone(raw: string) {
  const d = (raw || "").replace(/\D/g, "");
  if (!d) return "";
  return d.startsWith("55") && d.length >= 12 ? d : `55${d}`;
}
