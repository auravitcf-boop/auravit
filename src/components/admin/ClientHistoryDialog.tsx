import { useMemo } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";
import { brl, digitsOnly, formatDate } from "@/utils/format";
import type { Client, Order } from "@/types";
import { StatusBadge } from "./DashboardTab";
import { followUpStatus, orderFollowUpAt } from "@/utils/followup";

export function ClientHistoryDialog({
  client,
  onClose,
}: {
  client: Client | null;
  onClose: () => void;
}) {
  const orders = useLocalValue("auravit:orders", storage.getOrders);

  const clientOrders = useMemo<Order[]>(() => {
    if (!client) return [];
    const wa = digitsOnly(client.whatsapp);
    return orders
      .filter(
        (o) =>
          o.clientId === client.id || digitsOnly(o.clientPhone) === wa,
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, client]);

  const stats = useMemo(() => {
    const total = clientOrders
      .filter((o) => o.status !== "cancelled")
      .reduce((s, o) => s + o.total, 0);
    const first = clientOrders[clientOrders.length - 1]?.createdAt;
    const last = clientOrders[0]?.createdAt;
    const days = first && last && clientOrders.length > 1
      ? Math.max(1, Math.round((last - first) / (24 * 3600 * 1000)))
      : 0;
    const freq = days > 0 ? (clientOrders.length / (days / 30)).toFixed(1) : "—";
    return { total, count: clientOrders.length, freq };
  }, [clientOrders]);

  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="glass-strong max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {client?.name}
          </DialogTitle>
          <p className="font-mono text-xs text-muted-foreground">
            WhatsApp {client?.whatsapp}
          </p>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <Stat label="Compras" value={String(stats.count)} />
          <Stat label="Total gasto" value={brl(stats.total)} />
          <Stat label="Freq./mês" value={stats.freq} />
        </div>

        <div className="mt-4">
          <h4 className="mb-2 text-sm font-medium">Histórico de compras</h4>
          {clientOrders.length === 0 ? (
            <div className="glass rounded-2xl p-8 text-center text-sm text-muted-foreground">
              Nenhuma compra registrada.
            </div>
          ) : (
            <ul className="space-y-2">
              {clientOrders.map((o) => {
                const fu = followUpStatus(o);
                const fuAt = orderFollowUpAt(o);
                return (
                  <li key={o.id} className="glass rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">
                          {formatDate(o.createdAt)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {o.items.length} {o.items.length === 1 ? "item" : "itens"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm">{brl(o.total)}</span>
                        <StatusBadge status={o.status} />
                      </div>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {o.items.map((it) => (
                        <li key={it.productId} className="flex justify-between">
                          <span>{it.quantity}× {it.name}</span>
                          <span className="font-mono">{brl(it.price * it.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                    {fu && fuAt && (
                      <div className="mt-2 rounded-xl bg-secondary/60 px-3 py-2 text-[11px] text-primary">
                        Follow-up {fu === "done" ? "concluído" : fu === "overdue" ? "atrasado" : fu === "due" ? "hoje" : "em"} · {formatDate(fuAt)}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-2xl p-3 text-center">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 font-mono text-lg font-semibold">{value}</div>
    </div>
  );
}
