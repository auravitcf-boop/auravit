import type { Order, OrderItem } from "@/types";

const DAY = 24 * 60 * 60 * 1000;

/**
 * Retorna a data (ms) em que a equipe deve entrar em contato com o cliente
 * para oferecer nova compra, considerando o item de maior duração no pedido.
 * Alerta uma semana antes do término do tratamento.
 */
export function orderFollowUpAt(order: Order): number | null {
  const durations = order.items.map(itemDurationDays).filter((n) => n > 0);
  if (durations.length === 0) return null;
  const maxDays = Math.max(...durations);
  const alertDays = Math.max(0, maxDays - 7); // 1 semana antes do fim
  return order.createdAt + alertDays * DAY;
}

/** Duração máxima: caixa = 6 meses (180 dias), ampola = 1 mês e meio (45 dias), por unidade comprada. */
export const BOX_DURATION_DAYS = 180;
export const AMPOULE_DURATION_DAYS = 45;

export function itemDurationDays(it: OrderItem): number {
  const qty = Math.max(1, it.quantity ?? 1);
  const perUnit = it.variant === "unit" ? AMPOULE_DURATION_DAYS : BOX_DURATION_DAYS;
  return qty * perUnit;
}

export function itemEndsAt(order: Order, it: OrderItem): number {
  return order.createdAt + itemDurationDays(it) * DAY;
}

export type FollowUpStatus = "upcoming" | "due" | "overdue" | "done";

export function followUpStatus(order: Order, now = Date.now()): FollowUpStatus | null {
  if (order.status === "cancelled") return null;
  const at = orderFollowUpAt(order);
  if (at == null) return null;
  if (order.followUpDone) return "done";
  const end = order.createdAt + Math.max(...order.items.map(itemDurationDays)) * DAY;
  if (now >= end) return "overdue";
  if (now >= at) return "due";
  return "upcoming";
}

export function daysUntil(ts: number, now = Date.now()) {
  return Math.round((ts - now) / DAY);
}
