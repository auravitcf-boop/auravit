/** Normaliza o número do pedido digitado (#AV876C6B, av876c6b, 876c6b) para os 6+ caracteres do código. */
export function normalizeOrderNumber(input: string): string | null {
  const s = (input || "")
    .trim()
    .toUpperCase()
    .replace(/^[#\s]*AV/, "")
    .replace(/[^0-9A-F]/g, "");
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

const plain = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Locais que nunca aparecem para o cliente (ponto de coleta perto da loja, por segurança). */
const HIDDEN_PLACES = ["sao pedro da aldeia"];
/** Cidade de postagem: o evento aparece, mas sem o nome da cidade. */
const ORIGIN_CITY = /[\s:,–-]*cabo frio\s*-\s*rj\b/gi;
/** Mensagens internas da transportadora (em inglês), que a SPX não mostra ao comprador. */
const INTERNAL_TEXT = /^(slstn\b|parcel\b|sorting\b|linehaul\b)/i;

/** Cidade citada no texto da transportadora ("…centro de : Duque de Caxias - RJ e segue…"). */
const cityFromText = (text: string) => text.match(/:\s*([^:]+?\s-\s[A-Z]{2})\b/)?.[1]?.trim() ?? null;

/** Textos da transportadora trocados pelos textos da Auravit (comparados sem acento, minúsculos). */
const MESSAGE_REWRITES: [RegExp, (original: string, city: string | null) => string][] = [
  [/^pedido postado\b/, () => "Seu pedido foi enviado e já está com a transportadora."],
  [/^seu pedido foi coletado\b/, () => "A transportadora recolheu seu pedido e ele segue para o centro logístico."],
  [
    /chegou ao (ultimo )?centro/,
    (original, city) => {
      const where = cityFromText(original) ?? city;
      return where
        ? `Seu pedido chegou ao centro de distribuição em ${where}.`
        : "Seu pedido chegou ao centro de distribuição.";
    },
  ],
  [
    /em separacao no centro/,
    () => "Seu pedido está sendo organizado para a próxima etapa. Novas atualizações em até 1 dia.",
  ],
  [/saiu do centro/, () => "Seu pedido saiu do centro de distribuição e está a caminho da sua cidade."],
];

/** Aplica as regras de privacidade da Auravit a um evento; null = não mostrar. */
function cleanEvent(raw: any, ev: TrackEvent): TrackEvent | null {
  if (raw?.display_flag === 0 || raw?.display_flag === "0") return null;
  if (INTERNAL_TEXT.test(ev.description.trim())) return null;
  const where = plain(`${ev.description} ${ev.city ?? ""}`);
  if (HIDDEN_PLACES.some((p) => where.includes(p))) return null;
  const stripped = ev.description.replace(ORIGIN_CITY, "").trim();
  const rewrite = MESSAGE_REWRITES.find(([re]) => re.test(plain(stripped)))?.[1];
  const description = rewrite ? rewrite(stripped, ev.city) : stripped;
  const city = ev.city && plain(ev.city).includes("cabo frio") ? null : ev.city;
  return { ...ev, description: description || "Atualização", city };
}

/** Converte a resposta da SPX (formato pode variar) em eventos simples. */
export function parseSpx(json: any): { events: TrackEvent[]; eta: string | null } {
  const data = json?.data ?? {};
  let list: any[] = [];
  const walk = (o: any, depth: number) => {
    if (!o || depth > 4 || list.length) return;
    for (const v of Object.values(o)) {
      if (
        Array.isArray(v) &&
        v.length &&
        typeof v[0] === "object" &&
        v.some((x: any) => pick(x, ["actual_time", "timestamp", "time", "ctime", "update_time"]) != null)
      ) {
        list = v;
        return;
      }
      if (v && typeof v === "object") walk(v, depth + 1);
    }
  };
  walk(data, 0);
  const events = list
    .map((x) => {
      const loc = x.current_location ?? x.location ?? {};
      return cleanEvent(x, {
        at: toIso(pick(x, ["actual_time", "timestamp", "time", "ctime", "update_time"])),
        description: String(
          pick(x, ["buyer_description", "description", "message", "tracking_name", "status_name", "milestone_name"]) ??
            "Atualização",
        ),
        city:
          (typeof loc === "string" ? loc : pick(loc, ["location_name", "city", "full_address"])) ??
          pick(x, ["city", "location_name"]) ??
          null,
      });
    })
    .filter((e): e is TrackEvent => e !== null)
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  const eta = toIso(
    pick(data, ["estimated_delivery_time", "edt", "eta", "estimated_delivery_date"]) ??
      pick(data?.sls_tracking_info ?? {}, ["estimated_delivery_time", "edt"]),
  );
  return { events, eta };
}
