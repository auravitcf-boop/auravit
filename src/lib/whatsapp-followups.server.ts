import { avisoExtensao, fillTemplate, normalizePhone } from "./whatsapp-message";

const DAY = 86_400_000;
const BOX = 180,
  AMP = 45,
  MAX_PER_RUN = 25,
  STALE_DAYS = 14;

/** Sends due repurchase follow-ups once each through the WhatsApp API and marks them done. */
export async function runDueFollowups(supabaseAdmin: any, s: any) {
  const now = Date.now();
  type Job = {
    ref: string;
    phone: string;
    name: string;
    itens: string;
    nota: string;
    done: () => PromiseLike<unknown>;
  };
  const jobs: Job[] = [];

  const { data: orders } = await supabaseAdmin
    .from("orders")
    .select("id, client_name, client_phone, created_at, status, order_items(name, quantity, variant)")
    .eq("follow_up_done", false)
    .neq("status", "cancelled")
    .neq("status", "waiting_client")
    .gte("created_at", new Date(now - (BOX * 6 + STALE_DAYS) * DAY).toISOString());
  for (const o of orders ?? []) {
    const items = (o as any).order_items as { name: string; quantity: number; variant: string }[];
    if (!items?.length) continue;
    const maxDays = Math.max(...items.map((it) => Math.max(1, it.quantity) * (it.variant === "unit" ? AMP : BOX)));
    const created = new Date(o.created_at).getTime();
    const at = created + Math.max(0, maxDays - 7) * DAY;
    const end = created + maxDays * DAY;
    if (now < at || now > end + STALE_DAYS * DAY) continue;
    jobs.push({
      ref: `o:${o.id}`,
      phone: o.client_phone ?? "",
      name: o.client_name ?? "",
      itens: items.map((it) => `${it.quantity}× ${it.name}`).join(", "),
      nota: "",
      done: () => supabaseAdmin.from("orders").update({ follow_up_done: true }).eq("id", o.id),
    });
  }
  const { data: customs } = await supabaseAdmin
    .from("custom_follow_ups")
    .select("id, client_name, client_phone, note, due_at")
    .eq("done", false)
    .lte("due_at", new Date(now).toISOString())
    .gte("due_at", new Date(now - STALE_DAYS * DAY).toISOString());
  for (const c of customs ?? []) {
    jobs.push({
      ref: `c:${c.id}`,
      phone: c.client_phone,
      name: c.client_name,
      itens: "",
      nota: c.note ?? "",
      done: () => supabaseAdmin.from("custom_follow_ups").update({ done: true }).eq("id", c.id),
    });
  }

  const { sendViaExtension } = await import("./whatsapp.server");
  let sent = 0,
    failed = 0;
  for (const j of jobs.slice(0, MAX_PER_RUN)) {
    const phone = normalizePhone(j.phone);
    if (!phone) continue;
    // Reserve once: the unique index on (kind, ref_id) blocks repeat sends.
    const { data: row, error } = await supabaseAdmin
      .from("whatsapp_messages_log")
      .insert({ kind: "auto_followup", ref_id: j.ref, phone })
      .select("id")
      .single();
    if (error || !row) continue;
    const msg = fillTemplate(s.msg_followup, {
      nome: j.name,
      primeiro_nome: j.name.split(" ")[0] || "",
      itens: j.itens,
      nota: j.nota,
    });
    // O texto que vale é o modelo "Follow-up" da extensão; a marca leva os dados.
    const marca = avisoExtensao({
      t: "followup",
      p: j.ref.startsWith("o:") ? j.ref.slice(2) : undefined,
      nome: j.name,
      itens: j.itens,
      nota: j.nota,
    });
    const r = await sendViaExtension(s, phone, marca + msg, "followup");
    await supabaseAdmin
      .from("whatsapp_messages_log")
      .update({ ok: r.ok, error: r.error ?? null })
      .eq("id", row.id);
    if (r.ok) {
      sent++;
      await j.done();
    } else {
      failed++;
      console.error("[wa-followups]", j.ref, r.error);
    }
  }
  return { sent, failed, pending: Math.max(0, jobs.length - MAX_PER_RUN) };
}

/** Today's date and hour in São Paulo. */
export function spNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, hour: Number(g("hour")) };
}

/** Claims today's run once (10h+ São Paulo) and processes follow-ups; returns null when not due. */
export async function runFollowupsOncePerDay(supabaseAdmin: any) {
  const { date, hour } = spNow();
  if (hour < 10) return null;
  const { data: s } = await supabaseAdmin.from("whatsapp_settings").select("*").eq("id", 1).single();
  if (!s?.enabled || !s.followups_auto || s.followups_last_run === date) return null;
  const { data: claimed } = await supabaseAdmin
    .from("whatsapp_settings")
    .update({ followups_last_run: date })
    .eq("id", 1)
    .or(`followups_last_run.is.null,followups_last_run.neq.${date}`)
    .select("id");
  if (!claimed?.length) return null;
  return runDueFollowups(supabaseAdmin, s);
}
