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
/** Aviso das atualizações no WhatsApp: ligado ou não, e o número da cliente mascarado. null = indisponível. */
export type TrackWhatsapp = { on: boolean; phone: string } | null;
export type TrackResult =
  | { kind: "not_found"; limited?: boolean }
  | { kind: "motoboy"; code: string; status: string }
  | { kind: "no_tracking"; code: string; status: string; wa?: TrackWhatsapp }
  | { kind: "unavailable"; code: string; status?: string; wa?: TrackWhatsapp }
  | {
      kind: "ok";
      code: string;
      current: string;
      events: TrackEvent[];
      eta: string | null;
      status?: string;
      wa?: TrackWhatsapp;
    };

/** Busca e limpa o rastreio da SPX (usado na página e no aviso pelo WhatsApp). */
export async function fetchSpxEvents(trackingCode: string): Promise<{ events: TrackEvent[]; eta: string | null }> {
  const res = await fetch(
    `https://spx.com.br/shipment/order/open/order/get_order_info?spx_tn=${encodeURIComponent(trackingCode.trim())}&language_code=pt`,
    { headers: { accept: "application/json", "user-agent": "Mozilla/5.0 Auravit" }, signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) throw new Error(`SPX ${res.status}`);
  return parseSpx(await res.json());
}

/** Identifica um evento para não avisar duas vezes a mesma novidade. */
export const eventKey = (e: TrackEvent) => `${e.at ?? ""}|${e.description}`.slice(0, 300);

/** O evento diz que o pedido foi entregue? */
export const isDeliveredText = (s: string) =>
  /(^|\b(foi|pedido|pacote) )entregue\b/.test(plain(s)) && !/\bnao (foi |pode ser )?entregue\b/.test(plain(s));

/** O evento diz que o pedido saiu com o entregador? */
export const isOutForDeliveryText = (s: string) =>
  /\bsaiu para (a )?entrega\b|\brota de entrega\b|\bout for delivery\b/.test(plain(s)) &&
  !/\bnao saiu\b/.test(plain(s));

/** Aviso de antes da coleta: a transportadora ainda não recebeu o pedido. */
const isPreparingText = (s: string) => /\bpreparado para (o )?envio\b/.test(plain(s));

/** Nomes das etapas mostradas ao cliente, na ordem de trackStage. */
export const TRACK_STAGES = ["Pendente Envio", "Em trânsito", "Saiu para entrega", "Entregue"] as const;

/** Etapa do pedido: 0 pendente envio, 1 em trânsito, 2 saiu para entrega, 3 entregue. */
export function trackStage(r: TrackResult): number {
  if (r.kind === "not_found" || r.kind === "motoboy") return 0;
  if (r.status === "delivered") return 3;
  if (r.kind === "no_tracking") return r.status === "dispatched" ? 1 : 0;
  if (r.kind === "unavailable") return 1;
  if (isDeliveredText(r.current)) return 3;
  if (isOutForDeliveryText(r.current)) return 2;
  return isPreparingText(r.current) ? 0 : 1;
}

/** "(21) •••••-5432": mostra só o DDD e o fim do número. */
export function maskWhatsapp(phone: string): string {
  const d = phone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length < 10) return "";
  return `(${d.slice(0, 2)}) •••••-${d.slice(-4)}`;
}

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

/* ---------------- Pontos de retirada (SPX) ---------------- */

/** Horário de cada dia da semana: índice 0 = domingo … 6 = sábado; null = fechado. */
export type PickupHours = ([string, string] | null)[];
export type PickupPoint = {
  id: string;
  nome: string;
  /** Rua e número (com complemento). */
  rua: string;
  /** Bairro, cidade - UF. */
  bairro: string;
  cep: string;
  distancia: number;
  lat: number;
  lng: number;
  horas: PickupHours;
  foto: string | null;
};
export type PickupSearch =
  | { kind: "ok"; origem: { lat: number; lng: number }; pontos: PickupPoint[] }
  | { kind: "cep_invalido" }
  | { kind: "indisponivel" };

const UF: Record<string, string> = {
  acre: "AC",
  alagoas: "AL",
  amapa: "AP",
  amazonas: "AM",
  bahia: "BA",
  ceara: "CE",
  "distrito federal": "DF",
  "espirito santo": "ES",
  goias: "GO",
  maranhao: "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  para: "PA",
  paraiba: "PB",
  parana: "PR",
  pernambuco: "PE",
  piaui: "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  rondonia: "RO",
  roraima: "RR",
  "santa catarina": "SC",
  "sao paulo": "SP",
  sergipe: "SE",
  tocantins: "TO",
};
const DAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};
const HHMM = /^\d{2}:\d{2}$/;
const parseJson = (v: unknown): any => {
  if (v && typeof v === "object") return v;
  try {
    return JSON.parse(String(v ?? ""));
  } catch {
    return null;
  }
};
const maskCep = (d: string) => (d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);

function parseHours(raw: any): PickupHours {
  const horas: PickupHours = [null, null, null, null, null, null, null];
  const list = parseJson(raw?.open_hours ?? raw?.ext?.open_hours);
  if (Array.isArray(list)) {
    for (const g of list) {
      const h = g?.hours;
      if (!Array.isArray(h) || !HHMM.test(h[0]) || !HHMM.test(h[1])) continue;
      for (const d of g?.day ?? []) {
        const i = DAYS[String(d).toLowerCase()];
        if (i !== undefined) horas[i] = [h[0], h[1]];
      }
    }
    return horas;
  }
  // Formato simples: "Mon-Fri 09:00-18:00", "Sat 09:00-13:00".
  for (const s of raw?.ext?.simple_open_hour_list ?? []) {
    const m = String(s).match(/^(\w{3})(?:-(\w{3}))?\s+(\d{2}:\d{2})-(\d{2}:\d{2})/);
    if (!m) continue;
    const a = DAYS[m[1].toLowerCase()];
    const b = m[2] ? DAYS[m[2].toLowerCase()] : a;
    if (a === undefined || b === undefined) continue;
    for (let i = a; ; i = (i + 1) % 7) {
      horas[i] = [m[3], m[4]];
      if (i === b) break;
    }
  }
  return horas;
}

