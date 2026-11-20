import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  normalizeOrderNumber,
  canHaveTracking,
  parseSpx,
  parseSpxPoints,
  type PickupSearch,
  type TrackResult,
} from "@/utils/tracking";

export const trackOrder = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ number: z.string().max(40) }).parse(d))
  .handler(async ({ data }): Promise<TrackResult> => {
    const n = normalizeOrderNumber(data.number);
    if (!n) return { kind: "not_found" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("track_order_by_code", { _code: n });
    if (error) console.error("track rpc", error.message);
    const r = row as any;
    if (!r) return { kind: "not_found" };
    const code = `#AV${String(r.id).slice(0, 6).toUpperCase()}`;
    if (!canHaveTracking(r.delivery_type)) return { kind: "motoboy", code, status: r.status };
    if (!r.tracking_code) return { kind: "no_tracking", code, status: r.status };
    try {
      const res = await fetch(
        `https://spx.com.br/shipment/order/open/order/get_order_info?spx_tn=${encodeURIComponent(String(r.tracking_code).trim())}&language_code=pt`,
        {
          headers: { accept: "application/json", "user-agent": "Mozilla/5.0 Auravit" },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!res.ok) throw new Error(`SPX ${res.status}`);
      const json = await res.json();
      const { events, eta } = parseSpx(json);
      if (!events.length) return { kind: "unavailable", code };
      return { kind: "ok", code, current: events[0].description, events: events.slice(0, 40), eta };
    } catch (e) {
      console.error("spx", (e as Error).message);
      return { kind: "unavailable", code };
    }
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

/** Pontos de retirada da transportadora (SPX) perto de um CEP ou de uma localização. */
export const nearbyPickupPoints = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        cep: z.string().max(12).optional(),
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
      if (cep.length !== 8) return { kind: "cep_invalido" };
      origem = await geocodeCep(cep);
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
        const pontos = parseSpxPoints(await res.json()).slice(0, 30);
        if (pontos.length >= 3 || radius === 10000) return { kind: "ok", origem, pontos };
      }
      return { kind: "ok", origem, pontos: [] };
    } catch (e) {
      console.error("spx pontos", (e as Error).message);
      return { kind: "indisponivel" };
    }
  });
