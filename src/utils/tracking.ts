/** Normaliza o número do pedido digitado (#AV876C6B, av876c6b, 876c6b) para os 6+ caracteres do código. */
export function normalizeOrderNumber(input: string): string | null {
  const s = (input || "").trim().toUpperCase().replace(/^[#\s]*AV/, "").replace(/[^0-9A-F]/g, "");
  return s.length >= 6 ? s.slice(0, 8) : null;
}

/** Só pedidos por transportadora têm rastreio; motoboy nunca. */
export function canHaveTracking(deliveryType: string | null | undefined): boolean {
  return deliveryType === "standard";
}

export type TrackEvent = { at: string | null; description: string; city: string | null };
export type TrackResult =
  | { kind: "not_found" }
  | { kind: "motoboy"; code: string; status: string }
  | { kind: "no_tracking"; code: string; status: string }
  | { kind: "unavailable"; code: string }
  | { kind: "ok"; code: string; current: string; events: TrackEvent[]; eta: string | null };

const toIso = (v: unknown): string | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  if (Number.isFinite(n) && n > 0) return new Date(n < 1e12 ? n * 1000 : n).toISOString();
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? null : d.toISOString();
};
const pick = (o: any, keys: string[]) => {
  for (const k of keys) if (o?.[k] != null && o[k] !== "") return o[k];
  return null;
};

/** Converte a resposta da SPX (formato pode variar) em eventos simples. */
export function parseSpx(json: any): { events: TrackEvent[]; eta: string | null } {
  const data = json?.data ?? {};
  let list: any[] = [];
  const walk = (o: any, depth: number) => {
    if (!o || depth > 4 || list.length) return;
    for (const v of Object.values(o)) {
      if (Array.isArray(v) && v.length && typeof v[0] === "object" &&
        v.some((x: any) => pick(x, ["actual_time", "timestamp", "time", "ctime", "update_time"]) != null)) {
        list = v; return;
      }
      if (v && typeof v === "object") walk(v, depth + 1);
    }
  };
  walk(data, 0);
  const events = list.map((x) => {
    const loc = x.current_location ?? x.location ?? {};
    return {
      at: toIso(pick(x, ["actual_time", "timestamp", "time", "ctime", "update_time"])),
      description: String(pick(x, ["buyer_description", "description", "message", "tracking_name", "status_name", "milestone_name"]) ?? "Atualização"),
      city: (typeof loc === "string" ? loc : pick(loc, ["location_name", "city", "full_address"])) ?? pick(x, ["city", "location_name"]) ?? null,
    };
  }).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  const eta = toIso(pick(data, ["estimated_delivery_time", "edt", "eta", "estimated_delivery_date"]) ??
    pick(data?.sls_tracking_info ?? {}, ["estimated_delivery_time", "edt"]));
  return { events, eta };
}
