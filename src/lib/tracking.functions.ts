import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  normalizeOrderNumber,
  canHaveTracking,
  parseSpxPoints,
  fetchSpxEvents,
  eventKey,
  isDeliveredText,
  maskWhatsapp,
  type PickupSearch,
  type TrackResult,
} from "@/utils/tracking";

type TrackRow = { id: string; status: string; delivery_type: string; tracking_code: string | null };

/** Acha o pedido pelo número digitado (mesma regra da página). */
async function findOrder(number: string): Promise<TrackRow | null> {
  const n = normalizeOrderNumber(number);
  if (!n) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin.rpc("track_order_by_code", { _code: n });
  if (error) console.error("track rpc", error.message);
  return (row as TrackRow | null) ?? null;
}

/** Situação do aviso no WhatsApp deste pedido (null se a coluna ainda não existir ou não houver telefone). */
async function whatsappInfo(id: string): Promise<{ on: boolean; phone: string; ultimo: string | null } | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select("client_phone, whatsapp_rastreio, whatsapp_rastreio_ultimo")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const d = data as any;
  const phone = maskWhatsapp(String(d.client_phone ?? ""));
  if (!phone) return null;
  return { on: !!d.whatsapp_rastreio, phone, ultimo: d.whatsapp_rastreio_ultimo ?? null };
}

/**
 * Limite de buscas erradas por IP: sem ele dava para chutar códigos #AV e ver pedidos dos outros.
 * Conta só as buscas que não acham pedido; a contagem fica na memória do servidor (sem tabela nova),
 * então é um freio por instância, suficiente para barrar varredura em sequência.
 */
const ERROS_POR_IP = 12;
const JANELA_ERROS_MS = 10 * 60_000;
const errosPorIp = new Map<string, number[]>();
function ipDaRequisicao(): string {
  try {
    return getRequestHeader("cf-connecting-ip") || getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() || "sem-ip";
  } catch {
    return "sem-ip";
  }
}
function errosRecentes(ip: string): number[] {
  const agora = Date.now();
  const lista = (errosPorIp.get(ip) ?? []).filter((t) => agora - t < JANELA_ERROS_MS);
  errosPorIp.set(ip, lista);
  if (errosPorIp.size > 5000) errosPorIp.clear();
  return lista;
}
function bloqueado(ip: string): boolean {
  return errosRecentes(ip).length >= ERROS_POR_IP;
}
function anotarErro(ip: string) {
  errosRecentes(ip).push(Date.now());
}
/** Busca o pedido respeitando o limite de erros; null = não achou ou está bloqueado. */
async function findOrderLimitado(number: string): Promise<{ row: TrackRow | null; limited: boolean }> {
  const ip = ipDaRequisicao();
  if (bloqueado(ip)) return { row: null, limited: true };
  const row = await findOrder(number);
  if (!row) anotarErro(ip);
  return { row, limited: false };
}

const codeOf = (id: string) => `#AV${String(id).slice(0, 6).toUpperCase()}`;

export const trackOrder = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ number: z.string().max(40) }).parse(d))
  .handler(async ({ data }): Promise<TrackResult> => {
    const { row: r, limited } = await findOrderLimitado(data.number);
    if (!r) return limited ? { kind: "not_found", limited: true } : { kind: "not_found" };
    const code = codeOf(r.id);
    if (!canHaveTracking(r.delivery_type)) return { kind: "motoboy", code, status: r.status };
    const w = r.status === "cancelled" ? null : await whatsappInfo(r.id);
    const wa = w ? { on: w.on, phone: w.phone } : null;
    if (!r.tracking_code) return { kind: "no_tracking", code, status: r.status, wa };
    try {
      const { events, eta } = await fetchSpxEvents(String(r.tracking_code));
      if (!events.length) return { kind: "unavailable", code, status: r.status, wa };
      let status = r.status;
      if (r.status === "dispatched" && isDeliveredText(events[0].description)) {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { markDeliveredFromCarrier } = await import("@/lib/whatsapp.server");
          if (await markDeliveredFromCarrier(supabaseAdmin, r.id, eventKey(events[0]))) status = "delivered";
        } catch (e) {
          console.error("entregue transportadora", (e as Error).message);
        }
      }
      return {
        kind: "ok",
        code,
        current: events[0].description,
        events: events.slice(0, 40),
        eta,
        status,
        wa: isDeliveredText(events[0].description) ? null : wa,
      };
    } catch (e) {
      console.error("spx", (e as Error).message);
      return { kind: "unavailable", code, status: r.status, wa };
    }
  });

