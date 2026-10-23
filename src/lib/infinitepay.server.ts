import { PUBLIC_SITE_URL } from "@/lib/public-url";
const buildPublicUrl = (p: string) => `${PUBLIC_SITE_URL}${p}`;

type Admin = any;

export async function getHandle(admin: Admin): Promise<string> {
  const { data } = await admin.from("app_settings").select("infinitepay_handle").eq("id", 1).maybeSingle();
  const h = String(data?.infinitepay_handle ?? "").trim().replace(/^\$/, "");
  if (!h) throw new Error("InfiniteTag não configurada em Configurações");
  return h;
}

export async function createLinkForOrder(admin: Admin, orderId: string): Promise<string> {
  const { data: o, error } = await admin
    .from("orders")
    .select("id,total,status,payment_status,client_name,client_phone,client_email,delivery_cep,delivery_street,delivery_number,delivery_neighborhood,delivery_complement")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !o) throw new Error("Pedido não encontrado");
  if (o.payment_status === "paid") throw new Error("Pedido já pago");
  if (o.status === "cancelled") throw new Error("Pedido cancelado");
  const cents = Math.round(Number(o.total) * 100);
  if (!(cents > 0)) throw new Error("Valor inválido");
  const handle = await getHandle(admin);
  const digits = String(o.client_phone ?? "").replace(/\D/g, "");
  const body: Record<string, unknown> = {
    handle,
    order_nsu: o.id,
    items: [{ quantity: 1, price: cents, description: `Pedido #${o.id.slice(0, 8).toUpperCase()} Auravit` }],
    redirect_url: buildPublicUrl("/pagamento"),
    webhook_url: buildPublicUrl("/api/public/infinitepay/webhook"),
    customer: {
      name: o.client_name || undefined,
      email: o.client_email || undefined,
      phone_number: digits ? `+${digits.length > 11 ? digits : "55" + digits}` : undefined,
    },
  };
  const res = await fetch("https://api.checkout.infinitepay.io/links", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json: any = await res.json().catch(() => ({}));
  const url = json?.url || json?.link || json?.checkout_url;
  if (!res.ok || !url) {
    console.error("InfinitePay link error", res.status, json);
    throw new Error("Não foi possível gerar o link de pagamento");
  }
  await admin.from("orders").update({ payment_mode: "online", payment_link: url }).eq("id", o.id);
  return url;
}

/** Confirma com a InfinitePay e marca o pedido como pago. Idempotente. */
export async function verifyAndMarkPaid(
  admin: Admin,
  p: { order_nsu: string; transaction_nsu?: string; slug?: string; receipt_url?: string },
): Promise<boolean> {
  const { data: o } = await admin.from("orders").select("id,status,payment_status,total").eq("id", p.order_nsu).maybeSingle();
  if (!o) return false;
  if (o.payment_status === "paid") return true;
  const handle = await getHandle(admin);
  const res = await fetch("https://api.checkout.infinitepay.io/payment_check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ handle, order_nsu: p.order_nsu, transaction_nsu: p.transaction_nsu, slug: p.slug }),
  });
  const c: any = await res.json().catch(() => ({}));
  if (!c?.paid) return false;
  if (Number(c.amount) < Math.round(Number(o.total) * 100)) return false;
  const method = c.capture_method === "pix" ? "pix" : "cartao";
  await admin.from("orders").update({
    payment_status: "paid",
    payment_mode: "online",
    payment_received: true,
    paid_at: new Date().toISOString(),
    transaction_nsu: p.transaction_nsu ?? null,
    paid_amount: Number(c.paid_amount ?? c.amount) / 100,
    receipt_url: p.receipt_url ?? null,
    payment_method: method,
    installments: method === "cartao" ? Number(c.installments ?? 1) : null,
    ...(o.status === "pending" || o.status === "waiting_client" ? { status: "confirmed" } : {}),
  }).eq("id", o.id);
  await admin.from("delivery_route_stops").update({ payment_method: "online" }).eq("order_id", o.id);
  return true;
}
