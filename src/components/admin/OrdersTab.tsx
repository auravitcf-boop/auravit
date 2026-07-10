import { useMemo, useState } from "react";
import { ChevronDown, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";
import type { Order, OrderStatus } from "@/types";
import { brl, formatDate } from "@/utils/format";
import { StatusBadge } from "./DashboardTab";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const STATUSES: OrderStatus[] = ["pending", "confirmed", "completed", "cancelled"];
const LABEL: Record<OrderStatus, string> = {
  pending: "Pendente", confirmed: "Confirmado",
  completed: "Concluído", cancelled: "Cancelado",
};

export function OrdersTab() {
  const orders = useLocalValue("auravit:orders", storage.getOrders);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Order | null>(null);

  const filtered = useMemo(() => {
    return orders
      .filter((o) => (filter === "all" ? true : o.status === filter))
      .filter((o) =>
        !q.trim() ? true : `${o.clientName} ${o.clientPhone}`.toLowerCase().includes(q.toLowerCase()),
      );
  }, [orders, filter, q]);

  const setStatus = (id: string, status: OrderStatus) => {
    storage.setOrders(storage.getOrders().map((o) => (o.id === id ? { ...o, status } : o)));
    toast.success("Status atualizado");
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    storage.setOrders(storage.getOrders().filter((o) => o.id !== toDelete.id));
    toast.success("Pedido excluído");
    setToDelete(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar pedidos..." className="glass pl-9" />
        </div>
        <div className="flex gap-2">
          {(["all", ...STATUSES] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filter === s
                  ? "gradient-brand text-primary-foreground shadow"
                  : "glass hover:bg-white"
              }`}
            >
              {s === "all" ? "Todos" : LABEL[s]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center text-sm text-muted-foreground">
          Nenhum pedido encontrado.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((o) => {
            const open = expanded === o.id;
            return (
              <li key={o.id} className="glass overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center gap-4 p-4">
                  <button
                    onClick={() => setExpanded(open ? null : o.id)}
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    <div className="grid h-10 w-10 place-items-center rounded-full gradient-brand font-mono text-sm text-white">
                      {o.clientName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-medium">{o.clientName}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {formatDate(o.createdAt)} · {o.items.length} itens · {brl(o.total)}
                      </div>
                    </div>
                    <ChevronDown
                      className={`ml-auto h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>

                  <StatusBadge status={o.status} />

                  <Select value={o.status} onValueChange={(v) => setStatus(o.id, v as OrderStatus)}>
                    <SelectTrigger className="w-40 bg-white/80">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{LABEL[s]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <button
                    onClick={() => setToDelete(o)}
                    className="rounded-full p-2 text-muted-foreground hover:bg-red-50 hover:text-destructive"
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {open && (
                  <div className="border-t border-border/60 bg-white/50 p-4 animate-fade-in">
                    <div className="mb-2 text-xs text-muted-foreground">
                      Contato: <span className="font-mono">{o.clientPhone}</span>
                    </div>
                    <ul className="divide-y divide-border/60">
                      {o.items.map((it) => (
                        <li key={it.productId} className="flex items-center justify-between py-2 text-sm">
                          <span>
                            {it.quantity}× {it.name}
                          </span>
                          <span className="font-mono">{brl(it.price * it.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-sm">
                      <span className="font-medium">Total</span>
                      <span className="font-mono">{brl(o.total)}</span>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação é permanente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