/** Liga ou desliga o aviso de cada novidade da entrega no WhatsApp da cliente. */
export const setTrackingWhatsapp = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ number: z.string().max(40), on: z.boolean() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean; on?: boolean; error?: string }> => {
    const { row: r, limited } = await findOrderLimitado(data.number);
    if (limited) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." };
    if (!r || !canHaveTracking(r.delivery_type) || r.status === "cancelled")
      return { ok: false, error: "Pedido não encontrado." };
    const w = await whatsappInfo(r.id);
    if (!w) return { ok: false, error: "Não foi possível ativar agora." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: Record<string, unknown> = { whatsapp_rastreio: data.on };
    // Ao ligar, guarda a novidade atual para avisar só as próximas.
    let atual: string | null = null;
    if (data.on && r.tracking_code) {
      try {
        const { events } = await fetchSpxEvents(String(r.tracking_code));
        if (events[0]) atual = eventKey(events[0]);
      } catch {
        /* sem rastreio agora: a primeira novidade será avisada */
      }
    }
    if (data.on) patch.whatsapp_rastreio_ultimo = atual ?? w.ultimo ?? "";
    const { error } = await supabaseAdmin
      .from("orders")
      .update(patch as any)
      .eq("id", r.id);
    if (error) {
      console.error("wa rastreio", error.message);
      return { ok: false, error: "Não foi possível salvar agora." };
    }
    // Confirmação no WhatsApp só na primeira vez que a cliente liga.
    if (data.on && w.ultimo === null) {
      try {
        const { sendViaExtension } = await import("@/lib/whatsapp.server");
        const { data: o } = await supabaseAdmin.from("orders").select("client_phone").eq("id", r.id).maybeSingle();
        const phone = String((o as any)?.client_phone ?? "");
        const code = codeOf(r.id);
        await sendViaExtension(
          null,
          phone,
          `✅ Pronto! Vamos avisar aqui cada novidade da entrega do pedido *${code}*.\n\nAcompanhe: auravit.site/r/${code.slice(1)}`,
          "pedido",
        );
      } catch (e) {
        console.error("wa confirmacao", (e as Error).message);
      }
    }
    return { ok: true, on: data.on };
  });
const UA = { accept: "application/json", "user-agent": "Mozilla/5.0 Auravit" };

/** Latitude e longitude do CEP (AwesomeAPI; se falhar, OpenStreetMap pela rua e cidade do ViaCEP). */
async function geocodeCep(cep: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const r = await fetch(`https://cep.awesomeapi.com.br/json/${cep}`, {
      headers: UA,
      signal: AbortSignal.timeout(6000),
    });
    if (r.ok) {
      const j = (await r.json()) as { lat?: string; lng?: string };
      const lat = Number(j.lat);
      const lng = Number(j.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0) return { lat, lng };
    }
  } catch (e) {
    console.error("geocode awesomeapi", (e as Error).message);
  }
  try {
    const v = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(6000) });
    const a = (await v.json()) as { erro?: boolean; logradouro?: string; localidade?: string; uf?: string };
    if (a.erro || !a.localidade) return null;
    const q = new URLSearchParams({
      city: a.localidade,
      state: a.uf ?? "",
      country: "Brasil",
      format: "json",
      limit: "1",
    });
    if (a.logradouro) q.set("street", a.logradouro);
    const n = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, {
      headers: { "user-agent": "Auravit/1.0 (auravit.site)", "accept-language": "pt-BR" },
      signal: AbortSignal.timeout(6000),
    });
    const [hit] = (await n.json()) as { lat: string; lon: string }[];
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  } catch (e) {
    console.error("geocode nominatim", (e as Error).message);
    return null;
  }
}

