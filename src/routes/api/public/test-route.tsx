import { createFileRoute } from "@tanstack/react-router";
import { startPix, checkPix } from "@/lib/tracking.functions";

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

/*
 * Pix da extensão do WhatsApp: mesmo endereço, com o cabeçalho x-auravit-ext (token da extensão).
 * criar = Pix de um pedido · avulso = Pix com valor digitado, sem pedido · conferir = situação.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

async function pixAvulso(db: any, valor: number, idem: string) {
  const info = (c: any) => ({
    kind: "ok",
    chargeId: c.id,
    ...(c.short_code ? { shortCode: c.short_code } : {}),
    status: c.status === "paid" ? "paid" : "pending",
    copyPaste: c.copy_paste ?? "",
    expiresAt: c.expires_at ?? null,
    amount: Number(c.amount),
    code: "",
  });
  const falha = { kind: "erro", error: "Não foi possível gerar o Pix agora. Tente de novo em instantes." };
  const key = process.env.BRASPAY_API_KEY?.trim();
  if (!key) return falha;
  const { data: antiga } = await db.from("pix_charges").select("*").eq("idempotency_key", idem).maybeSingle();
  let linha = antiga;
  if (linha) {
    if (linha.origem !== "avulso" || Number(linha.amount) !== valor) return falha;
    if (linha.copy_paste && (linha.status === "pending" || linha.status === "paid")) return info(linha);
    if (linha.status !== "creating") return falha;
  } else {
    const { data, error } = await db
      .from("pix_charges")
      .insert({ origem: "avulso", amount: valor, idempotency_key: idem })
      .select("*")
      .single();
    if (error) throw error;
    linha = data;
  }
  const r = await fetch("https://api.braspay.com.py/api/v2/charges/pix", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      accept: "application/json",
      "content-type": "application/json",
      "idempotency-key": idem,
    },
    body: JSON.stringify({
      amount: { value: valor.toFixed(2), currency: "BRL" },
      externalReference: `AVULSO-${String(linha.id).slice(0, 8)}`,
      description: "Pix · Auravit",
      expiresInSeconds: 1800,
    }),
    signal: AbortSignal.timeout(9000),
  });
  const ch = (await r.json().catch(() => null)) as any;
  if (r.ok && ch?.id && ch?.pix?.copyPaste) {
    const upd = {
      braspay_id: String(ch.id),
      status: ch.status === "paid" ? "paid" : "pending",
      copy_paste: String(ch.pix.copyPaste),
      expires_at: ch.expiresAt ?? null,
      updated_at: new Date().toISOString(),
    };
    const { error } = await db.from("pix_charges").update(upd).eq("id", linha.id);
    if (error) throw error;
    return info({ ...linha, ...upd });
  }
  console.error("braspay avulso", r.status, ch?.code ?? "");
  if (r.status < 500 && r.status !== 429 && ch?.code !== "idempotency_key_in_progress")
    await db.from("pix_charges").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", linha.id);
  return falha;
}

async function pixExtensao(request: Request, token: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const { data: ok } = await db.rpc("wa_ext_pix_autorizar", { p_token: token });
  if (ok !== true) return json(401, { erro: "token inválido" });
  const b = (await request.json().catch(() => null)) as any;
  try {
    if (b?.acao === "criar" && UUID.test(String(b.pedido))) {
      const expected = Number(b.valor);
      return json(200, await startPix({ data: { orderId: b.pedido, ...(expected > 0 ? { expected } : {}) } }));
    }
    if (b?.acao === "conferir" && UUID.test(String(b.cobranca)))
      return json(200, await checkPix({ data: { chargeId: b.cobranca } }));
    if (b?.acao === "avulso" && UUID.test(String(b.idem))) {
      const valor = Math.round(Number(b.valor) * 100) / 100;
      if (!(valor >= 1 && valor <= 100000)) return json(400, { erro: "valor inválido" });
      return json(200, await pixAvulso(db, valor, b.idem));
    }
  } catch (e) {
    console.error("pix extensao", (e as Error).message);
    return json(500, { erro: "Não foi possível gerar o Pix agora." });
  }
  return json(400, { erro: "pedido inválido" });
}

const resp = (status: number, txt = "ok") => new Response(txt, { status });

export const Route = createFileRoute("/api/public/test-route")({
  server: {
    handlers: {
      GET: () => new Response("Not found", { status: 404 }),
      POST: async ({ request }) => {
        const tokenExt = request.headers.get("x-auravit-ext");
        if (tokenExt) return pixExtensao(request, tokenExt);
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
