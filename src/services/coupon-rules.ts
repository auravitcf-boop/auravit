/**
 * Regras extras dos cupons: validade, usos por cliente e "só na 1ª compra".
 * Ficam na tabela coupons e quem decide é o banco (enforce_coupon_rules), na criação do pedido.
 * A conferência daqui serve para avisar o cliente antes de finalizar.
 */
import { supabase } from "@/integrations/supabase/client";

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