/** Chave do Google Maps (segredo GOOGLE_MAPS_KEY). Chave de navegador, limitada aos sites da Auravit no Google. */
export const pickupMapsKey = createServerFn({ method: "GET" }).handler(async () => ({
  key: process.env.GOOGLE_MAPS_KEY?.trim() || null,
}));

/** Endereço pelo OpenStreetMap; exato = só vale se achar a casa ou o prédio. */
async function geocodeAddress(endereco: string, exato = true): Promise<{ lat: number; lng: number } | null> {
  try {
    const q = new URLSearchParams({ q: endereco, countrycodes: "br", format: "json", limit: "1" });
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, {
      headers: { "user-agent": "Auravit/1.0 (auravit.site)", "accept-language": "pt-BR" },
      signal: AbortSignal.timeout(6000),
    });
    const [hit] = (await r.json()) as {
      lat: string;
      lon: string;
      type?: string;
      addresstype?: string;
      class?: string;
    }[];
    if (!hit || (exato && !/house|building/.test(`${hit.type} ${hit.addresstype} ${hit.class}`))) return null;
    return { lat: Number(hit.lat), lng: Number(hit.lon) };
  } catch (e) {
    console.error("geocode endereco", (e as Error).message);
    return null;
  }
}

/** Pontos de retirada da transportadora (SPX) perto de um CEP, endereço ou localização. */
export const nearbyPickupPoints = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        cep: z.string().max(12).optional(),
        endereco: z.string().max(200).optional(),
        lat: z.number().min(-34).max(6).optional(),
        lng: z.number().min(-75).max(-28).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<PickupSearch> => {
    let origem: { lat: number; lng: number } | null = null;
    if (data.lat !== undefined && data.lng !== undefined) origem = { lat: data.lat, lng: data.lng };
    else {
      const cep = (data.cep ?? "").replace(/\D/g, "");
      const endereco = (data.endereco ?? "").trim();
      if (endereco.length >= 5) origem = await geocodeAddress(endereco);
      if (!origem && cep.length === 8) origem = await geocodeCep(cep);
      // Sem CEP e sem achar a casa: vale a rua ou o bairro.
      if (!origem && endereco.length >= 5) origem = await geocodeAddress(endereco, false);
      if (!origem) return { kind: "cep_invalido" };
    }
    try {
      for (const radius of [4000, 10000]) {
        const q = new URLSearchParams({
          radius: String(radius),
          selected_radius: String(radius),
          latitude: String(origem.lat),
          longitude: String(origem.lng),
        });
        const res = await fetch(`https://spx.com.br/api/service-point/point/around/list?${q}`, {
          headers: UA,
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Error(`SPX ${res.status}`);
        // Os 10 mais perto; se no raio de 4 km houver menos, procura até 10 km.
        const pontos = parseSpxPoints(await res.json()).slice(0, 10);
        if (pontos.length >= 10 || radius === 10000) return { kind: "ok", origem, pontos };
      }
      return { kind: "ok", origem, pontos: [] };
    } catch (e) {
      console.error("spx pontos", (e as Error).message);
      return { kind: "indisponivel" };
    }
  });

/* ================= Pix automático (BrasPay) =================
 * Segredo BRASPAY_API_KEY (permissões cobranca.pix.criar, cobranca.consultar, cobranca.cancelar).
 * A confirmação principal chega pelo webhook (src/routes/api/public/test-route.tsx);
 * checkPix pergunta à BrasPay de vez em quando, para quem está com a tela do Pix aberta.
 */
const BRASPAY = "https://api.braspay.com.py";
/** Validade de todo QR Code Pix: 24 horas. */
const PIX_SEGUNDOS = 86400;
const ERRO_PIX = "Não foi possível gerar o Pix agora. Tente de novo em instantes.";

export type PixInfo =
  | {
      kind: "ok";
      chargeId: string;
      status: "pending" | "paid";
      copyPaste: string;
      expiresAt: string | null;
      amount: number;
      code: string;
      /** Código curto do link (auravit.site/pix/<código>). Falta só em Pix antigo. */
      shortCode?: string;
      /** Já recebido antes por Pix neste pedido (o QR cobra só o que falta). */
      jaPago?: number;
    }
  | { kind: "pago"; code: string }
  | { kind: "erro"; error: string; motivo?: "valor_diferente" | "sem_pedido" };

const dinheiro = (v: unknown) => Math.round(Number(v) * 100) / 100;

async function dbAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Tabelas da SQL 18 ainda não estão nos tipos gerados.
  return supabaseAdmin as any;
}

