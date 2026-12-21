/**
 * Regras extras dos cupons: validade, usos por cliente e "só na 1ª compra".
 *
 * A tabela coupons não tem essas colunas e o esquema do banco não pode mudar, então as regras
 * ficam num JSON no mesmo armazenamento das fotos de produto (mesma técnica das marcas):
 * o armazenamento deixa criar arquivos, mas não substituir; cada gravação cria
 * config/coupon-rules/<n>.json com o mapa inteiro e a leitura usa o de maior número.
 *
 * Por isso essas regras são conferidas no checkout, e não no banco.
 */
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "product-images";
const pathOf = (n: number) => `config/coupon-rules/${n}.json`;

export type CouponExtraRules = {
  /** Primeiro dia em que o cupom vale (AAAA-MM-DD, horário de Brasília). */
  startsOn?: string | null;
  /** Último dia em que o cupom vale (AAAA-MM-DD, inclusive). */
  endsOn?: string | null;
  /** Quantas vezes cada cliente pode usar; vazio = sem limite. */
  perClient?: number | null;
  /** Só vale para quem ainda não fez nenhum pedido. */
  firstPurchase?: boolean;
};
export type CouponRulesMap = Record<string, CouponExtraRules>;

async function fetchMap(n: number): Promise<CouponRulesMap | null> {
  try {
    const url = supabase.storage.from(BUCKET).getPublicUrl(pathOf(n)).data.publicUrl;
    const res = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === "object" ? (data as CouponRulesMap) : null;
  } catch {
    return null;
  }
}

/** Maior número de arquivo que existe (0 = nenhum), buscando em saltos e depois ao meio. */
async function latest(): Promise<{ n: number; map: CouponRulesMap }> {
  let map = await fetchMap(1);
  if (!map) return { n: 0, map: {} };
  let lo = 1;
  let hi = 2;
  for (;;) {
    const m = await fetchMap(hi);
    if (!m) break;
    lo = hi;
    map = m;
    hi *= 2;
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const m = await fetchMap(mid);
    if (m) {
      lo = mid;
      map = m;
    } else hi = mid;
  }
  return { n: lo, map };
}

export async function readCouponRules(): Promise<CouponRulesMap> {
  return (await latest()).map;
}

/** Regras de um código (maiúsculas); objeto vazio quando não há regra extra. */
export async function couponRulesFor(code: string): Promise<CouponExtraRules> {
  return (await readCouponRules())[code.trim().toUpperCase()] ?? {};
}

/** Grava (ou apaga, com `null`) as regras de um cupom. */
export async function saveCouponRules(code: string, rules: CouponExtraRules | null) {
  const key = code.trim().toUpperCase();
  const cur = await latest();
  const map = { ...cur.map };
  const empty = !rules || (!rules.startsOn && !rules.endsOn && !rules.perClient && !rules.firstPurchase);
  if (empty) {
    if (!(key in map)) return;
    delete map[key];
  } else map[key] = rules;
  const bucket = supabase.storage.from(BUCKET);
  const body = JSON.stringify(map);
  // Se outra gravação pegou o mesmo número, tenta os seguintes.
  for (let n = cur.n + 1; n <= cur.n + 5; n++) {
    const { error } = await bucket.upload(pathOf(n), new Blob([body], { type: "application/json" }), {
      contentType: "application/json",
      cacheControl: "0",
    });
    if (!error) return;
    if (!/exist|duplicate/i.test(error.message)) throw error;
  }
  throw new Error("Não foi possível salvar a validade do cupom. Tente de novo.");
}

/** Hoje em Brasília, no formato AAAA-MM-DD. */
export function todaySaoPaulo(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

/** "2027-01-31" -> "31/01/2027" */
export const brDate = (d?: string | null) => (d ? d.split("-").reverse().join("/") : "");

/**
 * Confere validade, usos por cliente e 1ª compra. Devolve a mensagem para o cliente ou null.
 * `history` são os pedidos anteriores do cliente (sem os cancelados).
 */
export function couponExtraBlock(
  rules: CouponExtraRules,
  code: string,
  history: { couponCode: string | null }[],
  today = todaySaoPaulo(),
): string | null {
  if (rules.startsOn && today < rules.startsOn) return `Este cupom começa a valer em ${brDate(rules.startsOn)}.`;
  if (rules.endsOn && today > rules.endsOn) return `Este cupom venceu em ${brDate(rules.endsOn)}.`;
  if (rules.firstPurchase && history.length > 0) return "Este cupom vale só na primeira compra.";
  const per = rules.perClient ?? 0;
  if (per > 0) {
    const used = history.filter((o) => (o.couponCode ?? "").toUpperCase() === code.toUpperCase()).length;
    if (used >= per) return per === 1 ? "Você já usou este cupom." : `Você já usou este cupom ${per} vezes.`;
  }
  return null;
}

/** Pedidos anteriores do cliente logado (só o que a regra precisa). Sem login: lista vazia. */
export async function myCouponHistory(): Promise<{ couponCode: string | null }[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data: client } = await (supabase as any).from("clients").select("id").eq("user_id", user.id).maybeSingle();
  if (!client?.id) return [];
  const { data, error } = await (supabase as any)
    .from("orders")
    .select("coupon_code, status")
    .eq("client_id", client.id);
  if (error) throw error;
  return ((data ?? []) as { coupon_code: string | null; status: string }[])
    .filter((o) => o.status !== "cancelled")
    .map((o) => ({ couponCode: o.coupon_code }));
}

/** Etiquetas curtas para o cartão do cupom no painel. */
export function couponRuleTags(r: CouponExtraRules | undefined, today = todaySaoPaulo()): string[] {
  if (!r) return [];
  const tags: string[] = [];
  if (r.endsOn && today > r.endsOn) tags.push(`venceu ${brDate(r.endsOn).slice(0, 5)}`);
  else if (r.startsOn && today < r.startsOn) tags.push(`começa ${brDate(r.startsOn).slice(0, 5)}`);
  else if (r.endsOn) tags.push(`até ${brDate(r.endsOn).slice(0, 5)}`);
  if (r.perClient) tags.push(r.perClient === 1 ? "1 por cliente" : `${r.perClient} por cliente`);
  if (r.firstPurchase) tags.push("só 1ª compra");
  return tags;
}
