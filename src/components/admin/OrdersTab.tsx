import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, History, MessageSquareText, Pencil, Percent, Plus, Search, Trash2, X, Package, UserPlus, Minus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";


import type { DiscountType, Order, OrderItem, OrderStatus, Product } from "@/types";
import { computeLineTotal, computeOrderProfit, computeOrderTotals, hasAmpouleVariant, ORDER_STATUS_LABEL } from "@/types";
import { brl, digitsOnly, formatDate, maskPhone } from "@/utils/format";
import { StatusBadge } from "./DashboardTab";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  useOrders, useOrderMutations, useProducts, useClients, useClientMutations,
} from "@/hooks/useDb";
import { OrderMessageDialog } from "./OrderMessageDialog";

const STATUSES: OrderStatus[] = [
  "pending", "confirmed", "delivering", "delivered", "cancelled",
];
const LABEL = ORDER_STATUS_LABEL;

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDateInput(s: string, fallback: Date): number {
  if (!s) return fallback.getTime();
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return fallback.getTime();
  const now = new Date();
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).getTime();
}

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#f1f3f5]">{title}</h3>
        {description && <p className="mt-1 text-xs text-[#8b9198]">{description}</p>}
        <div className="mt-4 h-px bg-white/10" />
      </div>
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
}


function formatDeliveryLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}