async function braspay(caminho: string, opt: { method: "GET" | "POST"; body?: unknown; idem?: string }) {
  const key = process.env.BRASPAY_API_KEY?.trim();
  if (!key) throw new Error("BRASPAY_API_KEY não configurada");
  const headers: Record<string, string> = { authorization: `Bearer ${key}`, accept: "application/json" };
  if (opt.body !== undefined) headers["content-type"] = "application/json";
  if (opt.idem) headers["idempotency-key"] = opt.idem;
  const r = await fetch(BRASPAY + caminho, {
    method: opt.method,
    headers,
    body: opt.body === undefined ? undefined : JSON.stringify(opt.body),
    signal: AbortSignal.timeout(9000),
  });
  const body = (await r.json().catch(() => null)) as any;
  return { status: r.status, body };
}

function pixInfo(c: any, code: string, jaPago = 0): PixInfo {
  return {
    ...(jaPago > 0 ? { jaPago: dinheiro(jaPago) } : {}),
    ...(c.short_code ? { shortCode: c.short_code } : {}),
    kind: "ok",
    chargeId: c.id,
    status: c.status === "paid" ? "paid" : "pending",
    copyPaste: c.copy_paste ?? "",
    expiresAt: c.expires_at ?? null,
    amount: dinheiro(c.amount),
    code,
  };
}

const ERRO_LIMITE = "Muitas tentativas de gerar Pix. Aguarde alguns minutos e tente de novo.";
/** Limites de cobranças novas em 10 minutos: por pedido e no site todo. */
const LIMITE_POR_PEDIDO = 6;
const LIMITE_GERAL = 60;

/** true = já foram criadas cobranças demais nos últimos 10 minutos (no pedido ou no site todo). */
async function muitasTentativas(db: any, orderId: string): Promise<boolean> {
  const desde = new Date(Date.now() - 10 * 60_000).toISOString();
  const [pedido, geral] = await Promise.all([
    db
      .from("pix_charges")
      .select("id", { count: "exact", head: true })
      .eq("order_id", orderId)
      .gte("created_at", desde),
    db.from("pix_charges").select("id", { count: "exact", head: true }).gte("created_at", desde),
  ]);
  if ((pedido.count ?? 0) >= LIMITE_POR_PEDIDO || (geral.count ?? 0) >= LIMITE_GERAL) {
    console.error("pix limite", orderId, pedido.count, geral.count);
    return true;
  }
  return false;
}

/** Soma dos Pix já pagos do pedido, na mesma parada da rota (ou fora da rota). */
async function pagoAntes(db: any, orderId: string, stopId: string | null, semId?: string): Promise<number> {
  let q = db.from("pix_charges").select("id, amount").eq("order_id", orderId).eq("status", "paid");
  q = stopId ? q.eq("stop_id", stopId) : q.is("stop_id", null);
  const { data } = await q;
  return dinheiro(
    (data ?? []).filter((x: any) => x.id !== semId).reduce((t: number, x: any) => t + Number(x.amount), 0),
  );
}

/** Pix pago, mas o pedido ainda não: quanto falta (0 = nada). */
async function faltaDoPedido(db: any, c: any): Promise<number> {
  if (!c.order_id) return 0;
  const { data: o } = await db.from("orders").select("total, payment_received").eq("id", c.order_id).maybeSingle();
  if (!o || o.payment_received) return 0;
  let devido = dinheiro(o.total);
  if (c.stop_id) {
    const { data: s } = await db.from("delivery_route_stops").select("amount").eq("id", c.stop_id).maybeSingle();
    if (s) devido = dinheiro(s.amount);
  }
  const falta = dinheiro(devido - (await pagoAntes(db, c.order_id, c.stop_id ?? null)));
  return falta > 0.009 ? falta : 0;
}

