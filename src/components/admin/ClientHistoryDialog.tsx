import { useMemo, useState } from "react";
import { BarChart3, CalendarDays, MessageCircle, Package, Pencil, Phone, ReceiptText, ShoppingCart } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { brl, digitsOnly, formatDate, maskPhone } from "@/utils/format";
import type { Client, Order } from "@/types";
import { StatusBadge } from "./DashboardTab";
import { followUpStatus, orderFollowUpAt } from "@/utils/followup";
import { useOrders } from "@/hooks/useDb";

const initials = (n: string) =>
  n.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

export function ClientHistoryDialog({
  client, onClose, onEdit,
}: {
  client: Client | null;
  onClose: () => void;
  onEdit?: (c: Client) => void;
}) {
  const { data: orders = [] } = useOrders();
  const [order, setOrder] = useState<"desc" | "asc">("desc");

  const clientOrders = useMemo<Order[]>(() => {
    if (!client) return [];
    const wa = digitsOnly(client.whatsapp);
    return orders
      .filter((o) => o.clientId === client.id || (wa && digitsOnly(o.clientPhone) === wa))
      .sort((a, b) => (order === "desc" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
  }, [orders, client, order]);

  const stats = useMemo(() => {
    const valid = clientOrders.filter((o) => o.status !== "cancelled");
    const total = valid.reduce((s, o) => s + o.total, 0);
    const times = clientOrders.map((o) => o.createdAt);
    const first = Math.min(...times), last = Math.max(...times);
    const days = clientOrders.length > 1 ? Math.max(1, Math.round((last - first) / 86400000)) : 0;
    const freq = days > 0 ? (clientOrders.length / (days / 30)).toFixed(1) : "—";
    return { total, count: clientOrders.length, freq };
  }, [clientOrders]);

  const wa = client ? digitsOnly(client.whatsapp) : "";

  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-shell-content max-h-[92svh] max-w-3xl overflow-y-auto rounded-3xl border border-border bg-card p-6 sm:p-8">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl font-bold text-foreground">Perfil do cliente</DialogTitle>
          <DialogDescription>Informações, histórico de compras e acompanhamento</DialogDescription>
        </DialogHeader>

        {client && (
          <div className="space-y-6">
            {/* Faixa azul */}
            <div className="relative overflow-hidden rounded-2xl border border-primary/40 bg-gradient-to-r from-primary/35 via-primary/15 to-primary/5 p-5 sm:p-6">
              <div className="promo-grain pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-40" aria-hidden />
              <div className="relative flex flex-wrap items-center gap-5">
                <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
                  {initials(client.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xl font-bold text-foreground sm:text-2xl">{client.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="h-4 w-4 text-primary" />
                    <span className="num">{maskPhone(client.whatsapp)}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {wa && (
                    <Button asChild className="h-11 gap-2 rounded-xl px-5 font-semibold">
                      <a href={`https://wa.me/55${wa}`} target="_blank" rel="noreferrer">
                        <MessageCircle className="h-4 w-4" /> WhatsApp
                      </a>
                    </Button>
                  )}
                  {onEdit && (
                    <Button variant="outline" onClick={() => onEdit(client)} className="h-11 gap-2 rounded-xl border-primary/40 bg-card/40 px-5 font-semibold">
                      <Pencil className="h-4 w-4" /> Editar
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Stat icon={ShoppingCart} label="Compras" value={String(stats.count)} />
              <Stat icon={ReceiptText} label="Total gasto" value={brl(stats.total)} />
              <Stat icon={BarChart3} label="Freq. / mês" value={stats.freq} />
            </div>

            <div className="h-px bg-border" />

            {/* Histórico */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-foreground">Histórico de compras</h3>
              <select
                value={order}
                onChange={(e) => setOrder(e.target.value as "desc" | "asc")}
                aria-label="Ordenar histórico"
                className="h-10 rounded-xl border border-border bg-secondary/40 px-3 text-sm text-foreground"
              >
                <option value="desc">Mais recentes primeiro</option>
                <option value="asc">Mais antigos primeiro</option>
              </select>
            </div>

            {clientOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Nenhuma compra registrada.</div>
            ) : (
              <ol className="relative space-y-4">
                {clientOrders.map((o, idx) => {
                  const fu = followUpStatus(o);
                  const fuAt = orderFollowUpAt(o);
                  const d = new Date(o.createdAt);
                  return (
                    <li key={o.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 sm:grid-cols-[150px_minmax(0,1fr)]">
                      <div className="relative flex gap-3 pl-1">
                        <div className="flex flex-col items-center">
                          <span className="mt-1 grid h-5 w-5 place-items-center rounded-full border-2 border-primary">
                            <span className="h-2 w-2 rounded-full bg-primary" />
                          </span>
                          {idx < clientOrders.length - 1 && <span className="mt-1 w-px flex-1 bg-primary/40" />}
                        </div>
                        <div className="hidden sm:block">
                          <div className="num text-sm font-bold text-foreground">{d.toLocaleDateString("pt-BR")}</div>
                          <div className="num text-xs text-muted-foreground">{d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-border bg-secondary/20 p-4 sm:p-5">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground">
                          <Package className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="num text-xs text-muted-foreground sm:hidden">{d.toLocaleDateString("pt-BR")} · {d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
                          {o.items.map((it, i) => (
                            <div key={it.id ?? i} className="text-sm font-semibold text-foreground">
                              {it.quantity} × {it.name}{it.variant === "unit" ? " · Ampola" : it.variant === "box" ? " · Caixa" : ""}
                            </div>
                          ))}
                          {fu && fuAt && (
                            <span className="mt-2 inline-flex items-center gap-2 rounded-xl bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary">
                              <CalendarDays className="h-3.5 w-3.5" />
                              Follow-up {fu === "done" ? "concluído" : fu === "overdue" ? "atrasado" : fu === "due" ? "próximo" : "em"} {formatDate(fuAt)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className="num text-base font-bold text-foreground">{brl(o.total)}</span>
                          <StatusBadge status={o.status} className="rounded-full" />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof ShoppingCart; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-secondary/20 p-5">
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="num mt-0.5 truncate text-2xl font-bold text-foreground">{value}</div>
      </div>
    </div>
  );
}
