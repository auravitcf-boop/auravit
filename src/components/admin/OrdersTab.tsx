import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useEffect, useMemo, useState } from "react";
import { 
  ChevronDown, History, MessageSquareText, Pencil, Percent, Plus, Search, Trash2, X, Package, 
  UserPlus, Minus, User, Phone, CreditCard, Mail, MapPin, Building 
} from "lucide-react";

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
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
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
  const local = new Date(d.getTime() - (d.getTimezoneOffset() * 60000));
  return local.toISOString().slice(0, 16);
}

function parseDateInput(s: string, fallback: Date): number {
  if (!s) return fallback.getTime();
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback.getTime() : d.getTime();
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
        <div className="surface p-12 text-center text-sm text-[#8b9198] border-dashed border-white/5">Nenhum pedido encontrado.</div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedOrders).map(([week, weekOrders]) => (
            <div key={week} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/10" />
                <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/40">{week}</h3>
                <div className="h-px flex-1 bg-white/10" />
              </div>
              <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {weekOrders.map((o) => {
                  const open = expanded === o.id;
                  const { profit, margin } = computeOrderProfit(o, products);
                  const profitTone = profit >= 0 ? "text-leaf" : "text-destructive";
                  return (
                    <li key={o.id} className="surface surface-hover overflow-hidden h-full flex flex-col">
                      <div className="flex flex-col p-4">
                        <div className="flex items-center gap-3">
                          <button onClick={() => setExpanded(open ? null : o.id)} className="flex flex-1 items-center gap-3 text-left min-w-0">
                            <div className="flex-shrink-0 grid h-10 w-10 place-items-center rounded-full bg-[#1683f7]/10 font-bold text-sm text-[#1683f7]">
                              {o.clientName.slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-bold text-[#f1f3f5]">{o.clientName}</div>
                              <div className="num mt-0.5 text-[10px] text-[#8b9198]">
                                {formatDate(o.createdAt)}
                              </div>
                            </div>
                            <ChevronDown className={`flex-shrink-0 ml-auto h-4 w-4 text-[#8b9198] transition-transform ${open ? "rotate-180" : ""}`} />
                          </button>
                          
                          <StatusBadge status={o.status} className="flex-shrink-0" />
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3">
                          <div className="num text-xs font-bold text-[#f1f3f5]">
                            {brl(o.total)}
                            {o.discountAmount > 0 && <span className="ml-2 text-[10px] font-normal text-[#19c987]">−{brl(o.discountAmount)}</span>}
                          </div>
                          <div className={`num text-[10px] font-medium ${profit >= 0 ? "text-[#19c987]" : "text-[#ff4d4d]"}`}>
                            Lucro {brl(profit)}
                          </div>
                        </div>

                        {o.deliveryDate && (
                          <div className="mt-2 text-[10px] text-[#1683f7]">
                            Entrega {formatDeliveryLabel(o.deliveryDate)}
                          </div>
                        )}

                        <div className="mt-4 flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
                          <WhatsAppButton
                            phone={o.clientPhone}
                            message={`Olá ${o.clientName?.split(" ")[0] ?? ""}, sobre seu pedido na Auravit...`}
                            className="h-9 px-4 rounded-xl text-[11px] font-bold uppercase tracking-wider shadow-none border border-[#25D366]/20 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20"
                          />
                          <div className="flex-1" />
                          <button onClick={() => setHistoryFor(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]" title="Histórico">
                            <History className="h-4 w-4" />
                          </button>
                          <button onClick={() => setMessageFor(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]" title="Mensagem">
                            <MessageSquareText className="h-4 w-4" />
                          </button>
                          <button onClick={() => setEditing(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]" title="Editar">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button onClick={() => setToDelete(o)} className="rounded-lg p-2 text-[#8b9198] transition hover:bg-[#ff4d4d]/10 hover:text-[#ff4d4d]" title="Excluir">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
              const c = await upsertClient.mutateAsync({ 
                name: input.clientName, 
                whatsapp: input.clientPhone,
                email: (input as any).email || "",
                cpf: (input as any).cpf || "",
                cep: (input as any).cep || "",
                street: (input as any).street || "",
                number: (input as any).number || "",
                complement: (input as any).complement || "",
                neighborhood: (input as any).neighborhood || "",
                city: (input as any).city || "",
                state: (input as any).state || ""
              });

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
              const c = await upsertClient.mutateAsync({ 
                name: input.clientName, 
                whatsapp: input.clientPhone,
                email: (input as any).email || "",
                cpf: (input as any).cpf || "",
                cep: (input as any).cep || "",
                street: (input as any).street || "",
                number: (input as any).number || "",
                complement: (input as any).complement || "",
                neighborhood: (input as any).neighborhood || "",
                city: (input as any).city || "",
                state: (input as any).state || ""
              });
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

      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm backdrop-blur-sm">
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
  const { create, update } = useOrderMutations();

  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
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
    setEmail(""); setCpf(""); setCep(""); setStreet(""); setNumber("");
    setComplement(""); setNeighborhood(""); setCity(""); setState("");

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
    const c = (clients as any).find((x: any) => x.id === id);
    if (c) { 
      setClientName(c.name); 
      setClientPhone(c.whatsapp);
      setEmail(c.email || "");
      setCpf(c.cpf || "");
      setCep(c.cep || "");
      setStreet(c.street || "");
      setNumber(c.number || "");
      setComplement(c.complement || "");
      setNeighborhood(c.neighborhood || "");
      setCity(c.city || "");
      setState(c.state || "");
    }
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
      email, cpf, cep, street, number, complement, neighborhood, city, state,
      items: items.map(({ _key, ...rest }) => rest),
      discountType: dt, discountValue: dv, deliveryFee,
      status, notes,
      createdAt: parseDateInput(orderDate, new Date()),
      deliveryDate: deliveryDate || null,
    } as any);

    if (mode === "create") {
      reset();
      onClose();
    }
  };

  const isEdit = mode === "edit";

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { onClose(); if (!isEdit) reset(); } }}>
      <DialogContent className="admin-shell-content glass-strong max-h-[92vh] max-w-3xl overflow-hidden p-0">
        <div className="flex max-h-[92vh] flex-col">
          <DialogHeader className="sticky top-0 z-10 border-b border-white/5 bg-[#1B1E22] px-6 py-5 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="font-display text-xl">{isEdit ? "Editar pedido" : "Novo pedido"}</DialogTitle>
                <p className="mt-1 text-xs text-[#8b9198]">Crie e registre um novo pedido com todos os detalhes</p>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-white/10">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto bg-[#15171A] px-6 py-8">
            <div className="mx-auto max-w-2xl space-y-12">
              {/* CLIENTE */}
              <Section title="Cliente">
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                    <Select value={clientId ?? "__none"} onValueChange={(v) => v === "__none" ? (setClientId(null), setClientName(""), setClientPhone("")) : pickClient(v)}>
                      <SelectTrigger className="h-11 border-white/10 bg-white/5 pl-9 text-[#f1f3f5] focus:bg-white/10">
                        <SelectValue placeholder="Buscar cliente existente..." />
                      </SelectTrigger>
                      <SelectContent className="border-white/10 bg-[#0b1220]/95 backdrop-blur-xl rounded-2xl p-1">
                        <SelectItem value="__none" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">Novo Cliente (Preencher abaixo)</SelectItem>
                        {clients.map((c) => (<SelectItem key={c.id} value={c.id} className="text-xs focus:bg-white/10 focus:text-white rounded-xl">{c.name} — {c.whatsapp}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button variant="outline" className="h-11 gap-2 rounded-xl border-white/10 bg-white/5 text-[#f1f3f5] hover:bg-white/10">
                    <UserPlus className="h-4 w-4" /> Novo
                  </Button>
                </div>

                {(clientId || clientName) && (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 animate-in fade-in slide-in-from-top-2">
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Nome Completo</Label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                            <Input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Ex: João Silva" className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5]" />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Telefone</Label>
                          <div className="relative">
                            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                            <Input value={clientPhone} onChange={(e) => setClientPhone(maskPhone(e.target.value))} inputMode="tel" placeholder="(00) 00000-0000" className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5]" />
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">CPF</Label>
                          <div className="relative">
                            <CreditCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                            <Input value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5]" />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">E-mail</Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="joao@exemplo.com" className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5]" />
                          </div>
                        </div>
                      </div>

                      <div className="h-px bg-white/5 my-2" />
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Endereço de Entrega</h4>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">CEP</Label>
                          <div className="relative">
                            <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                            <Input 
                              value={cep} 
                              onChange={(e) => setCep(e.target.value)} 
                              placeholder="00000-000" 
                              className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5]"
                              onBlur={async () => {
                                const digits = cep.replace(/\D/g, "");
                                if (digits.length === 8) {
                                  try {
                                    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
                                    const data = await res.json();
                                    if (!data.erro) {
                                      setStreet(data.logradouro);
                                      setNeighborhood(data.bairro);
                                      setCity(data.localidade);
                                      setState(data.uf);
                                    }
                                  } catch (e) {}
                                }
                              }}
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Cidade / UF</Label>
                          <div className="relative">
                            <Building className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                            <Input value={`${city}${state ? ` / ${state}` : ""}`} readOnly placeholder="Cidade / UF" className="h-11 pl-9 border-white/10 bg-white/5 text-[#8b9198] focus:outline-none" />
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="sm:col-span-2 space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Rua</Label>
                          <Input value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Av. Principal" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Número</Label>
                          <Input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="123" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Bairro</Label>
                          <Input value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Centro" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Complemento</Label>
                          <Input value={complement} onChange={(e) => setComplement(e.target.value)} placeholder="Apt 101" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                        </div>
                      </div>
                    </div>

                  </div>
                )}
              </Section>

              {/* ITENS DO PEDIDO */}
              <Section title="Itens do Pedido">
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/10 bg-white/[0.02]">
                      <tr>
                        <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Produto</th>
                        <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Qtd</th>
                        <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Preço Unit.</th>
                        <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Total</th>
                        <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-12 text-center text-[#8b9198]">
                            Nenhum produto adicionado ainda.
                          </td>
                        </tr>
                      ) : (
                        items.map((it) => (
                          <tr key={it._key} className="group hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <div className="font-bold text-[#f1f3f5]">{it.name}</div>
                              <div className="text-[10px] text-[#8b9198]">
                                {it.variant === "box" ? "Caixa" : "Ampola"}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <button onClick={() => patch(it._key, { quantity: Math.max(1, it.quantity - 1) })} className="grid h-6 w-6 place-items-center rounded-md bg-white/5 text-[#8b9198] hover:bg-white/10 hover:text-[#f1f3f5]">
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="num w-6 text-center font-bold text-[#f1f3f5]">{it.quantity}</span>
                                <button onClick={() => patch(it._key, { quantity: it.quantity + 1 })} className="grid h-6 w-6 place-items-center rounded-md bg-white/5 text-[#8b9198] hover:bg-white/10 hover:text-[#f1f3f5]">
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <Input type="number" min={0} step="0.01" value={it.price} onChange={(e) => patch(it._key, { price: Number(e.target.value) })} className="h-8 w-24 border-white/10 bg-white/5 text-[13px] text-[#f1f3f5]" />
                            </td>
                            <td className="px-4 py-3 num font-bold text-[#f1f3f5]">
                              {brl(computeLineTotal(it))}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button onClick={() => removeItem(it._key)} className="rounded-lg p-1.5 text-[#8b9198] hover:bg-[#ff4d4d]/10 hover:text-[#ff4d4d]">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-center pt-2">
                  <ProductPicker products={products} onPick={addProduct} />
                </div>
              </Section>

              {/* DESCONTO E RESUMO */}
              <div className="grid gap-6 sm:grid-cols-2">
                <Section title="Desconto">
                  <div className="flex flex-col gap-3">
                    <div className="flex gap-2">
                      <button onClick={() => setDt("amount")} className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${dt === "amount" ? "border-[#1683f7] bg-[#1683f7]/10 text-[#1683f7]" : "border-white/10 bg-white/5 text-[#8b9198]"}`}>R$</button>
                      <button onClick={() => setDt("percent")} className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${dt === "percent" ? "border-[#1683f7] bg-[#1683f7]/10 text-[#1683f7]" : "border-white/10 bg-white/5 text-[#8b9198]"}`}>%</button>
                      <button onClick={() => { setDt("none"); setDv(0); }} className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${dt === "none" ? "border-white/30 bg-white/10 text-[#f1f3f5]" : "border-white/10 bg-white/5 text-[#8b9198]"}`}>Nenhum</button>
                    </div>
                    {dt !== "none" && (
                      <Input 
                        type="number" 
                        min={0} 
                        max={dt === "percent" ? 100 : totals.subtotal}
                        step="0.01" 
                        value={dv} 
                        onChange={(e) => setDv(Math.max(0, Number(e.target.value)))} 
                        placeholder={dt === "amount" ? "0,00" : "0"} 
                        className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" 
                      />
                    )}
                  </div>
                </Section>

                <Section title="Resumo">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md">
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-[#8b9198]">Subtotal</span>
                        <span className="num font-bold text-[#f1f3f5]">{brl(totals.subtotal)}</span>
                      </div>
                      {totals.discountAmount > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-[#8b9198]">Desconto</span>
                          <span className="num font-bold text-[#19c987]">- {brl(totals.discountAmount)}</span>
                        </div>
                      )}
                      {deliveryFee > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-[#8b9198]">Frete</span>
                          <span className="num font-bold text-[#f1f3f5]">+ {brl(deliveryFee)}</span>
                        </div>
                      )}
                      <div className="my-2 h-px bg-white/10" />
                      <div className="flex justify-between items-end">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#8b9198]">Total</span>
                        <span className="num text-2xl font-bold text-[#1683f7]">{brl(totals.total)}</span>
                      </div>
                    </div>
                  </div>
                </Section>
              </div>

              {/* INFORMAÇÕES ADICIONAIS */}
              <Section title="Informações Adicionais">
                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Status</Label>
                    <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                      <SelectTrigger className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="border-white/10 bg-[#0b1220]/95 backdrop-blur-xl rounded-2xl p-1">
                        {STATUSES.map((s) => (<SelectItem key={s} value={s} className="text-xs focus:bg-white/10 focus:text-white rounded-xl">{LABEL[s]}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa de Entrega</Label>
                    <Input type="number" min={0} step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(Math.max(0, Number(e.target.value) || 0))} className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Data do Pedido</Label>
                    <Input type="datetime-local" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} className="h-11 border-white/10 bg-white/5 text-[#f1f3f5] [color-scheme:dark]" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Previsão de Entrega</Label>
                    <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} className="h-11 border-white/10 bg-white/5 text-[#f1f3f5] [color-scheme:dark]" />
                  </div>

                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Observações</Label>
                  <Textarea value={notes} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target.value)} placeholder="Instruções de entrega, referências, horários..." className="min-h-[100px] border-white/10 bg-white/5 text-[#f1f3f5]" />
                </div>
              </Section>
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 border-t border-white/10 bg-[#15171a]/80 px-6 py-5 backdrop-blur-xl">
            <div className="flex w-full items-center justify-between">
              <Button variant="ghost" onClick={onClose} disabled={create.isPending || update.isPending} className="text-[#8b9198] hover:bg-white/5 hover:text-[#f1f3f5]">Cancelar</Button>
              <Button onClick={submit} disabled={create.isPending || update.isPending} className="h-11 min-w-[180px] rounded-xl bg-[#1683f7] font-bold text-white shadow-[0_8px_20px_-8px_rgba(22,131,247,0.5)] hover:bg-[#1683f7]/90">
                {create.isPending || update.isPending ? (
                  <span className="flex items-center gap-2">
                    <div className="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    {isEdit ? "Salvando..." : "Criando..."}
                  </span>
                ) : (
                  isEdit ? "Salvar alterações" : "Confirmar e criar pedido →"
                )}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ProductPicker({ products, onPick }: { products: Product[]; onPick: (id: string, v: "unit" | "box") => void }) {
  const [term, setTerm] = useState("");
  const filtered = products.filter((p) => p.available && p.name.toLowerCase().includes(term.toLowerCase())).slice(0, 10);
  
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-10 gap-2 rounded-xl border-dashed border-white/20 bg-white/5 text-[#8b9198] hover:border-[#1683f7]/50 hover:bg-[#1683f7]/5 hover:text-[#1683f7]">
          <Plus className="h-4 w-4" /> Adicionar produto
        </Button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-80 border-white/10 bg-[#0b1220]/95 p-2 backdrop-blur-xl rounded-2xl">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8b9198]" />
          <Input placeholder="Buscar produto..." value={term} onChange={(e) => setTerm(e.target.value)} className="h-8 border-white/10 bg-white/5 pl-8 text-xs text-[#f1f3f5]" autoFocus />
        </div>
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {filtered.map((p) => (
            <li key={p.id} className="rounded-xl p-2 transition hover:bg-white/5">
              <div className="text-[11px] font-bold text-[#f1f3f5]">{p.name}</div>
              <div className="mt-1.5 flex gap-2">
                <button onClick={() => { onPick(p.id, "box"); setTerm(""); }}
                  className="flex-1 rounded-lg bg-[#1683f7]/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#1683f7] hover:bg-[#1683f7]/20">
                  Caixa · {brl(p.price)}
                </button>
                {hasAmpouleVariant(p) && (
                  <button onClick={() => { onPick(p.id, "unit"); setTerm(""); }}
                    className="flex-1 rounded-lg bg-white/5 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#8b9198] hover:bg-white/10 hover:text-[#f1f3f5]">
                    Ampola · {brl(p.ampoulePrice!)}
                  </button>
                )}
              </div>
            </li>
          ))}
          {filtered.length === 0 && <li className="p-4 text-center text-[11px] text-[#8b9198]">Nenhum produto encontrado.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}