type PixAlvo = { orderId?: string; token?: string; stopId?: string; chargeId?: string; expected?: number };

/** Link do Pix (auravit.site/pix/<id>): mostra a cobrança que já existe, sem criar outra. */
async function abrirCobranca(db: any, id: string): Promise<PixInfo> {
  const { data: c } = await db.from("pix_charges").select("*").eq("id", id).maybeSingle();
  if (!c) return { kind: "erro", error: "Este Pix não existe.", motivo: "sem_pedido" };
  const code = c.order_id ? codeOf(c.order_id) : "";
  if (c.status === "paid") {
    // Pago a menos: abre o Pix do que falta no mesmo pedido.
    if ((await faltaDoPedido(db, c)) > 0) return iniciarPix({ orderId: c.order_id, stopId: c.stop_id ?? undefined });
    return { kind: "pago", code };
  }
  if (c.order_id) {
    const { data: o } = await db.from("orders").select("payment_received").eq("id", c.order_id).maybeSingle();
    if (o?.payment_received) return { kind: "pago", code };
  }
  if (c.status === "pending" && c.copy_paste) return pixInfo(c, code);
  // Vencido, cancelado ou com falha: a tela mostra "Este Pix expirou".
  return {
    ...(c.short_code ? { shortCode: c.short_code } : {}),
    kind: "ok",
    chargeId: c.id,
    status: "pending",
    copyPaste: "",
    expiresAt: new Date(Date.now() - 1000).toISOString(),
    amount: dinheiro(c.amount),
    code,
  };
}

/** O link do Pix aceita o id longo (links antigos) ou o código curto de 8 letras. */
export const PIX_LINK_RE = /^(?:[0-9a-f-]{36}|[A-Za-z0-9]{8})$/i;

export type PixLinkData = {
  /** Id da cobrança (o link pode ter vindo com o código curto). */
  chargeId: string;
  amount: number;
  /** Pix avulso (sem pedido): sem resumo e sem "Pedido #…". */
  avulso: boolean;
  pedido: {
    orderId: string;
    code: string;
    itens: { nome: string; qtd: number; formato: "unit" | "box"; valor: number }[];
    subtotal: number;
    desconto: number;
    frete: number;
    total: number;
  } | null;
};

/** Dados públicos do link do Pix: valor e, se for de pedido, o resumo. Sem nome nem telefone. null = não existe. */
export const pixLinkInfo = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().regex(PIX_LINK_RE) }).parse(d))
  .handler(async ({ data }): Promise<PixLinkData | null> => {
    const db = await dbAdmin();
    const campo = data.id.length === 8 ? "short_code" : "id";
    const { data: c } = await db.from("pix_charges").select("id, order_id, amount").eq(campo, data.id).maybeSingle();
    if (!c) return null;
    let pedido: PixLinkData["pedido"] = null;
    if (c.order_id) {
      const { data: o } = await db
        .from("orders")
        .select("id, subtotal, discount_amount, delivery_fee, total, order_items(name, quantity, variant, price)")
        .eq("id", c.order_id)
        .maybeSingle();
      if (o)
        pedido = {
          orderId: o.id,
          code: codeOf(o.id),
          itens: ((o.order_items as any[]) ?? []).map((it) => ({
            nome: String(it.name ?? "").replace(/\s*·\s*(Caixa|Ampola)\s*$/i, ""),
            qtd: Number(it.quantity ?? 1),
            formato: it.variant === "box" ? "box" : "unit",
            valor: dinheiro(Number(it.price ?? 0) * Number(it.quantity ?? 1)),
          })),
          subtotal: dinheiro(o.subtotal),
          desconto: dinheiro(o.discount_amount),
          frete: dinheiro(o.delivery_fee),
          total: dinheiro(o.total),
        };
    }
    return { chargeId: c.id, amount: dinheiro(c.amount), avulso: !c.order_id, pedido };
  });