/** Converte um ponto da SPX no formato da Auravit; null = não serve para retirada. */
export function parseSpxPoint(raw: any): PickupPoint | null {
  if (!raw || raw.is_display === false || Number(raw.support_buyer_self_collection) !== 1) return null;
  // open_status 2 = fechado agora (não é desativado): o ponto aparece, com "Fechado" pelo horário.
  const lat = Number(raw.latitude);
  const lng = Number(raw.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const ad = parseJson(raw.address_data ?? raw.ext?.address_data) ?? {};
  const detail = String(raw.ext?.address_detail ?? raw.address ?? "").trim();
  const district = String(ad.district ?? "").trim();
  const city = String(ad.city ?? "").trim();
  const uf = UF[plain(ad.state)] ?? String(ad.state ?? "").trim();
  const cut = district ? detail.indexOf(` - ${district}, `) : -1;
  const rua = (cut > 0 ? detail.slice(0, cut) : detail.split(/,\s*\d{8}$/)[0]).replace(/\s*-\s*N\/A\b/gi, "").trim();
  const bairro = [district, city && uf ? `${city} - ${uf}` : city].filter(Boolean).join(", ");
  const foto = parseJson(raw.photo_list ?? raw.ext?.photo_list)?.[0]?.url_path;
  const nome = String(raw.point_nick_name || raw.company_name || "").trim();
  if (!nome || !rua) return null;
  return {
    id: String(raw.id ?? ""),
    nome,
    rua,
    bairro,
    cep: maskCep(String(ad.zipcode ?? "").replace(/\D/g, "")),
    distancia: Math.round(Number(raw.distance) || 0),
    lat,
    lng,
    horas: parseHours(raw),
    foto: typeof foto === "string" && foto ? `https://spx.com.br/${foto.replace(/^\/+/, "")}` : null,
  };
}

export function parseSpxPoints(json: any): PickupPoint[] {
  const list: any[] = json?.data?.list ?? [];
  const seen = new Set<string>();
  return list
    .map(parseSpxPoint)
    .filter((p): p is PickupPoint => !!p && !seen.has(p.id) && !!seen.add(p.id))
    .sort((a, b) => a.distancia - b.distancia);
}

/** "1,0 km" ou "850 m". */
export const fmtDistance = (m: number) =>
  m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;

const DAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const DAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

/** Resumo do horário: "Seg a Sex 09:00–18:00 · Sáb 09:00–13:00". */
export function hoursSummary(h: PickupHours): string {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const parts: string[] = [];
  let i = 0;
  while (i < order.length) {
    const cur = h[order[i]];
    let j = i;
    while (j + 1 < order.length && cur && h[order[j + 1]]?.join() === cur.join()) j++;
    if (cur) {
      const days = j > i ? `${DAY_SHORT[order[i]]} a ${DAY_SHORT[order[j]]}` : DAY_SHORT[order[i]];
      parts.push(`${days} ${cur[0]}–${cur[1]}`);
    }
    i = j + 1;
  }
  return parts.join(" · ");
}

/** Dia da semana e minuto atual no horário de Brasília. */
function nowInBrazil(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    day: DAYS[get("weekday").toLowerCase()] ?? now.getDay(),
    min: Number(get("hour")) * 60 + Number(get("minute")),
  };
}
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Situação agora: "Aberto · fecha às 18:00" ou "Fechado · abre amanhã às 09:00". */
export function pointStatus(h: PickupHours, now = new Date()): { open: boolean; label: string; detail: string } {
  const { day, min } = nowInBrazil(now);
  const today = h[day];
  if (today && min >= toMin(today[0]) && min < toMin(today[1]))
    return { open: true, label: "Aberto", detail: `fecha às ${today[1]}` };
  if (today && min < toMin(today[0])) return { open: false, label: "Fechado", detail: `abre hoje às ${today[0]}` };
  for (let k = 1; k <= 7; k++) {
    const d = (day + k) % 7;
    const next = h[d];
    if (next) {
      const when = k === 1 ? "amanhã" : DAY_NAMES[d].toLowerCase();
      return { open: false, label: "Fechado", detail: `abre ${when} às ${next[0]}` };
    }
  }
  return { open: false, label: "Fechado", detail: "" };
}

/** O que vai gravado no pedido (orders.pickup_point). */
export function pickupChoiceOf(p: PickupPoint) {
  return {
    id: p.id,
    nome: p.nome,
    endereco: `${p.rua}, ${p.bairro}`,
    cep: p.cep,
    horarios: hoursSummary(p.horas),
    distancia_m: p.distancia,
    lat: p.lat,
    lng: p.lng,
  };
}

/** Texto do ponto para copiar e para as mensagens: "Nome - Rua, Bairro, Cidade - UF, CEP 00000-000". */
export function pickupText(p: { nome: string; endereco: string; cep?: string }) {
  return `${p.nome} - ${p.endereco}${p.cep ? `, CEP ${p.cep}` : ""}`;
}
