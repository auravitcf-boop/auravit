import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { normalizeOrderNumber, canHaveTracking, parseSpx, type TrackResult } from "@/utils/tracking";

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
        { headers: { accept: "application/json", "user-agent": "Mozilla/5.0 Auravit" }, signal: AbortSignal.timeout(8000) },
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