/** Pergunta à BrasPay a situação da cobrança e grava (pago, vencido ou continua aguardando). */
async function atualizarCobranca(db: any, c: any): Promise<"pending" | "paid" | "parcial" | "expired"> {
  await db.from("pix_charges").update({ updated_at: new Date().toISOString() }).eq("id", c.id);
  const r = await braspay(`/api/v2/charges/${c.braspay_id}/refresh`, { method: "POST" });
  const ch = r.body;
  if (r.status === 200 && (ch?.refreshOutcome === "paid" || ch?.status === "paid")) {
    const { data: r, error } = await db.rpc("pix_mark_paid", {
      _braspay_id: c.braspay_id,
      _paid_at: ch.paidAt ?? new Date().toISOString(),
      _end_to_end: ch.pix?.endToEndId ?? null,
    });
    if (error) throw error;
    // Entrou menos que o devido (o pedido mudou depois do Pix): o pedido continua em aberto.
    return r?.a_menos ? "parcial" : "paid";
  }
  if (r.status === 200 && (ch?.refreshOutcome === "expired" || ch?.status === "expired")) {
    await db.from("pix_charges").update({ status: "expired" }).eq("id", c.id).eq("status", "pending");
    return "expired";
  }
  return "pending";
}

/**
 * Conferência automática (chamada a cada minuto): pergunta à BrasPay pelos Pix ainda aguardando
 * das últimas 48 h. Pega o pagamento mesmo com todas as telas do QR fechadas.
 */
export async function conferirPixPendentes(): Promise<{
  conferidos: number;
  pagos: number;
  parciais: number;
  vencidos: number;
}> {
  const db = await dbAdmin();
  const desde = new Date(Date.now() - 48 * 3600_000).toISOString();
  const parada = new Date(Date.now() - 50_000).toISOString();
  const { data } = await db
    .from("pix_charges")
    .select("*")
    .eq("status", "pending")
    .not("braspay_id", "is", null)
    .gte("created_at", desde)
    .lt("updated_at", parada)
    .order("updated_at", { ascending: true })
    .limit(20);
  const res = { conferidos: 0, pagos: 0, parciais: 0, vencidos: 0 };
  for (const c of data ?? []) {
    try {
      const st = await atualizarCobranca(db, c);
      res.conferidos++;
      if (st === "paid") res.pagos++;
      if (st === "parcial") res.parciais++;
      if (st === "expired") res.vencidos++;
    } catch (e) {
      console.error("pix conferir auto", (e as Error).message);
    }
  }
  return res;
}

