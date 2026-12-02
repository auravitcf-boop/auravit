import { createFileRoute } from "@tanstack/react-router";

/*
 * Webhook da BrasPay (versão 2): https://auravit.site/api/public/test-route
 * (O editor do Lovable não cria nem renomeia arquivos, por isso o endereço ficou com este nome.)
 * Confere a assinatura X-Brascambio-Signature com o segredo BRASPAY_WEBHOOK_SECRET,
 * ignora aviso repetido e marca o pedido como pago no charge.paid.
 */

async function hmacHex(secret: string, data: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparação em tempo constante. */
function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

async function assinaturaValida(raw: Uint8Array, header: string | null, secret: string) {
  const partes: Record<string, string> = {};
  for (const p of String(header ?? "").split(",")) {
    const i = p.indexOf("=");
    if (i > 0) partes[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  }
  const t = Number(partes.t);
  if (!Number.isFinite(t) || !partes.v1) return false;
  if (Math.abs(Date.now() / 1000 - t) > 300) return false; // aviso antigo: recusa
  const prefixo = new TextEncoder().encode(`${partes.t}.`);
  const msg = new Uint8Array(new ArrayBuffer(prefixo.length + raw.length));
  msg.set(prefixo);
  msg.set(raw, prefixo.length);
  return iguais(await hmacHex(secret, msg), partes.v1.toLowerCase());
}

const resp = (status: number, txt = "ok") => new Response(txt, { status });

export const Route = createFileRoute("/api/public/test-route")({
  server: {
    handlers: {
      GET: () => new Response("Not found", { status: 404 }),
      POST: async ({ request }) => {
        const secret = process.env.BRASPAY_WEBHOOK_SECRET?.trim();
        if (!secret) return resp(503, "not configured");
        const raw = new Uint8Array(await request.arrayBuffer());
        if (!(await assinaturaValida(raw, request.headers.get("x-brascambio-signature"), secret)))
          return resp(401, "bad signature");
        let ev: any;
        try {
          ev = JSON.parse(new TextDecoder().decode(raw));
        } catch {
          return resp(400, "bad json");
        }
        const id = String(ev?.id ?? "").slice(0, 100);
        const type = String(ev?.type ?? "");
        const charge = ev?.data?.id ? String(ev.data.id) : null;
        if (!id || !type) return resp(200);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        // Grava o id do aviso antes de processar: repetido = já tratado.
        const { error: dup } = await db.from("braspay_webhook_events").insert({ id, type, braspay_id: charge });
        if (dup) {
          if (dup.code === "23505") return resp(200);
          console.error("webhook braspay gravar", dup.message);
          return resp(500, "db");
        }
        try {
          if (type === "charge.paid" && charge) {
            const { error } = await db.rpc("pix_mark_paid", {
              _braspay_id: charge,
              _paid_at: ev.data?.paidAt ?? new Date().toISOString(),
              _end_to_end: ev.data?.pix?.endToEndId ?? null,
            });
            if (error) throw error;
          } else if ((type === "charge.expired" || type === "charge.canceled") && charge) {
            const { error } = await db
              .from("pix_charges")
              .update({
                status: type === "charge.expired" ? "expired" : "canceled",
                updated_at: new Date().toISOString(),
              })
              .eq("braspay_id", charge)
              .in("status", ["pending", "creating"]);
            if (error) throw error;
          }
          return resp(200);
        } catch (e) {
          console.error("webhook braspay", (e as Error).message);
          // Libera o id para a BrasPay reenviar.
          await db.from("braspay_webhook_events").delete().eq("id", id);
          return resp(500, "erro");
        }
      },
    },
  },
});
