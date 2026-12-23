import { supabase } from "@/integrations/supabase/client";

/** Mensagem de status na fila, ainda dentro do tempo de segurar. */
export type HeldNotice = { id: number; nome: string | null; falta_ms: number };

const EVENT = "auravit:status-mudou";

/** Chamado depois de mudar o status: o sino do painel procura a mensagem que vai sair. */
export function announceStatusChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function onStatusChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}

export async function listHeldNotices(): Promise<HeldNotice[]> {
  const { data, error } = await (supabase as any).rpc("wa_avisos_em_espera");
  if (error) throw error;
  return (data ?? []) as HeldNotice[];
}

/** Segura (skip) ou devolve as mensagens. Volta quantas mudaram. */
export async function holdNotices(ids: number[], skip: boolean): Promise<number> {
  const { data, error } = await (supabase as any).rpc("wa_aviso_segurar", { p_ids: ids, p_nao: skip });
  if (error) throw error;
  return Number(data ?? 0);
}

/** "Maria", ou "os 3 clientes" quando vários pedidos mudaram juntos. */
export function noticeTarget(list: Pick<HeldNotice, "nome">[]): string {
  if (list.length > 1) return `os ${list.length} clientes`;
  const first = (list[0]?.nome ?? "").trim().split(/\s+/)[0];
  return first ? first[0].toLocaleUpperCase("pt-BR") + first.slice(1).toLocaleLowerCase("pt-BR") : "o cliente";
}