async function iniciarPix(d: PixAlvo): Promise<PixInfo> {
  const db = await dbAdmin();
  if (d.chargeId) return abrirCobranca(db, d.chargeId);
  let origem: "site" | "link" | "rota" = d.token ? "link" : "site";
  let stopId: string | null = null;
  let valorParada: number | null = null;
  let orderId = d.orderId ?? null;

  if (d.stopId) {
    const { data: s } = await db
      .from("delivery_route_stops")
      .select("id, order_id, amount, prepaid")
      .eq("id", d.stopId)
      .maybeSingle();
    if (!s?.order_id) return { kind: "erro", error: "Esta entrega não está ligada a um pedido.", motivo: "sem_pedido" };
    origem = "rota";
    stopId = s.id;
    valorParada = dinheiro(s.amount);
    orderId = s.order_id;
  }

  let q = db.from("orders").select("id, total, status, payment_received, paid_amount");
  q = orderId ? q.eq("id", orderId) : q.eq("secure_token", d.token);
  const { data: o } = await q.maybeSingle();
  if (!o) return { kind: "erro", error: "Pedido não encontrado.", motivo: "sem_pedido" };
  const code = codeOf(o.id);
  if (o.payment_received) return { kind: "pago", code };
  if (o.status === "cancelled") return { kind: "erro", error: "Este pedido foi cancelado." };

  const devido = valorParada ?? dinheiro(o.total);
  // A tela mostra um valor; se o banco tiver outro, não cobra (ex.: frete ainda não gravado).
  if (d.expected !== undefined && Math.abs(dinheiro(d.expected) - devido) > 0.009)
    return { kind: "erro", error: "O valor do pedido mudou.", motivo: "valor_diferente" };
  // Já entrou um Pix a menos neste pedido: cobra só a diferença.
  // Fora da rota, conta também o que já estava registrado como pago (pedido pago que foi editado e ficou mais caro).
  const jaPago = Math.max(await pagoAntes(db, o.id, stopId), stopId ? 0 : dinheiro(o.paid_amount ?? 0));
  if (jaPago > 0 && devido - jaPago <= 0.009) return { kind: "pago", code };
  const valor = dinheiro(devido - jaPago);
  if (!(valor >= 1)) return { kind: "erro", error: "Valor inválido para Pix." };

  // Reaproveita a cobrança aberta do mesmo valor; as que não servem mais são canceladas.
  let sel = db
    .from("pix_charges")
    .select("*")
    .eq("order_id", o.id)
    .in("status", ["pending", "creating"])
    .order("created_at", { ascending: false });
  sel = stopId ? sel.eq("stop_id", stopId) : sel.is("stop_id", null);
  const { data: abertas } = await sel;
  let linha: any = null;
  const agora = Date.now();
  for (const c of abertas ?? []) {
    const mesmoValor = dinheiro(c.amount) === valor;
    const viva = c.status === "pending" && c.expires_at && new Date(c.expires_at).getTime() - agora > 120_000;
    const criando = c.status === "creating" && agora - new Date(c.created_at).getTime() < 10 * 60_000;
    if (!linha && mesmoValor && viva) return pixInfo(c, code, jaPago);
    if (!linha && mesmoValor && criando) {
      linha = c;
      continue;
    }
    // Antes de cancelar, confere se essa cobrança já foi paga (evita cobrar duas vezes).
    if (c.braspay_id && c.status === "pending") {
      const st = await atualizarCobranca(db, c).catch(() => "pending" as const);
      if (st === "paid") return { kind: "pago", code };
      // Essa cobrança caiu a menos agora: recomeça para cobrar só o que falta.
      if (st === "parcial") return iniciarPix(d);
      if (st === "expired") continue;
    }
    if (c.braspay_id && c.status === "pending")
      await braspay(`/api/v2/charges/${c.braspay_id}/cancel`, { method: "POST" }).catch(() => null);
    await db.from("pix_charges").update({ status: "canceled", updated_at: new Date().toISOString() }).eq("id", c.id);
  }

  if (!linha) {
    // Freio contra abuso: poucas cobranças novas por pedido e no site todo em 10 minutos.
    if (await muitasTentativas(db, o.id)) return { kind: "erro", error: ERRO_LIMITE };
    // A chave de idempotência nasce gravada com a cobrança, antes de chamar a BrasPay.
    const { data: nova, error } = await db
      .from("pix_charges")
      .insert({ order_id: o.id, stop_id: stopId, origem, amount: valor })
      .select("*")
      .single();
    if (error) throw error;
    linha = nova;
  }

  const r = await braspay("/api/v2/charges/pix", {
    method: "POST",
    idem: linha.idempotency_key,
    body: {
      amount: { value: valor.toFixed(2), currency: "BRL" },
      externalReference: `${code.replace("#", "")}-${String(linha.id).slice(0, 8)}`,
      description: `Pedido ${code} · Auravit`,
      expiresInSeconds: PIX_SEGUNDOS,
    },
  });
  const ch = r.body;
  if ((r.status === 200 || r.status === 201) && ch?.id && ch?.pix?.copyPaste) {
    const upd = {
      braspay_id: String(ch.id),
      status: ch.status === "paid" ? "paid" : "pending",
      copy_paste: String(ch.pix.copyPaste),
      expires_at: ch.expiresAt ?? null,
      updated_at: new Date().toISOString(),
    };
    await db.from("pix_charges").update(upd).eq("id", linha.id);
    return pixInfo({ ...linha, ...upd }, code, jaPago);
  }
  console.error("braspay criar", r.status, ch?.code ?? "", ch?.detail ?? ch?.title ?? "");
  // Falha passageira: a linha fica "creating" e a próxima tentativa repete com a mesma chave.
  const passageira = r.status >= 500 || r.status === 429 || ch?.code === "idempotency_key_in_progress";
  if (!passageira)
    await db.from("pix_charges").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", linha.id);
  return { kind: "erro", error: ERRO_PIX };
}