export function OrdersTab() {
  const { data: orders = [] } = useOrders();
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { setStatus, remove, create, update, setDiscount } = useOrderMutations();
  const { upsert: upsertClient } = useClientMutations();

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Order | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [messageFor, setMessageFor] = useState<Order | null>(null);
  const [historyFor, setHistoryFor] = useState<Order | null>(null);


  const filtered = useMemo(() => {
    return orders
      .filter((o) => (filter === "all" ? true : o.status === filter))
      .filter((o) => !q.trim() ? true : `${o.clientName} ${o.clientPhone}`.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, filter, q]);

  const groupedOrders = useMemo(() => {
    const groups: Record<string, Order[]> = {};
    filtered.forEach((o) => {
      const date = new Date(o.createdAt);
      const startOfWeek = new Date(date);
      startOfWeek.setDate(date.getDate() - date.getDay());
      const weekLabel = `Semana de ${startOfWeek.toLocaleDateString("pt-BR")}`;
      if (!groups[weekLabel]) groups[weekLabel] = [];
      groups[weekLabel].push(o);
    });
    return groups;
  }, [filtered]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Pedido excluído");
    setToDelete(null);
  };

  return (
    <div className="space-y-6 text-[#a1a7ae]">
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por cliente ou telefone..."
            className="h-9 border-border/10 bg-white/5 pl-9 text-sm text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`h-8 rounded-md px-2.5 text-[11.5px] font-semibold uppercase tracking-wider transition ${
                filter === s ? "bg-[#1683f7] text-white shadow-[0_4px_12px_rgba(22,131,247,0.3)]"
                  : "border border-border/10 bg-white/5 text-[#8b9198] hover:border-[#1683f7]/30 hover:text-[#f1f3f5]"}`}>
              {s === "all" ? "Todos" : LABEL[s]}
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <Button onClick={() => setCreating(true)} className="h-9 bg-[#1683f7] hover:bg-[#1683f7]/90 text-white border-0 shadow-[0_4px_12px_rgba(22,131,247,0.3)]">
            <Plus className="mr-1.5 h-4 w-4" /> Novo pedido
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface p-12 text-center text-sm text-muted-foreground">Nenhum pedido encontrado.</div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedOrders).map(([week, weekOrders]) => (
            <div key={week} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/10" />
                <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/40">{week}</h3>
                <div className="h-px flex-1 bg-white/10" />
              </div>
              <ul className="space-y-2.5">
                {weekOrders.map((o) => {
                  const open = expanded === o.id;
                  const { profit, margin } = computeOrderProfit(o, products);
                  const profitTone = profit >= 0 ? "text-leaf" : "text-destructive";
                  return (
                    <li key={o.id} className="surface surface-hover overflow-hidden">
                      <div className="flex flex-wrap items-center gap-4 p-4">
                        <button onClick={() => setExpanded(open ? null : o.id)} className="flex flex-1 items-center gap-3 text-left">
                          <div className="grid h-10 w-10 place-items-center rounded-full bg-[#1683f7]/10 font-bold text-sm text-[#1683f7]">
                            {o.clientName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#f1f3f5]">{o.clientName}</div>
                            <div className="num mt-0.5 text-[11px] text-[#8b9198]">
                              {formatDate(o.createdAt)} · {o.items.length} {o.items.length === 1 ? "item" : "itens"} · {brl(o.total)}
                              {o.discountAmount > 0 && <> · <span className="text-[#19c987]">−{brl(o.discountAmount)}</span></>}
                              {o.deliveryDate && <> · <span className="text-[#1683f7]">Entrega {formatDeliveryLabel(o.deliveryDate)}</span></>}
                              {" · "}<span className={`font-semibold ${profit >= 0 ? "text-[#19c987]" : "text-[#ff4d4d]"}`}>Lucro {brl(profit)}{margin ? ` (${(margin * 100).toFixed(0)}%)` : ""}</span>
                            </div>
                          </div>
                          <ChevronDown className={`ml-auto h-4 w-4 text-[#8b9198] transition-transform ${open ? "rotate-180" : ""}`} />
                        </button>

                        <StatusBadge status={o.status} />

                        <WhatsAppButton
                          phone={o.clientPhone}
                          message={`Olá ${o.clientName?.split(" ")[0] ?? ""}, sobre seu pedido na Auravit...`}
                          size="md"
                        />

                        <Select value={o.status} onValueChange={(v) => setStatus.mutate({ id: o.id, status: v as OrderStatus })}>
                          <SelectTrigger className="h-9 w-36 border-border/60 bg-white text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="border-white/10 bg-[#0b1220]/95 backdrop-blur-xl rounded-2xl p-1">
                            {STATUSES.map((s) => (<SelectItem key={s} value={s} className="text-xs focus:bg-white/10 focus:text-white rounded-xl">{LABEL[s]}</SelectItem>))}
                          </SelectContent>
                        </Select>

                        <button onClick={() => setHistoryFor(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]" aria-label="Histórico de status" title="Ver histórico">
                          <History className="h-4 w-4" />
                        </button>
                        <button onClick={() => setMessageFor(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]" aria-label="Mensagem do pedido" title="Gerar mensagem">
                          <MessageSquareText className="h-4 w-4" />
                        </button>
                        <button onClick={() => setEditing(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]" aria-label="Editar">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button onClick={() => setToDelete(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-[#ff4d4d]/10 hover:text-[#ff4d4d]" aria-label="Excluir">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {open && <OrderExpanded order={o} products={products} onSaveDiscount={(items, dt, dv) => setDiscount.mutateAsync({ id: o.id, items, discountType: dt, discountValue: dv }).then(() => toast.success("Descontos atualizados"))} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <OrderFormDialog
        open={creating}
        mode="create"
        initial={null}
        onClose={() => setCreating(false)}
        products={products}
        clients={clients}
        onSubmit={async (input) => {
          try {
            let clientId = input.clientId ?? null;
            if (!clientId && input.clientPhone && input.clientName) {
              const c = await upsertClient.mutateAsync({ name: input.clientName, whatsapp: input.clientPhone });
              clientId = c.id;
            }
            const created = await create.mutateAsync({ ...input, clientId });
            toast.success("Pedido criado");
            setCreating(false);
            if (created) setMessageFor(created);
          } catch (e: any) { toast.error(e?.message ?? "Falha ao criar"); }
        }}
      />

      <OrderFormDialog
        open={!!editing}
        mode="edit"
        initial={editing}
        onClose={() => setEditing(null)}
        products={products}
        clients={clients}
        onSubmit={async (input) => {
          if (!editing) return;
          try {
            let clientId = input.clientId ?? null;
            if (!clientId && input.clientPhone && input.clientName) {
              const c = await upsertClient.mutateAsync({ name: input.clientName, whatsapp: input.clientPhone });
              clientId = c.id;
            }
            await update.mutateAsync({ id: editing.id, input: { ...input, clientId } });
            toast.success("Pedido atualizado");
            setEditing(null);
          } catch (e: any) { toast.error(e?.message ?? "Falha ao salvar"); }
        }}
      />


      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pedido?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação é permanente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <OrderMessageDialog
        open={!!messageFor}
        order={messageFor}
        onClose={() => setMessageFor(null)}
      />

      <OrderStatusHistoryDialog
        open={!!historyFor}
        order={historyFor}
        onClose={() => setHistoryFor(null)}
      />
    </div>
  );
}

function OrderStatusHistoryDialog({
  open, order, onClose
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
}) {
  if (!order) return null;
  const history = [...(order.statusHistory || [])].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="glass-strong max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Histórico do Pedido</DialogTitle>
        </DialogHeader>
        <div className="mt-4 space-y-4 max-h-[60vh] overflow-y-auto pr-2">
          {history.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">Nenhum histórico registrado.</div>
          ) : (
            history.map((h, i) => (
              <div key={h.id} className="relative flex gap-4">
                <div className="flex flex-col items-center">
                  <div className={`h-3 w-3 rounded-full border-2 border-primary mt-1.5 ${i === 0 ? 'bg-primary shadow-[0_0_8px_rgba(var(--primary-rgb),0.5)]' : 'bg-transparent'}`} />
                  {i < history.length - 1 && <div className="w-px flex-1 bg-border/40 mt-1" />}
                </div>
                <div className="pb-6">
                  <div className="text-xs font-bold text-foreground uppercase tracking-wider">{ORDER_STATUS_LABEL[h.status]}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    {formatDate(h.createdAt)} às {new Date(h.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  {h.changedByName && (
                    <div className="text-[10px] text-primary/80 mt-1">Atualizado por: {h.changedByName}</div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Expanded order (edit discounts) ----------
function OrderExpanded({
  order, products, onSaveDiscount,
}: {
  order: Order;
  products: Product[];
  onSaveDiscount: (items: OrderItem[], dt: DiscountType, dv: number) => void;
}) {
  const [items, setItems] = useState<OrderItem[]>(order.items);
  const [dt, setDt] = useState<DiscountType>(order.discountType);
  const [dv, setDv] = useState<number>(order.discountValue);
  const totals = computeOrderTotals(items, dt, dv, order.deliveryFee ?? 0);
  const { cost, profit, margin } = computeOrderProfit({ items, total: totals.total, deliveryFee: totals.deliveryFee }, products);
  const changed =
    JSON.stringify(items) !== JSON.stringify(order.items) ||
    dt !== order.discountType || dv !== order.discountValue;

  const patchItem = (id: string, patch: Partial<OrderItem>) =>
    setItems((cur) => cur.map((it) => (it.id === id ? { ...it, ...patch, lineTotal: computeLineTotal({ ...it, ...patch }) } : it)));

  return (
    <div className="border-t border-border/10 bg-white/[0.03] p-4 animate-fade-in">
      <div className="mb-3 text-xs text-[#8b9198]">
        Contato: <span className="num font-bold text-[#f1f3f5]">{order.clientPhone}</span>
      </div>

      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.id} className="rounded-lg border border-border/10 bg-white/5 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[#f1f3f5]">{it.name}</div>
                <div className="num text-[11px] text-[#8b9198]">
                  {it.quantity}× {brl(it.price)}
                </div>
              </div>
              <div className="num text-sm font-bold text-[#f1f3f5]">{brl(computeLineTotal(it))}</div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#8b9198]">Desconto item:</span>
              <Select value={it.itemDiscountType ?? "none"} onValueChange={(v) => patchItem(it.id!, { itemDiscountType: v as DiscountType })}>
              <SelectTrigger className="h-7 w-24 text-[11px] border-border/10 bg-white/5 text-[#f1f3f5]"><SelectValue /></SelectTrigger>
              <SelectContent className="border-white/10 bg-[#0b1220]/95 backdrop-blur-xl rounded-2xl p-1">
                <SelectItem value="none" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">Nenhum</SelectItem>
                <SelectItem value="amount" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">R$</SelectItem>
                <SelectItem value="percent" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">%</SelectItem>
              </SelectContent>
              </Select>
              <Input type="number" min={0} step="0.01"
                value={it.itemDiscountValue ?? 0}
                onChange={(e) => patchItem(it.id!, { itemDiscountValue: Number(e.target.value) })}
                disabled={(it.itemDiscountType ?? "none") === "none"}
                className="h-7 w-24 text-[11px] border-border/10 bg-white/5 text-[#f1f3f5]" />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-lg border border-border/60 bg-white p-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-[#8b9198]">Subtotal</span>
          <span className="num text-[#f1f3f5]">{brl(totals.subtotal)}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Percent className="h-3.5 w-3.5 text-[#8b9198]" />
            <span className="text-xs text-[#8b9198]">Desconto pedido</span>
            <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
              <SelectTrigger className="h-7 w-24 text-[11px] border-border/10 bg-white/5 text-[#f1f3f5]"><SelectValue /></SelectTrigger>
              <SelectContent className="border-white/10 bg-[#0b1220]/95 backdrop-blur-xl rounded-2xl p-1">
                <SelectItem value="none" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">Nenhum</SelectItem>
                <SelectItem value="amount" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">R$</SelectItem>
                <SelectItem value="percent" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">%</SelectItem>
              </SelectContent>
            </Select>
            <Input type="number" min={0} step="0.01" value={dv} disabled={dt === "none"}
              onChange={(e) => setDv(Number(e.target.value))}
              className="h-7 w-24 text-[11px] border-border/10 bg-white/5 text-[#f1f3f5]" />
          </div>
          <span className="num text-[#19c987]">−{brl(totals.discountAmount)}</span>
        </div>
        {(order.deliveryFee ?? 0) > 0 && (
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-[#8b9198]">Taxa de entrega</span>
            <span className="num text-[#f1f3f5]">+{brl(order.deliveryFee)}</span>
          </div>
        )}
        <div className="mt-2 flex items-center justify-between border-t border-border/10 pt-2 font-bold">
          <span className="text-[#f1f3f5]">Total</span>
          <span className="num text-[#1683f7]">{brl(totals.total)}</span>
        </div>
        <div className="mt-3 grid gap-2 rounded-lg border border-border/10 bg-white/[0.03] p-3 text-[12px] sm:grid-cols-3">
          <div className="flex items-center justify-between sm:block">
            <span className="text-[#8b9198]">Custo estimado</span>
            <div className="num font-bold text-[#f1f3f5]">{brl(cost)}</div>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-[#8b9198]">Lucro</span>
            <div className={`num font-bold ${profit >= 0 ? "text-[#19c987]" : "text-[#ff4d4d]"}`}>{brl(profit)}</div>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-[#8b9198]">Margem</span>
            <div className={`num font-bold ${profit >= 0 ? "text-[#19c987]" : "text-[#ff4d4d]"}`}>{(margin * 100).toFixed(1)}%</div>
          </div>
        </div>
        {changed && (
          <div className="mt-3 flex justify-end">
            <Button size="sm" onClick={() => onSaveDiscount(items, dt, dv)} className="bg-[#1683f7] hover:bg-[#1683f7]/90 text-white border-0 shadow-[0_4px_12px_rgba(22,131,247,0.3)]">
              Salvar alterações
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- New order dialog ----------
type DraftItem = OrderItem & { _key: string };

type OrderFormInput = {
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  items: OrderItem[];
  discountType: DiscountType;
  discountValue: number;
  deliveryFee: number;
  status: OrderStatus;
  notes?: string;
  createdAt: number;
  deliveryDate: string | null;
};


function OrderFormDialog({
  open, mode, initial, onClose, products, clients, onSubmit,
}: {
  open: boolean;
  mode: "create" | "edit";
  initial: Order | null;
  onClose: () => void;
  products: Product[];
  clients: { id: string; name: string; whatsapp: string }[];
  onSubmit: (input: OrderFormInput) => void;
}) {
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [dt, setDt] = useState<DiscountType>("none");
  const [dv, setDv] = useState(0);
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [status, setStatus] = useState<OrderStatus>("pending");
  const [notes, setNotes] = useState("");
  const [orderDate, setOrderDate] = useState<string>(() => toLocalDateTimeInput(new Date()));
  const [deliveryDate, setDeliveryDate] = useState<string>("");

  const totals = computeOrderTotals(items, dt, dv, deliveryFee);

  const reset = () => {
    setClientId(null); setClientName(""); setClientPhone("");
    setItems([]); setDt("none"); setDv(0); setDeliveryFee(0); setStatus("pending"); setNotes("");
    setOrderDate(toLocalDateTimeInput(new Date()));
    setDeliveryDate("");
  };


  // Preenche o formulário quando abrir para editar
  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initial) {
      setClientId(initial.clientId ?? null);
      setClientName(initial.clientName ?? "");
      setClientPhone(initial.clientPhone ?? "");
      setItems(initial.items.map((it, i) => ({ ...it, _key: it.id ?? `existing-${i}-${Date.now()}` })));
      setDt(initial.discountType);
      setDv(initial.discountValue);
      setDeliveryFee(initial.deliveryFee ?? 0);
      setStatus(initial.status);
      setNotes(initial.notes ?? "");
      setOrderDate(toLocalDateTimeInput(new Date(initial.createdAt)));
      setDeliveryDate(initial.deliveryDate ?? "");


    } else {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id, mode]);


  const pickClient = (id: string) => {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    if (c) { setClientName(c.name); setClientPhone(c.whatsapp); }
  };

  const addProduct = (productId: string, variant: "unit" | "box") => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const isAmpoule = variant === "unit" && hasAmpouleVariant(p);
    const price = isAmpoule ? p.ampoulePrice! : p.price;
    const item: DraftItem = {
      _key: `${productId}-${variant}-${Date.now()}`,
      productId, name: isAmpoule ? `${p.name} · Ampola` : `${p.name} · Caixa`,
      price, quantity: 1, variant, dosesPerUnit: p.dosesPerUnit, weeksPerDose: p.weeksPerDose,
      itemDiscountType: "none", itemDiscountValue: 0,
      lineTotal: price,
    };
    setItems((cur) => [...cur, item]);
  };

  const patch = (key: string, p: Partial<DraftItem>) =>
    setItems((cur) => cur.map((it) => (it._key === key ? { ...it, ...p, lineTotal: computeLineTotal({ ...it, ...p }) } : it)));

  const removeItem = (key: string) => setItems((cur) => cur.filter((it) => it._key !== key));

  const submit = () => {
    if (!clientName.trim() || !clientPhone.trim()) return toast.error("Informe o cliente");
    if (items.length === 0) return toast.error("Adicione ao menos um item");
    onSubmit({
      clientId, clientName: clientName.trim(), clientPhone: clientPhone.trim(),
      items: items.map(({ _key, ...rest }) => rest),
      discountType: dt, discountValue: dv, deliveryFee,
      status, notes,
      createdAt: parseDateInput(orderDate, new Date()),
      deliveryDate: deliveryDate || null,
    });

    if (mode === "create") reset();
  };

  const isEdit = mode === "edit";

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { onClose(); if (!isEdit) reset(); } }}>
      <DialogContent className="glass-strong max-h-[92vh] max-w-3xl overflow-hidden p-0">
        <div className="flex max-h-[92vh] flex-col">
          <DialogHeader className="border-b border-border/60 px-6 py-5">
            <DialogTitle className="font-display text-xl">{isEdit ? "Editar pedido" : "Novo pedido"}</DialogTitle>
          </DialogHeader>


          <div className="flex-1 overflow-y-auto">
            <Tabs defaultValue="client" className="flex h-full flex-col">
              <div className="px-6 pt-4">
                <TabsList className="grid w-full grid-cols-3 bg-secondary/50">
                  <TabsTrigger value="client">1. Cliente</TabsTrigger>
                  <TabsTrigger value="items">2. Itens</TabsTrigger>
                  <TabsTrigger value="shipping">3. Envio & Total</TabsTrigger>
                </TabsList>
              </div>

              <div className="flex-1 p-6">
                <TabsContent value="client" className="mt-0 space-y-5 animate-in fade-in slide-in-from-left-2">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Selecionar cliente existente</Label>
                      <Select value={clientId ?? "__none"} onValueChange={(v) => v === "__none" ? (setClientId(null), setClientName(""), setClientPhone("")) : pickClient(v)}>
                        <SelectTrigger><SelectValue placeholder="Selecione um cliente" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none">Novo Cliente (Preencher abaixo)</SelectItem>
                          {clients.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name} — {c.whatsapp}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Nome Completo</Label>
                        <Input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Nome do cliente" />
                      </div>
                      <div className="space-y-2">
                        <Label>WhatsApp</Label>
                        <Input value={clientPhone} onChange={(e) => setClientPhone(maskPhone(e.target.value))} inputMode="tel" placeholder="(00) 00000-0000" />
                      </div>
                    </div>

                    <div className="pt-4">
                      <Button variant="secondary" className="w-full" onClick={() => {
                        const nextTab = document.querySelector('[value="items"]') as HTMLElement;
                        nextTab?.click();
                      }}>
                        Próximo: Adicionar Itens
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="items" className="mt-0 space-y-5 animate-in fade-in slide-in-from-left-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-sm">Itens do Pedido</h4>
                    <ProductPicker products={products} onPick={addProduct} />
                  </div>
                  
                  <div className="min-h-[200px] space-y-3">
                    {items.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-border/40 rounded-2xl">
                        <Package className="h-8 w-8 text-muted-foreground/40 mb-2" />
                        <p className="text-sm text-muted-foreground">Nenhum produto adicionado ainda.</p>
                      </div>
                    ) : (
                      <ul className="space-y-3">
                        {items.map((it) => (
                          <li key={it._key} className="rounded-xl border border-border/60 bg-white/40 p-4">
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-sm font-bold">{it.name}</span>
                              <button onClick={() => removeItem(it._key)} className="text-muted-foreground hover:text-destructive transition-colors">
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                              <div className="space-y-1">
                                <Label className="text-[10px] uppercase text-muted-foreground">Qtd</Label>
                                <Input type="number" min={1} value={it.quantity} onChange={(e) => patch(it._key, { quantity: Math.max(1, Number(e.target.value)) })} className="h-9" />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[10px] uppercase text-muted-foreground">Preço Unit.</Label>
                                <Input type="number" min={0} step="0.01" value={it.price} onChange={(e) => patch(it._key, { price: Number(e.target.value) })} className="h-9" />
                              </div>
                              <div className="col-span-2 space-y-1">
                                <Label className="text-[10px] uppercase text-muted-foreground text-right block">Subtotal: {brl(computeLineTotal(it))}</Label>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {items.length > 0 && (
                    <div className="pt-4">
                      <Button variant="secondary" className="w-full" onClick={() => {
                        const nextTab = document.querySelector('[value="shipping"]') as HTMLElement;
                        nextTab?.click();
                      }}>
                        Próximo: Entrega e Total
                      </Button>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="shipping" className="mt-0 space-y-5 animate-in fade-in slide-in-from-left-2">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Data do Pedido</Label>
                      <Input type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Data de Entrega</Label>
                      <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Status Inicial</Label>
                      <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => (<SelectItem key={s} value={s}>{LABEL[s]}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Taxa de Entrega</Label>
                      <Input type="number" min={0} step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(Math.max(0, Number(e.target.value) || 0))} />
                    </div>
                  </div>

                  <div className="rounded-2xl bg-secondary/30 p-5 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal Itens</span>
                      <span className="font-semibold">{brl(totals.subtotal)}</span>
                    </div>
                    {deliveryFee > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Taxa de Entrega</span>
                        <span className="font-semibold">+{brl(deliveryFee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-3 text-lg font-bold">
                      <span>Total do Pedido</span>
                      <span className="text-brand">{brl(totals.total)}</span>
                    </div>

                    {(() => {
                      const { cost, profit, margin } = computeOrderProfit({ items, total: totals.total, deliveryFee }, products);
                      return (
                        <div className="mt-2 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase text-muted-foreground">Custo</div>
                            <div className="text-xs font-semibold">{brl(cost)}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase text-muted-foreground">Lucro</div>
                            <div className={`text-xs font-semibold ${profit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(profit)}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase text-muted-foreground">Margem</div>
                            <div className={`text-xs font-semibold ${profit >= 0 ? "text-leaf" : "text-destructive"}`}>{(margin * 100).toFixed(0)}%</div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="space-y-2">
                    <Label>Observações do Pedido</Label>
                    <Textarea value={notes} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target.value)} placeholder="Ex: Horário comercial, endereço alternativo..." className="min-h-[80px]" />
                  </div>
                </TabsContent>
              </div>
            </Tabs>
          </div>

          <DialogFooter className="border-t border-border/60 px-6 py-4">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button onClick={submit} className="gradient-brand text-primary-foreground min-w-[140px]">
              {isEdit ? <><Pencil className="mr-2 h-4 w-4" /> Salvar</> : <><Plus className="mr-2 h-4 w-4" /> Criar Pedido</>}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ProductPicker({ products, onPick }: { products: Product[]; onPick: (id: string, v: "unit" | "box") => void }) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const filtered = products.filter((p) => p.available && p.name.toLowerCase().includes(term.toLowerCase())).slice(0, 20);
  return (
    <div className="relative">
      <Button size="sm" onClick={() => setOpen((o) => !o)}>
        <Plus className="mr-1 h-3.5 w-3.5" /> Adicionar item
      </Button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-border/60 bg-white p-2 shadow-elegant">
          <Input placeholder="Buscar produto..." value={term} onChange={(e) => setTerm(e.target.value)} className="h-8 text-sm" autoFocus />
          <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {filtered.map((p) => (
              <li key={p.id} className="rounded-md p-2 hover:bg-secondary/60">
                <div className="text-xs font-semibold">{p.name}</div>
                <div className="mt-1 flex gap-1">
                  <button onClick={() => { onPick(p.id, "box"); setOpen(false); setTerm(""); }}
                    className="rounded-md bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                    Caixa · {brl(p.price)}
                  </button>
                  {hasAmpouleVariant(p) && (
                    <button onClick={() => { onPick(p.id, "unit"); setOpen(false); setTerm(""); }}
                      className="rounded-md bg-leaf-soft px-2 py-0.5 text-[10.5px] font-semibold text-leaf">
                      Ampola · {brl(p.ampoulePrice!)}
                    </button>
                  )}
                </div>
              </li>
            ))}
            {filtered.length === 0 && <li className="p-3 text-center text-xs text-muted-foreground">Nenhum produto.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
