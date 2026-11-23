import { createServerFn } from "@tanstack/react-start";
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

const codeOf = (id: string) => `#AV${String(id).slice(0, 6).toUpperCase()}`;

export const trackOrder = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ number: z.string().max(40) }).parse(d))
  .handler(async ({ data }): Promise<TrackResult> => {
    const r = await findOrder(data.number);
    if (!r) return { kind: "not_found" };
    const code = codeOf(r.id);
    if (!canHaveTracking(r.delivery_type)) return { kind: "motoboy", code, status: r.status };
    const w = r.status === "cancelled" ? null : await whatsappInfo(r.id);
    const wa = w ? { on: w.on, phone: w.phone } : null;
    if (!r.tracking_code) return { kind: "no_tracking", code, status: r.status, wa };
    try {
      const { events, eta } = await fetchSpxEvents(String(r.tracking_code));
      if (!events.length) return { kind: "unavailable", code, wa };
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
      return { kind: "unavailable", code, wa };
    }
  });

/** Liga ou desliga o aviso de cada novidade da entrega no WhatsApp da cliente. */
export const setTrackingWhatsapp = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ number: z.string().max(40), on: z.boolean() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean; on?: boolean; error?: string }> => {
    const r = await findOrder(data.number);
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
