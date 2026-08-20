import { useMemo } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { brl, digitsOnly, formatDate } from "@/utils/format";
import type { Client, Order } from "@/types";
import { StatusBadge } from "./DashboardTab";
import { followUpStatus, orderFollowUpAt } from "@/utils/followup";
import { useOrders } from "@/hooks/useDb";

export function ClientHistoryDialog({
  client, onClose,
}: {
  client: Client | null;
  onClose: () => void;
}) {
  const { data: orders = [] } = useOrders();

  const clientOrders = useMemo<Order[]>(() => {
    if (!client) return [];
    const wa = digitsOnly(client.whatsapp);
    return orders
      .filter((o) => o.clientId === client.id || digitsOnly(o.clientPhone) === wa)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, client]);

  const stats = useMemo(() => {
    const total = clientOrders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
    const first = clientOrders[clientOrders.length - 1]?.createdAt;
    const last = clientOrders[0]?.createdAt;
    const days = first && last && clientOrders.length > 1
      ? Math.max(1, Math.round((last - first) / (24 * 3600 * 1000))) : 0;
    const freq = days > 0 ? (clientOrders.length / (days / 30)).toFixed(1) : "—";
    return { total, count: clientOrders.length, freq };
  }, [clientOrders]);

  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-shell-content bg-background border border-border rounded-2xl shadow-2xl max-h-[92vh] max-w-2xl overflow-hidden p-0">
        <div className="flex max-h-[92vh] flex-col">
          <DialogHeader className="sticky top-0 z-10 border-b border-border/50 bg-background px-6 py-5 ">
            <DialogTitle className="text-xl font-bold text-foreground">{client?.name}</DialogTitle>
            <div className="mt-1 text-xs text-muted-foreground">WhatsApp {client?.whatsapp}</div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto bg-background px-6 py-8">
            <div className="mx-auto max-w-xl space-y-8">
              <div className="grid grid-cols-3 gap-4">
                <Stat label="Compras" value={String(stats.count)} />
                <Stat label="Total gasto" value={brl(stats.total)} />
                <Stat label="Freq./mês" value={stats.freq} />
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-border/50" />
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Histórico de compras</h4>
                  <div className="h-px flex-1 bg-border/50" />
                </div>

                {clientOrders.length === 0 ? (
                  <div className="bg-muted/5 p-12 text-center text-sm text-muted-foreground border-dashed border-border shadow-none rounded-xl">Nenhuma compra registrada.</div>
                ) : (
                  <ul className="space-y-3">
                    {clientOrders.map((o) => {
                      const fu = followUpStatus(o);
                      const fuAt = orderFollowUpAt(o);
                      return (
                        <li key={o.id} className="bg-card border border-border p-4 shadow-sm rounded-xl transition-all hover:border-primary/20">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="num text-sm font-bold text-foreground">{formatDate(o.createdAt)}</div>
                              <div className="text-[10px] text-muted-foreground/60 mt-0.5">
                                {o.items.length} {o.items.length === 1 ? "item" : "itens"}
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="num text-sm font-bold text-foreground">{brl(o.total)}</span>
                              <StatusBadge status={o.status} className="scale-90 origin-right rounded-lg" />
                            </div>
                          </div>
                          
                          <ul className="mt-4 space-y-1.5 border-t border-border/20 pt-4">
                            {o.items.map((it, idx) => (
                              <li key={it.id ?? idx} className="flex justify-between items-center text-[11px]">
                                <span className="text-muted-foreground">{it.quantity}× {it.name}</span>
                                <span className="num text-foreground">{brl((it.lineTotal ?? it.price * it.quantity))}</span>
                              </li>
                            ))}
                          </ul>

                          {fu && fuAt && (
                            <div className="mt-3 flex items-center gap-2 text-[10px] font-bold text-primary bg-primary/10 w-fit px-2.5 py-1 rounded-full border border-primary/20">
                              Follow-up {fu === "done" ? "concluído" : fu === "overdue" ? "atrasado" : fu === "due" ? "hoje" : "em"} · {formatDate(fuAt)}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card border border-border p-4 text-center shadow-sm rounded-xl">
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="num mt-1.5 text-lg font-bold text-foreground">{value}</div>
    </div>
  );
}