/** Cria (ou reaproveita) o Pix do pedido: checkout do site (orderId), link (token) ou rota do motoboy (stopId). */
export const startPix = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        orderId: z.string().uuid().optional(),
        token: z.string().min(8).max(100).optional(),
        stopId: z.string().uuid().optional(),
        chargeId: z.string().uuid().optional(),
        expected: z.number().min(0).max(1_000_000).optional(),
      })
      .refine((v) => !!(v.orderId || v.token || v.stopId || v.chargeId), "pedido")
      .parse(d),
  )
  .handler(async ({ data }): Promise<PixInfo> => {
    try {
      return await iniciarPix(data);
    } catch (e) {
      console.error("pix iniciar", (e as Error).message);
      return { kind: "erro", error: ERRO_PIX };
    }
  });

/** Situação do Pix para a tela aberta. Pergunta à BrasPay no máximo a cada 30 s por cobrança. */
export const checkPix = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ chargeId: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ status: "pending" | "paid" | "parcial" | "expired" }> => {
    try {
      const db = await dbAdmin();
      const { data: c } = await db.from("pix_charges").select("*").eq("id", data.chargeId).maybeSingle();
      if (!c) return { status: "expired" };
      if (c.status === "paid") return { status: (await faltaDoPedido(db, c)) > 0 ? "parcial" : "paid" };
      if (c.status === "expired" || c.status === "canceled" || c.status === "failed") return { status: "expired" };
      if (!c.braspay_id) return { status: "pending" };
      const agora = Date.now();
      if (agora - new Date(c.created_at).getTime() < 20_000 || agora - new Date(c.updated_at).getTime() < 30_000)
        return { status: "pending" };
      return { status: await atualizarCobranca(db, c) };
    } catch (e) {
      console.error("pix conferir", (e as Error).message);
      return { status: "pending" };
    }
  });

const tokenSchema = z.object({ token: z.string().min(8).max(100) });

/** Link do pedido: se o admin liberou "Pagar na entrega", a situação e se já está pago. */
export const linkPayOptions = createServerFn({ method: "GET" })
  .inputValidator((d) => tokenSchema.parse(d))
  .handler(
    async ({
      data,
    }): Promise<{
      payOnDelivery: boolean;
      paid: boolean;
      status: string;
      payMode: string | null;
      freeShipping: boolean;
    }> => {
      try {
        const db = await dbAdmin();
        const { data: o } = await db
          .from("orders")
          .select("allow_pay_on_delivery, payment_received, status, payment_mode, coupon_code")
          .eq("secure_token", data.token)
          .maybeSingle();
        // Frete grátis só existe com cupom desse tipo (no pedido, o código fica em maiúsculas).
        const { data: cup } = o?.coupon_code
          ? await db
              .from("coupons")
              .select("code")
              .eq("type", "free_shipping")
              .ilike("code", String(o.coupon_code).replace(/[%_\\]/g, "\\$&"))
              .maybeSingle()
          : { data: null };
        return {
          freeShipping: !!cup,
          payOnDelivery: !!o?.allow_pay_on_delivery,
          paid: !!o?.payment_received,
          status: o?.status ?? "",
          payMode: o?.payment_mode ?? null,
        };
      } catch {
        return { payOnDelivery: false, paid: false, status: "", payMode: null, freeShipping: false };
      }
    },
  );

/** Cliente escolheu "Pagar na entrega" no link (só vale se o admin liberou neste pedido). */
export const linkPayOnDelivery = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    try {
      const db = await dbAdmin();
      const { data: o } = await db
        .from("orders")
        .select("id, allow_pay_on_delivery, delivery_type, payment_received, status")
        .eq("secure_token", data.token)
        .maybeSingle();
      if (!o?.allow_pay_on_delivery || o.delivery_type !== "motoboy") return { ok: false };
      // Pedido pago, cancelado ou entregue não muda mais a forma de pagamento.
      if (o.payment_received || o.status === "cancelled" || o.status === "delivered") return { ok: false };
      const { error } = await db
        .from("orders")
        .update({ payment_mode: "entrega", payment_method: null })
        .eq("id", o.id);
      return { ok: !error };
    } catch {
      return { ok: false };
    }
  });
