export type HistoryMessageState = "sent" | "failed" | "queued" | "pending" | "unrecorded";
export const HISTORY_MESSAGE_LABEL: Record<HistoryMessageState, string> = {
  sent: "Enviada", failed: "Falhou", queued: "Na fila", pending: "Pendente", unrecorded: "Sem registro",
};
export type HistoryEvent = {
  id: string; status: string; source: string; eventType: string;
  actor: string | null; createdAt: string; messageState: HistoryMessageState;
};
export function historyOrigin(source: string): string {
  return ({ admin: "Admin", client: "Cliente", route: "Motoboy", carrier: "Rastreio" } as Record<string, string>)[source] ?? "Origem não registrada";
}