import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { 
  ChevronDown, History, MessageSquareText, Pencil, Percent, Plus, Search, Trash2, X, Package, 
  UserPlus, Minus, User, Phone, CreditCard, Mail, MapPin, Building, ChevronRight, Check,
  AlertCircle, ArrowRight, LayoutList, Link, Copy, CheckCircle2, ShoppingBag, Truck, FileText, Eye
} from "lucide-react";


import { toast } from "sonner";
import { cn } from "@/lib/utils";

import type { DiscountType, Order, OrderItem, OrderStatus, Product, Client, PaymentMethod } from "@/types";
import type { OrderInput } from "@/services/db";
import { computeLineTotal, computeOrderProfit, computeOrderTotals, hasAmpouleVariant, ORDER_STATUS_LABEL } from "@/types";
import { brl, digitsOnly, formatDate, maskPhone, maskCPF, maskCEP } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { StatusBadge } from "./DashboardTab";
import { OrderStatusPicker } from "./OrderStatusPicker";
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
import { Switch } from "@/components/ui/switch";

import {
  useOrders, useOrderMutations, useProducts, useClients, useClientMutations, useAppSettings, useDeliveryBase, useDeliveryRules, useCarriers,
} from "@/hooks/useDb";
import { OrderLinkDialog } from "./OrderLinkDialog";

import { OrderMessageDialog } from "./OrderMessageDialog";
import { OrderForm } from "./OrderForm";
import { OrderMessageDropdown } from "./OrderMessageDropdown";
import { OrderSummaryDialog } from "./OrderSummaryDialog";
import { buildOrderLink } from "@/lib/public-url";
import { useNavigate } from "@tanstack/react-router";
import { OrderDetailView, initials, orderCode } from "./orders/OrderDetailView";
import { ProductCatalog } from "./orders/ProductCatalog";


const STATUSES: OrderStatus[] = [
  "pending", "waiting_client", "confirmed", "delivering", "delivered", "cancelled",
];
const FILTER_STATUSES = STATUSES.filter((status) => status !== "pending");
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




function StepIndicator({ current }: { current: number }) {
  const steps = ["Cliente", "Produtos", "Logística", "Resumo"];
  return (
    <div className="mb-10 flex items-center justify-between px-1 sm:mb-12 sm:px-2">
      {steps.map((step, i) => (
        <div key={step} className="flex flex-1 items-center">
          <div className="flex flex-col items-center gap-2 relative z-10">
            <div className={cn(
              "h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300",
              i < current ? "bg-primary text-white" : 
              i === current ? "bg-primary text-white ring-4 ring-primary/20" : 
              "bg-secondary text-muted-foreground border border-border"
            )}>
              {i < current ? <Check className="h-4 w-4" /> : i + 1}
            </div>
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-widest absolute -bottom-6 whitespace-nowrap",
              i === current ? "text-foreground" : "text-muted-foreground/60"
            )}>
              {step}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className="flex-1 h-[2px] mx-4 bg-border relative top-[-12px] rounded-full overflow-hidden">
              <div className={cn(
                "h-full bg-primary transition-all duration-500",
                i < current ? "w-full" : "w-0"
              )} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const SECTION_NUM: Record<string, string> = { "Dados do Cliente": "1", "Adicionar Produtos": "2", "Logística e Entrega": "3", "Resumo do Pedido": "4" };
function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  const n = SECTION_NUM[title];
  if (!n) {
    return (
      <div className={cn("space-y-5", className)}>
        <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">{title}</h4>
        <div className="space-y-5">{children}</div>
      </div>
    );
  }
  return (
    <section className={cn("glass-surface rounded-3xl border border-border/60 p-5 sm:p-7 space-y-6", className)}>
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</span>
        <div>
          <h3 className="font-display text-base font-bold text-foreground sm:text-lg">{title}</h3>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function formatDeliveryLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}




export function OrdersTab({ selectedId }: { selectedId?: string } = {}) {
  const navigate = useNavigate();
  const { data: orders = [] } = useOrders();
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: appSettings } = useAppSettings();
  const { setStatus, remove, create, update, setDiscount } = useOrderMutations();
  const { upsert: upsertClient } = useClientMutations();

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Order | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [messageFor, setMessageFor] = useState<Order | null>(null);
  const [linkOrder, setLinkOrder] = useState<Order | null>(null);
  const [historyFor, setHistoryFor] = useState<Order | null>(null);
  const [viewing, setViewing] = useState<Order | null>(null);


  const handleCreateSubmit = useCallback(async (input: OrderInput) => {
    try {
      console.log("[OrdersTab] Mutating createOrder...");
      const created = await create.mutateAsync(input);
      console.log("[OrdersTab] Mutation success:", created);
      if (!created || !created.id) {
         throw new Error("Resposta do servidor não contém ID do pedido");
      }
      toast.success("Pedido criado");
      setCreating(false);
      
      // If it's a link order, show the link dialog
      if (input.origin === 'link') {
        setLinkOrder(created);
      } else {
        // Trigger the message dialog for the newly created order
        setTimeout(() => {
          setMessageFor(created);
        }, 500);
      }
    } catch (e: any) { 
      console.error("Erro ao criar pedido:", e);
      toast.error(e?.message ?? "Falha ao criar"); 
      throw e;
    }
  }, [create, setCreating, setLinkOrder, setMessageFor]);






  const filtered = useMemo(() => {
    return orders
      .filter((o) => (filter === "all" ? true : o.status === filter))
      .filter((o) => {
        if (!q.trim()) return true;
        const search = q.toLowerCase();
        const searchDigits = q.replace(/\D/g, "");
        return o.clientName.toLowerCase().includes(search) || 
               (searchDigits && o.clientPhone.replace(/\D/g, "").includes(searchDigits));
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, filter, q]);

  const groupedOrders = useMemo(() => {
    const groups: Record<string, { label: string; orders: Order[]; open: boolean }> = {};
    const now = new Date();
    filtered.forEach((o) => {
      const date = new Date(o.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const isCurrentMonth = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
      const isCurrentDelivered = isCurrentMonth && o.status === "delivered";
      const key = isCurrentDelivered ? `${monthKey}-delivered` : monthKey;
      if (!groups[key]) groups[key] = {
        label: isCurrentDelivered
          ? `Entregues · ${date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`
          : isCurrentMonth
            ? `Mês atual · ${date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`
            : `Arquivo · ${date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`,
        orders: [],
        open: isCurrentMonth && !isCurrentDelivered,
      };
      groups[key].orders.push(o);
    });
    return Object.entries(groups).sort(([a], [b]) => {
      const aMonth = a.replace("-delivered", "");
      const bMonth = b.replace("-delivered", "");
      if (aMonth !== bMonth) return bMonth.localeCompare(aMonth);
      return a.endsWith("-delivered") ? 1 : -1;
    });
  }, [filtered]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Pedido excluído");
    setToDelete(null);
  };

  const now = new Date();
  const monthOrders = orders.filter((o) => {
    const d = new Date(o.createdAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const stats = [
    { label: "Pedidos no mês", value: monthOrders.length, icon: ShoppingBag },
    { label: "Entregues", value: monthOrders.filter((o) => o.status === "delivered").length, icon: CheckCircle2 },
    { label: "Em andamento", value: monthOrders.filter((o) => o.status === "confirmed" || o.status === "delivering").length, icon: Truck },
    { label: "Aguardando cliente", value: monthOrders.filter((o) => o.status === "waiting_client" || o.status === "pending").length, icon: MessageSquareText },
  ];
  const openOrder = (o: Order) => navigate({ to: "/admin/pedidos/$orderId", params: { orderId: o.id } });
  const iconBtn = "inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground";
  const copyLink = async (o: Order) => {
    try { await navigator.clipboard.writeText(buildOrderLink(o.secureToken!)); toast.success("Link copiado!"); }
    catch { toast.error("Falha ao copiar link"); }
  };
  const Actions = ({ o }: { o: Order }) => (
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <WhatsAppButton phone={o.clientPhone} className="h-8 w-8 rounded-full border-transparent p-0 text-muted-foreground hover:bg-secondary hover:text-foreground" />
      <OrderMessageDropdown order={o} />
      {o.origin === "link" && o.secureToken ? (
        <button onClick={() => void copyLink(o)} className={iconBtn} title="Copiar link do pedido"><Link className="h-4 w-4" /></button>
      ) : (
        <span className="inline-block h-8 w-8" aria-hidden />
      )}
      <button onClick={() => setViewing(o)} className={iconBtn} title="Ver separação"><Eye className="h-4 w-4" /></button>
      <button onClick={() => setEditing(o)} className={iconBtn} title="Editar"><Pencil className="h-4 w-4" /></button>
      <button onClick={() => setToDelete(o)} className={cn(iconBtn, "hover:bg-destructive/10 hover:text-destructive")} title="Excluir"><Trash2 className="h-4 w-4" /></button>
    </div>
  );

  return (
    <div className="space-y-6 text-muted-foreground">
      {selectedId ? (
        <OrderDetailView
          order={orders.find((o) => o.id === selectedId) ?? null}
          orders={[...orders].sort((a, b) => b.createdAt - a.createdAt)}
          settings={appSettings}
          onEdit={setEditing}
          onDelete={setToDelete}
        />
      ) : (<>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="glass-surface flex items-center gap-3 rounded-[22px] p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary"><s.icon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="truncate text-[11px] text-muted-foreground">{s.label}</p>
              <p className="num font-display text-2xl font-bold text-foreground">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="glass-surface flex flex-wrap items-center gap-3 rounded-[22px] p-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/60" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por cliente ou telefone..."
            className="h-10 rounded-full border-border bg-secondary pl-10 text-sm text-foreground" />
        </div>
        <Select value={filter} onValueChange={(v) => setFilter(v as "all" | OrderStatus)}>
          <SelectTrigger className="h-10 w-full rounded-full border-border bg-secondary text-sm text-foreground sm:w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            {(["all", ...FILTER_STATUSES] as const).map((s) => (
              <SelectItem key={s} value={s}>{s === "all" ? "Todos os status" : LABEL[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={() => setCreating(true)} className="h-10 w-full rounded-full px-6 font-bold sm:ml-auto sm:w-auto">
          <Plus className="mr-2 h-4 w-4" /> Novo pedido
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-surface rounded-[22px] p-10 text-center text-sm text-muted-foreground">Nenhum pedido encontrado.</div>
      ) : (
        <div className="space-y-5">
          {groupedOrders.map(([monthKey, group]) => (
            <details key={monthKey} open={group.open} className="group/month glass-surface overflow-hidden rounded-[24px]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-foreground">
                <div>
                  <h3 className="text-sm font-bold capitalize">{group.label}</h3>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{group.orders.length} pedidos · {brl(group.orders.reduce((sum, order) => sum + order.total, 0))}</p>
                </div>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open/month:rotate-180" />
              </summary>

              <div className="hidden border-t border-border/60 md:block">
                <table className="w-full table-fixed text-sm">
                  <colgroup>
                    <col className="w-[130px]" /><col /><col className="w-[150px]" /><col className="w-[140px]" /><col className="w-[170px]" /><col className="w-[270px]" />
                  </colgroup>
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-3 font-semibold">Código</th>
                      <th className="px-3 py-3 font-semibold">Cliente</th>
                      <th className="px-3 py-3 font-semibold">Status</th>
                      <th className="px-3 py-3 text-right font-semibold">Valor</th>
                      <th className="py-3 pl-8 pr-3 font-semibold">Data</th>
                      <th className="px-5 py-3 text-right font-semibold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.orders.map((o) => (
                      <tr key={o.id} onClick={() => openOrder(o)} className="cursor-pointer border-t border-border/40 transition hover:bg-secondary/40">
                        <td className="num px-5 py-3 text-xs font-semibold text-muted-foreground">{orderCode(o)}</td>
                        <td className="px-3 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-foreground">{initials(o.clientName)}</span>
                            <span className="truncate font-semibold text-foreground">{o.clientName}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}><OrderStatusPicker orderId={o.id} status={o.status} className="scale-90 origin-left" /></td>
                        <td className="num px-3 py-3 text-right font-bold text-foreground">{brl(o.total)}</td>
                        <td className="num py-3.5 pl-8 pr-3 text-xs text-muted-foreground">{formatDate(o.createdAt)}</td>
                        <td className="px-5 py-3"><Actions o={o} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="space-y-2 border-t border-border/60 p-3 md:hidden">
                {group.orders.map((o) => (
                  <li key={o.id} onClick={() => openOrder(o)} className="cursor-pointer rounded-2xl bg-secondary/40 p-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-foreground">{initials(o.clientName)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">{o.clientName}</p>
                        <p className="text-[11px] text-muted-foreground">{orderCode(o)} · {formatDate(o.createdAt)}</p>
                      </div>
                      <p className="num text-sm font-bold text-foreground">{brl(o.total)}</p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div onClick={(e) => e.stopPropagation()}><OrderStatusPicker orderId={o.id} status={o.status} className="scale-90 origin-left" /></div>
                      <Actions o={o} />
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
      </>)}
      {linkOrder && (
        <OrderLinkDialog
          order={linkOrder}
          open={!!linkOrder}
          onClose={() => setLinkOrder(null)}
        />
      )}

      <OrderFormDialog 

        open={creating} 
        onClose={() => setCreating(false)}
        mode="create"
        initial={null}
        products={products}
        clients={clients}
        onSubmit={handleCreateSubmit}
      />


      <OrderFormDialog 
        open={!!editing} 
        onClose={() => setEditing(null)}
        mode="edit"
        initial={editing}
        products={products}
        clients={clients}
        onSubmit={async (input) => {
          if (!editing) return;
          try {
            console.log("[OrdersTab] Mutating updateOrder...");
            await update.mutateAsync({ id: editing.id, input });
            console.log("[OrdersTab] Update success");
            toast.success("Pedido atualizado");
            setEditing(null);
          } catch (e: any) { 
            console.error("Erro ao editar pedido:", e);
            toast.error(e?.message ?? "Falha ao salvar"); 
            throw e;
          }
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

      <OrderSummaryDialog
        open={!!viewing}
        order={viewing}
        client={viewing ? (clients as Client[]).find((c) => c.id === viewing.clientId) ?? null : null}
        settings={appSettings}
        onClose={() => setViewing(null)}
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
      <DialogContent className="admin-shell-content bg-card border border-border max-w-md rounded-lg shadow-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-foreground">Histórico do Pedido</DialogTitle>
        </DialogHeader>
        <div className="mt-4 space-y-4 max-h-[60vh] overflow-y-auto pr-2">
          {history.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">Nenhum histórico registrado.</div>
          ) : (
            history.map((h, i) => (
              <div key={h.id} className="relative flex gap-4">
                <div className="flex flex-col items-center">
                  <div className={`h-2.5 w-2.5 rounded-sm border border-border mt-1.5 ${i === 0 ? 'bg-primary' : 'bg-transparent'}`} />
                  {i < history.length - 1 && <div className="w-px flex-1 bg-border/40 mt-1" />}
                </div>
                <div className="pb-6">
                  <div className="text-xs font-bold text-foreground uppercase tracking-wider">{ORDER_STATUS_LABEL[h.status]}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    {formatDate(h.createdAt)} às {new Date(h.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  {h.changedByName && (
                    <div className="text-[10px] text-muted-foreground mt-1">Atualizado por: {h.changedByName}</div>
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
    <div className="border-t border-border bg-card p-4 animate-in fade-in slide-in-from-top-2">
      <div className="space-y-4">
        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between rounded-lg bg-input p-3 border border-border">
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">{it.name}</div>
                <div className="num text-[10px] text-muted-foreground">
                  {it.quantity} × {brl(it.price)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-lg bg-accent p-1">
                  <button onClick={() => patchItem(it.id!, { quantity: Math.max(1, it.quantity - 1) })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-input text-muted-foreground hover:text-foreground"><Minus className="h-3 w-3" /></button>
                  <span className="num w-5 text-center text-[11px] font-bold text-foreground">{it.quantity}</span>

                  <button onClick={() => patchItem(it.id!, { quantity: it.quantity + 1 })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-input text-muted-foreground hover:text-foreground"><Plus className="h-3 w-3" /></button>
                </div>
                <div className="num text-xs font-bold text-foreground">{brl(it.lineTotal || 0)}</div>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border mt-2">
          <div className="flex items-center gap-2">
            <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
              <SelectTrigger className="h-8 w-24 border-border bg-[bg-muted/20] text-[10px] uppercase font-bold tracking-wider text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent className="border-border bg-popover rounded-md p-1 shadow-2xl">
                <SelectItem value="none" className="text-xs focus:bg-accent focus:text-foreground rounded-md">Sem desc.</SelectItem>
                <SelectItem value="amount" className="text-xs focus:bg-accent focus:text-foreground rounded-md">Valor (R$)</SelectItem>
                <SelectItem value="percent" className="text-xs focus:bg-accent focus:text-foreground rounded-md">Perc. (%)</SelectItem>
              </SelectContent>
            </Select>
            {dt !== "none" && (
              <Input type="number" min={0} value={dv} onChange={(e) => setDv(Number(e.target.value))} className="h-8 w-20 border-border bg-[bg-muted/20] text-xs text-foreground" />
            )}
          </div>
          <div className="text-right">
            <div className="num text-xs font-bold text-foreground">{brl(totals.total)}</div>
            <div className="num text-[10px] font-medium text-muted-foreground">Lucro {brl(profit)} ({Math.round(margin * 100)}%)</div>
          </div>
        </div>

        {changed && (
          <Button size="sm" onClick={() => onSaveDiscount(items, dt, dv)} className="w-full h-9 rounded-md bg-primary hover:bg-primary/90 text-white font-bold transition-all border-none">
            Salvar alterações
          </Button>
        )}
      </div>
    </div>
  );
}

type DraftItem = OrderItem & { _key: string };

function OrderFormDialog({
  open, mode, initial, onClose, onSubmit, products, clients,
}: {
  open: boolean;
  mode: "create" | "edit";
  initial: Order | null;
  onClose: () => void;
  onSubmit: (input: OrderInput) => Promise<void>;
  products: Product[];
  clients: Client[];
}) {
  const { upsert: upsertClient } = useClientMutations();
  const { data: deliveryBase } = useDeliveryBase();
  const { data: deliveryRules = [] } = useDeliveryRules();
  const [currentStep, setCurrentStep] = useState(0);

  const [q, setQ] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [email, setEmail] = useState("");

  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [reference, setReference] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [dt, setDt] = useState<DiscountType>("none");
  const [dv, setDv] = useState(0);
  const [deliveryType, setDeliveryType] = useState<"standard" | "motoboy">("standard");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const { data: carriers = [] } = useCarriers();
  const [status, setStatus] = useState<OrderStatus>("pending");
  const [notes, setNotes] = useState("");
  const [orderDate, setOrderDate] = useState<string>(() => toLocalDateTimeInput(new Date()));
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [createViaLink, setCreateViaLink] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [installments, setInstallments] = useState(1);
  const { data: appSettings } = useAppSettings();




  const totals = computeOrderTotals(items, dt, dv, deliveryFee);

  const reset = () => {
    setCurrentStep(0);
    setQ("");
    setClientId(null); setClientName(""); setClientPhone("");
    setEmail(""); setCpf(""); setCep(""); setStreet(""); setNumber("");
    setComplement(""); setReference(""); setNeighborhood(""); setCity(""); setState("");

    setItems([]); setDt("none"); setDv(0); setDeliveryType("standard"); setDeliveryFee(0); setStatus("pending"); setNotes("");
    setOrderDate(toLocalDateTimeInput(new Date()));
    setDeliveryDate("");
    setCreateViaLink(false);
    setPaymentMethod("pix"); setInstallments(1);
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
      setPaymentMethod(initial.paymentMethod ?? "pix");
      setInstallments(initial.installments ?? 1);
      setDeliveryType(initial.deliveryType ?? "standard");
      const linkedClient = clients.find((c) => c.id === initial.clientId);
      setEmail(initial.clientEmail || linkedClient?.email || "");
      setCpf(initial.clientCpf || linkedClient?.cpf || "");
      setCep(initial.deliveryCep || linkedClient?.cep || "");
      setStreet(initial.deliveryStreet || linkedClient?.street || "");
      setNumber(initial.deliveryNumber || linkedClient?.number || "");
      setComplement(initial.deliveryComplement || linkedClient?.complement || "");
      setReference(initial.deliveryReference || linkedClient?.reference || "");
      setNeighborhood(initial.deliveryNeighborhood || linkedClient?.neighborhood || "");
      setCity(initial.deliveryCity || linkedClient?.city || "");
      setState(initial.deliveryState || linkedClient?.state || "");


    } else {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id, mode]);


  const fillFromClient = (client: Client) => {
    setClientId(client.id);
    setClientName(client.name);
    setClientPhone(client.whatsapp);
    setEmail(client.email || "");
    setCpf(client.cpf || "");
    setCep(client.cep || "");
    setStreet(client.street || "");
    setNumber(client.number || "");
    setComplement(client.complement || "");
    setReference(client.reference || "");
    setNeighborhood(client.neighborhood || "");
    setCity(client.city || "");
    setState(client.state || "");
  };

  const clearSelectedClient = () => {
    setClientId(null); setClientName(""); setClientPhone(""); setQ("");
    setEmail(""); setCpf(""); setCep(""); setStreet(""); setNumber("");
    setComplement(""); setReference(""); setNeighborhood(""); setCity(""); setState("");
  };

  const pickClient = (id: string) => {
    const client = clients.find((candidate) => candidate.id === id);
    if (client) fillFromClient(client);
  };
  
  // Refined calculation logic for motoboy in admin
  const normalizeText = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

  const calculateMotoboyFee = useCallback(async (cLat?: number, cLng?: number) => {
    const normalizedCity = normalizeText(city);
    const normalizedNeighborhood = normalizeText(neighborhood);
    const fullAddressText = normalizeText(`${street} ${neighborhood} ${city}`);
    
    if (!normalizedCity) return 0;

    const activeRules = deliveryRules.filter(r => r.isActive);
    
    // 1. Priority: Specific Regional Overrides (Bairro/Região)
    const regionalOverride = activeRules
      .filter(r => r.region)
      .find(r => {
        const reg = normalizeText(r.region!);
        if (normalizeText(r.city) !== normalizedCity) return false;
        return normalizedNeighborhood === reg || normalizedNeighborhood.includes(reg) || fullAddressText.includes(reg);
      });

    if (regionalOverride) return regionalOverride.fee;

    // 2. Distance-based Calculation (Base + KM * Distance)
    let lat = cLat;
    let lng = cLng;

    if (!lat || !lng) {
      // Try to geocode if no coordinates provided
      try {
        const address = `${street}, ${number || ""}, ${neighborhood}, ${city}, ${state}, Brasil`;
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`);
        const data = await res.json();
        if (data && data[0]) {
          lat = Number(data[0].lat);
          lng = Number(data[0].lon);
        }
      } catch (e) {
        console.error("Geocoding error in admin:", e);
      }
    }

    if (deliveryBase?.latitude && deliveryBase?.longitude && lat && lng) {
      const R = 6371;
      const dLat = (lat - deliveryBase.latitude) * Math.PI / 180;
      const dLon = (lng - deliveryBase.longitude) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(deliveryBase.latitude * Math.PI / 180) * Math.cos(lat * Math.PI / 180) *
                Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = R * c;
      const estimatedRoadDistance = distance * 1.3;
      const calcFee = (deliveryBase.baseFee || 0) + (estimatedRoadDistance * (deliveryBase.kmRate || 0));
      return Math.round(Math.max(calcFee, deliveryBase.minFee || 0));
    }

    // 3. Fallback: Fixed City-wide Rule
    const cityRule = activeRules.find(r => normalizeText(r.city) === normalizedCity && !r.region);
    if (cityRule) return cityRule.fee;

    return 50; // Default fallback
  }, [deliveryBase, deliveryRules, city, neighborhood, street, number, state]);

  useEffect(() => {
    const handler = async (e: any) => {
      const { lat, lng } = e.detail;
      const fee = await calculateMotoboyFee(lat, lng);
      setDeliveryFee(fee);
      toast.success(`Taxa calculada: ${brl(fee)}`);
    };
    window.addEventListener('auravit:calculate-delivery', handler);
    return () => window.removeEventListener('auravit:calculate-delivery', handler);
  }, [calculateMotoboyFee]);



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
    setItems((cur) => {
      const existing = cur.find((x) => x.productId === productId && x.variant === variant);
      if (existing) return cur.map((x) => (x._key === existing._key ? { ...x, quantity: x.quantity + 1, lineTotal: computeLineTotal({ ...x, quantity: x.quantity + 1 }) } : x));
      return [...cur, item];
    });
  };

  const patch = (key: string, p: Partial<DraftItem>) =>
    setItems((cur) => cur.map((it) => (it._key === key ? { ...it, ...p, lineTotal: computeLineTotal({ ...it, ...p }) } : it)));

  const removeItem = (key: string) => setItems((cur) => cur.filter((it) => it._key !== key));

  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return;
    if (!clientName.trim() || !clientPhone.trim()) return toast.error("Informe o nome e o telefone do cliente");
    if (items.length === 0) return toast.error("Adicione ao menos um item");

    setSaving(true);
    try {
      // Garante que o cliente exista no banco (cria ou atualiza) antes do pedido
      const savedClient = await upsertClient.mutateAsync({
        ...(clientId ? { id: clientId } : {}),
        name: clientName.trim(),
        whatsapp: digitsOnly(clientPhone),
        email: email?.trim() || "",
        cpf: digitsOnly(cpf),
        cep: digitsOnly(cep),
        street: street?.trim() || "",
        number: number?.trim() || "",
        complement: complement?.trim() || "",
        reference: reference?.trim() || "",
        neighborhood: neighborhood?.trim() || "",
        city: city?.trim() || "",
        state: state?.trim() || "",
      } as any);
      if (savedClient.existed && !clientId) {
        toast.info(`Cliente já cadastrado como ${savedClient.name}. O cadastro existente será utilizado.`);
        fillFromClient(savedClient);
      }

      const addressSource = savedClient.existed && !clientId ? savedClient : null;

      const payload: OrderInput = {
        clientId: savedClient?.id ?? clientId ?? null,
        clientName: clientName.trim(),
        clientPhone: digitsOnly(clientPhone),
        items: items.map(({ _key, ...rest }) => rest),
        discountType: dt,
        discountValue: dv,
        deliveryFee,
        status: createViaLink ? "waiting_client" : status,
        origin: createViaLink ? "link" : "site",
        notes: notes?.trim() || "",
        paymentMethod: createViaLink ? null : paymentMethod,
        installments: !createViaLink && paymentMethod === "cartao" ? installments : null,
        deliveryType,
        clientEmail: addressSource?.email || email.trim(),
        clientCpf: digitsOnly(addressSource?.cpf || cpf),
        deliveryCep: digitsOnly(addressSource?.cep || cep),
        deliveryStreet: addressSource?.street || street.trim(),
        deliveryNumber: addressSource?.number || number.trim(),
        deliveryComplement: addressSource?.complement || complement.trim(),
        deliveryNeighborhood: addressSource?.neighborhood || neighborhood.trim(),
        deliveryCity: addressSource?.city || city.trim(),
        deliveryState: addressSource?.state || state.trim(),
        deliveryReference: addressSource?.reference || reference.trim(),
        createdAt: parseDateInput(orderDate, new Date()),
        deliveryDate: deliveryDate || null,
      };


      await onSubmit(payload);
      if (mode === "create") reset();
      onClose();
    } catch (e: any) {
      console.error("[OrderFormDialog] Falha ao salvar pedido:", e);
      toast.error(e?.message || "Erro ao salvar pedido");
    } finally {
      setSaving(false);
    }
  };

  const isEdit = mode === "edit";

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { onClose(); if (!isEdit) reset(); } }}>
      <DialogContent className="admin-shell-content bg-background border border-border rounded-2xl shadow-2xl max-w-6xl p-0 overflow-hidden w-[calc(100vw-1.5rem)] sm:w-[95vw] h-[92svh] max-h-[900px]">
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
          <DialogHeader className="shrink-0 z-10 border-b border-border bg-background px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex items-start justify-between gap-3 pr-8 sm:items-center">
              <div className="min-w-0">
                <DialogTitle className="font-display text-lg text-foreground sm:text-xl">{isEdit ? "Editar pedido" : "Novo pedido"}</DialogTitle>
                <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">Configure os detalhes da venda e logística de entrega</p>
              </div>
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background px-4 py-6 custom-scrollbar sm:px-8 sm:py-10">
            <div className="mx-auto grid max-w-6xl gap-6 text-foreground lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0 space-y-6">
                {(
                  <div className="space-y-6 ">
                    {!isEdit && (
                      <div className="rounded-xl border border-border bg-card p-4 space-y-3 shadow-sm transition-all hover:border-primary/20">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
                              <Link className="h-5 w-5" />
                            </div>
                            <div>
                              <div className="text-sm font-bold text-foreground">Pedido por Link</div>
                              <div className="text-[10px] text-muted-foreground">Enviar para o cliente preencher dados e pagar</div>
                            </div>
                          </div>
                          <Switch checked={createViaLink} onCheckedChange={setCreateViaLink} />
                        </div>
                      </div>
                    )}
                    <Section title="Dados do Cliente">
                      {createViaLink && (
                        <div className="rounded-lg bg-primary/10 p-4 text-[11px] leading-relaxed text-primary border border-primary/20 mb-2">
                          <strong>Modo Pedido por Link:</strong> Preencha apenas o <strong>Nome</strong> e o <strong>WhatsApp</strong> do cliente. O restante dos dados será preenchido pelo próprio cliente ao acessar o link.
                        </div>
                      )}
                      <div className="space-y-4">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/40" />
                          <Input 
                            placeholder="Buscar cliente por nome ou WhatsApp..." 
                            onChange={(e) => setQ(e.target.value)}
                            value={q}
                            className="h-11 pl-9 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" 
                          />
                          
                          {q.trim().length > 0 && !clientId && (
                            <div className="absolute left-0 top-full z-[100] mt-1 w-full overflow-hidden rounded-lg border border-border bg-card shadow-2xl animate-in fade-in slide-in-from-top-2">
                              <ul className="max-h-[200px] overflow-y-auto py-2 custom-scrollbar">
                                {clients
                                  .filter(c => 
                                    c.name.toLowerCase().includes(q.toLowerCase()) || 
                                    c.whatsapp.replace(/\D/g, "").includes(q.replace(/\D/g, ""))
                                  )
                                  .slice(0, 5)
                                  .map(c => (
                                    <li 
                                      key={c.id} 
                                      onClick={() => {
                                        pickClient(c.id);
                                        setQ("");
                                      }}
                                      className="flex items-center justify-between px-4 py-2.5 cursor-pointer hover:bg-secondary transition-colors"
                                    >
                                      <div>
                                        <div className="text-sm font-bold text-foreground">{c.name}</div>
                                        <div className="text-[10px] text-muted-foreground">{maskPhone(c.whatsapp)}</div>
                                      </div>
                                      <ChevronRight className="h-3 w-3 text-muted-foreground/40" />
                                    </li>
                                  ))}
                                {clients.filter(c => 
                                  c.name.toLowerCase().includes(q.toLowerCase()) || 
                                  c.whatsapp.replace(/\D/g, "").includes(q.replace(/\D/g, ""))
                                ).length === 0 && (
                                  <li className="px-4 py-3 text-center text-xs text-[var(--muted-foreground)]">
                                    Nenhum cliente encontrado
                                  </li>
                                )}
                              </ul>
                            </div>
                          )}
                        </div>

                        {clientId ? (
                          <div className="flex items-center justify-between rounded-lg bg-primary/5 border border-primary/20 p-4 transition-all">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary border border-border text-muted-foreground/60">
                                <User className="h-5 w-5" />
                              </div>
                              <div>
                                <div className="text-sm font-bold text-foreground">{clientName}</div>
                                <div className="text-[10px] text-muted-foreground">{maskPhone(clientPhone)}</div>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={clearSelectedClient} className="text-muted-foreground hover:bg-secondary hover:text-foreground rounded-lg">Alterar</Button>
                          </div>
                        ) : (
                          <details className="group/new-client" open={!q.trim()}>
                            <summary className="flex items-center justify-between p-4 bg-secondary/20 border border-border rounded-xl cursor-pointer hover:bg-secondary/40 list-none transition-all">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                                  <Plus className="h-4 w-4 text-primary" />
                                </div>
                                <div>
                                  <div className="text-sm font-bold text-foreground">Novo Cadastro</div>
                                </div>
                              </div>
                              <ChevronDown className="h-4 w-4 text-muted-foreground/40 group-open/new-client:rotate-180 transition-transform" />
                            </summary>
                            <div className="p-4 pt-4 space-y-4 animate-in fade-in sm:p-6">
                              <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Nome Completo</Label>
                                  <Input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Ex: João Silva" className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">WhatsApp</Label>
                                  <Input value={clientPhone} onChange={(e) => setClientPhone(maskPhone(e.target.value))} placeholder="(00) 00000-0000" className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                </div>
                              </div>
                              {!createViaLink && (
                                <div className="grid gap-4 sm:grid-cols-2">
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">CPF</Label>
                                    <Input value={cpf} onChange={(e) => setCpf(maskCPF(e.target.value))} placeholder="000.000.000-00" className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                  </div>
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">E-mail</Label>
                                    <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="cliente@email.com" className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                  </div>
                                </div>
                              )}
                            </div>
                          </details>
                        )}
                      </div>
                    </Section>
                  </div>
                )}

                {(
                  <div className="space-y-6 ">
                    <Section title="Adicionar Produtos">
                      <div className="rounded-lg border border-border bg-card overflow-hidden shadow-inner">
                        <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-border">
                            {items.map((it) => (
                              <tr key={it._key}>
                                <td className="px-4 py-3 font-bold text-foreground">{it.name}</td>
                                <td className="px-4 py-3"><div className="flex items-center gap-1.5 rounded-lg bg-secondary border border-border p-1 w-fit"><button onClick={() => patch(it._key, { quantity: Math.max(1, it.quantity - 1) })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-card text-muted-foreground/60 hover:text-foreground transition-all"><Minus className="h-3 w-3" /></button><span className="num w-5 text-center text-[11px] font-bold text-foreground">{it.quantity}</span><button onClick={() => patch(it._key, { quantity: it.quantity + 1 })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-card text-muted-foreground/60 hover:text-foreground transition-all"><Plus className="h-3 w-3" /></button></div></td>
                                <td className="px-4 py-3 text-right"><button onClick={() => removeItem(it._key)} className="text-muted-foreground hover:text-destructive hover:scale-110 transition-all"><Trash2 className="h-4 w-4" /></button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <ProductCatalog
                        products={products}
                        counts={items.reduce<Record<string, number>>((acc, it) => { if (it.productId) acc[it.productId] = (acc[it.productId] ?? 0) + it.quantity; return acc; }, {})}
                        onPick={addProduct}
                      />
                    </Section>
                  </div>
                )}

                {(
                  <div className="space-y-6 ">
                    <Section title="Logística e Entrega">
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                          <button
                            onClick={() => setDeliveryType("motoboy")}
                            className={cn(
                              "flex flex-col items-center gap-2 rounded-xl border p-4 transition-all",
                              deliveryType === "motoboy" 
                                ? "border-primary bg-primary/10 text-primary" 
                                : "border-border bg-card text-muted-foreground hover:bg-secondary"
                            )}
                          >
                            <Truck className="h-6 w-6" />
                            <span className="text-xs font-bold uppercase tracking-wider">Motoboy</span>
                          </button>
                          <button
                            onClick={() => setDeliveryType("standard")}
                            className={cn(
                              "flex flex-col items-center gap-2 rounded-xl border p-4 transition-all",
                              deliveryType === "standard" 
                                ? "border-primary bg-primary/10 text-primary" 
                                : "border-border bg-card text-muted-foreground hover:bg-secondary"
                            )}
                          >
                            <Package className="h-6 w-6" />
                            <span className="text-xs font-bold uppercase tracking-wider">Transportadora</span>
                          </button>
                        </div>

                        {deliveryType === "standard" && carriers.some((c) => c.active) && (
                          <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Transportadora</Label>
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                const c = carriers.find((x) => x.id === e.target.value);
                                if (c) setDeliveryFee(c.fee);
                              }}
                              className="h-11 w-full rounded-lg border border-border bg-secondary px-3 text-sm text-foreground"
                            >
                              <option value="">Selecionar transportadora…</option>
                              {carriers.filter((c) => c.active).map((c) => (
                                <option key={c.id} value={c.id}>{c.name} — {brl(c.fee)}</option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="space-y-4 rounded-xl bg-card p-4 sm:p-6 border border-border shadow-inner">
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              {deliveryType === "motoboy" ? "Taxa de Entrega (Motoboy)" : "Taxa de Envio (Transportadora)"}
                            </Label>
                            <span className="num text-xs font-bold text-foreground">{brl(deliveryFee)}</span>
                          </div>
                          <div className="flex gap-2">
                            <Input 
                              type="number" 
                              value={deliveryFee || ""} 
                              onChange={(e) => setDeliveryFee(Number(e.target.value))}
                              placeholder="R$ 0,00"
                              className="h-11 flex-1 border-border bg-secondary text-foreground rounded-lg focus:bg-secondary/80" 
                            />
                            {deliveryType === "motoboy" && (
                              <Button 
                                type="button"
                                variant="outline"
                                className="h-11 border-border bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
                                onClick={async () => {
                                  if (!street || !city || !state) return toast.error("Preencha o endereço para calcular");
                                  const address = `${street}, ${number}, ${neighborhood}, ${city}, ${state}`;
                                  try {
                                    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`);
                                    const data = await res.json();
                                    if (data && data[0]) {
                                      const cLat = Number(data[0].lat);
                                      const cLng = Number(data[0].lon);
                                      
                                      // Get base settings from context if possible or just use current hook
                                      // Since we don't have deliveryBase in this component yet, we should fetch it or pass it.
                                      // I will add the useDeliveryBase hook call to OrdersTab.
                                      // For now, let's assume we'll trigger a re-render by calling a function that exists.
                                      toast.info("Geolocalizando endereço...");
                                      window.dispatchEvent(new CustomEvent('auravit:calculate-delivery', { detail: { lat: cLat, lng: cLng } }));
                                    } else {
                                      toast.error("Não foi possível encontrar as coordenadas deste endereço.");
                                    }
                                  } catch (e) {
                                    toast.error("Erro ao geolocalizar endereço.");
                                  }
                                }}
                              >
                                <MapPin className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>


                        {!createViaLink && (
                          <Section title="Endereço de Entrega" className="pt-4">
                            <div className="space-y-4">
                              <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">CEP</Label>
                                  <Input 
                                    value={cep} 
                                    onChange={(e) => {
                                      const masked = maskCEP(e.target.value);
                                      setCep(masked);
                                      if (digitsOnly(masked).length === 8) {
                                        // Auto-fetch CEP
                                        fetch(`https://viacep.com.br/ws/${digitsOnly(masked)}/json/`)
                                          .then(r => r.json())
                                          .then(j => {
                                            if (j.erro) return;
                                            setStreet(j.logradouro || "");
                                            setNeighborhood(j.bairro || "");
                                            setCity(j.localidade || "");
                                            setState(j.uf || "");
                                          })
                                          .catch(console.error);
                                      }
                                    }} 
                                    placeholder="00000-000" 
                                    className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"

                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Rua</Label>
                                  <Input value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Logradouro" className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                </div>
                              </div>
                              <div className="grid gap-4 sm:grid-cols-3">
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Número</Label>
                                  <Input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="123" className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                </div>
                                <div className="space-y-2 sm:col-span-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Bairro</Label>
                                  <Input value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Bairro" className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                </div>
                              </div>
                              <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Complemento (opcional)</Label>
                                  <Input value={complement} onChange={(e) => setComplement(e.target.value)} placeholder="Apto, bloco..." className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Ponto de referência (opcional)</Label>
                                  <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Próximo à praça, portão azul..." className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" />
                                </div>
                              </div>
                            </div>
                          </Section>
                        )}
                      </div>
                    </Section>
                  </div>
                )}

                {(
                  <div className="space-y-6 ">
                    <Section title="Resumo do Pedido">
                      <div className="space-y-6">
                        <div className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-2xl space-y-4">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Subtotal</span>
                            <span className="num font-bold text-foreground">{brl(totals.subtotal)}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Entrega ({deliveryType === "motoboy" ? "Motoboy" : "Transportadora"})</span>
                            <span className="num font-bold text-foreground">{brl(deliveryFee)}</span>
                          </div>
                          
                          <div className="pt-4 border-t border-border space-y-4">
                            <div className="flex items-center justify-between">
                              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Aplicar Desconto</Label>
                              <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
                                <SelectTrigger className="h-8 w-32 border-border bg-secondary text-[10px] uppercase font-bold tracking-wider text-foreground rounded-lg">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="border-border bg-popover ">
                                  <SelectItem value="none" className="text-xs focus:bg-secondary focus:text-foreground rounded-lg text-muted-foreground">Sem desconto</SelectItem>
                                  <SelectItem value="amount" className="text-xs focus:bg-secondary focus:text-foreground rounded-lg text-muted-foreground">Valor Fixo (R$)</SelectItem>
                                  <SelectItem value="percent" className="text-xs focus:bg-secondary focus:text-foreground rounded-lg text-muted-foreground">Percentual (%)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            {dt !== "none" && (
                              <div className="flex items-center gap-2 animate-in fade-in zoom-in-95">
                                <div className="relative flex-1">
                                  {dt === "amount" ? (
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">R$</span>
                                  ) : (
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">%</span>
                                  )}
                                    <Input 
                                      type="number" 
                                      value={dv || ""} 
                                      onChange={(e) => setDv(Number(e.target.value))}
                                      className={cn(
                                        "h-10 border-border bg-secondary text-xs text-foreground transition-all focus:bg-secondary/80",
                                        dt === "amount" ? "pl-9" : "pr-9"
                                      )} 
                                    />
                                </div>
                              </div>
                            )}

                            {totals.discountAmount > 0 && (
                              <div className="flex items-center justify-between text-sm text-destructive">
                                <span>Desconto aplicado</span>
                                <span className="num font-bold">-{brl(totals.discountAmount)}</span>
                              </div>
                            )}
                          </div>

                          <div className="pt-4 border-t border-primary/20 flex items-center justify-between">
                            <span className="text-base font-bold text-foreground">Total Final</span>
                            <span className="num text-2xl font-bold text-primary">{brl(totals.total)}</span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Observações do Pedido</Label>
                          <Textarea 
                            value={notes} 
                            onChange={(e) => setNotes(e.target.value)} 
                            placeholder="Adicione observações importantes sobre o pedido ou entrega..." 
                            className="h-24 bg-secondary border-border text-foreground transition-all focus:bg-secondary/80 resize-none" 
                          />
                        </div>

                        {!createViaLink && (
                          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Forma de pagamento</Label>
                            <div className="grid grid-cols-3 gap-2">
                              {(["pix", "cartao", "dinheiro"] as PaymentMethod[]).map((method) => (
                                <Button key={method} type="button" variant={paymentMethod === method ? "default" : "outline"} onClick={() => setPaymentMethod(method)}>
                                  {method === "pix" ? "Pix" : method === "cartao" ? "Cartão" : "Dinheiro"}
                                </Button>
                              ))}
                            </div>
                            {paymentMethod === "cartao" && (
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => {
                                  const charge = calculateCreditCharge(totals.total, count, appSettings as unknown as Record<string, unknown>).charge;
                                  return (
                                    <Button key={count} type="button" variant={installments === count ? "default" : "outline"} className="h-auto flex-col py-2" onClick={() => setInstallments(count)}>
                                      <span>{count}x de {brl(charge / count)}</span>
                                      <span className="text-[9px] opacity-70">Cobrar {brl(charge)}</span>
                                    </Button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status do Pedido</Label>
                            <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                              <SelectTrigger className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="border-border bg-popover ">
                                {STATUSES.map(s => (
                                  <SelectItem key={s} value={s} className="text-xs rounded-lg focus:bg-secondary focus:text-foreground text-muted-foreground">{ORDER_STATUS_LABEL[s]}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Data do Pedido</Label>
                            <Input 
                              type="datetime-local" 
                              value={orderDate} 
                              onChange={(e) => setOrderDate(e.target.value)}
                              className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80" 
                            />
                          </div>
                        </div>
                      </div>
                    </Section>
                  </div>
                )}
              </div>
              <aside className="hidden lg:block">
                <div className="glass-strong sticky top-0 space-y-4 rounded-3xl border border-border/60 p-6">
                  <h3 className="font-display text-base font-bold">Resumo</h3>
                  <div className="space-y-2 text-sm">
                    {items.length === 0 && <p className="text-xs text-muted-foreground">Nenhum produto adicionado.</p>}
                    {items.map((it) => (
                      <div key={it._key} className="flex justify-between gap-2"><span className="truncate text-muted-foreground">{it.quantity}× {it.name}</span></div>
                    ))}
                  </div>
                  <div className="space-y-2 border-t border-border/60 pt-4 text-sm">
                    <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="num font-semibold">{brl(totals.subtotal)}</span></div>
                    {totals.discountAmount > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Desconto</span><span className="num font-semibold">-{brl(totals.discountAmount)}</span></div>}
                    <div className="flex justify-between"><span className="text-muted-foreground">Entrega</span><span className="num font-semibold">{brl(deliveryFee)}</span></div>
                  </div>
                  <div className="flex items-end justify-between border-t border-border/60 pt-4">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">Total</span>
                    <span className="num text-2xl font-bold text-primary">{brl(totals.total)}</span>
                  </div>
                  {!createViaLink && paymentMethod && (
                    <p className="text-xs text-muted-foreground">Pagamento: {paymentMethod === "pix" ? "Pix" : paymentMethod === "cartao" ? `Cartão ${installments ?? 1}x` : "Dinheiro"}</p>
                  )}
                </div>
              </aside>
            </div>
          </div>

          <DialogFooter className="shrink-0 z-10 border-t border-border bg-background px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex w-full flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
              <Button 
                variant="ghost" 
                onClick={onClose}
                className="text-muted-foreground hover:bg-secondary hover:text-foreground transition-all"
              >
                Cancelar
              </Button>
              
              <Button 
                onClick={submit}
                disabled={saving} 
                className="h-11 w-full rounded-lg bg-primary font-bold text-primary-foreground hover:bg-primary/90 sm:rounded-full disabled:opacity-60 transition-all border-none shadow-lg shadow-primary/10 sm:w-auto sm:min-w-[180px]"
              >
                {saving ? "Salvando..." : isEdit ? "Salvar alterações" : `Criar pedido · ${brl(totals.total)}`}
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
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const scrollRef = useRef<HTMLUListElement>(null);

  const filtered = products.filter((p) => 
    p.available && 
    (p.name.toLowerCase().includes(term.toLowerCase()) || 
     (p.brand && p.brand.toLowerCase().includes(term.toLowerCase())))
  ).slice(0, 10);

  useEffect(() => {
    setActiveIndex(-1);
  }, [term]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (selectedProduct) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex(prev => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      const p = filtered[activeIndex];
      if (p) onSelect(p);
    }
  };

  const onSelect = (p: Product) => {
    const variants = [];
    variants.push({ id: "box", label: "Caixa", price: p.price });
    if (hasAmpouleVariant(p)) {
      variants.push({ id: "unit", label: "Ampola", price: p.ampoulePrice! });
    }

    if (variants.length === 1) {
      onPick(p.id, variants[0].id as "box" | "unit");
      setTerm("");
      setSelectedProduct(null);
    } else {
      setSelectedProduct(p);
    }
  };

  return (
    <div className="w-full">
      {!selectedProduct ? (
        <div className="relative w-full max-w-xl mx-auto group">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
            <Input 
              placeholder="Buscar produto por nome ou código..." 
              value={term} 
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-14 w-full border-border bg-muted/20 pl-12 pr-10 text-base text-foreground placeholder:text-muted-foreground focus:bg-muted/30 focus:ring-0 rounded-lg transition-all"

              autoFocus
            />
            {term && (
              <button 
                onClick={() => setTerm("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {term && (
            <div className="absolute left-0 top-full z-[100] mt-2 w-full overflow-hidden rounded-lg border border-border bg-popover shadow-2xl animate-in fade-in slide-in-from-top-2">
              <ul ref={scrollRef} className="max-h-[300px] overflow-y-auto py-2">
                {filtered.map((p, i) => (
                  <li 
                    key={p.id} 
                    onClick={() => onSelect(p)}
                    className={cn(
                      "flex items-center justify-between px-4 py-3 cursor-pointer transition-colors rounded-lg mx-1",
                      i === activeIndex ? "bg-primary/10 text-foreground" : "hover:bg-accent/50 text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted/20 text-muted-foreground border border-border/50">
                        <Package className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold">{p.name}</div>
                        <div className="text-[10px] text-muted-foreground uppercase tracking-wider">{p.brand}</div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </li>
                ))}
                {filtered.length === 0 && (
                  <li className="px-4 py-8 text-center">
                    <div className="text-sm text-muted-foreground mb-4">Nenhum produto encontrado</div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="border-border/50 text-xs font-bold uppercase tracking-wider hover:bg-accent/50"
                      onClick={() => {
                        toast.info("Use o botão 'Novo Produto' na aba de Cadastro");
                      }}
                    >
                      Cadastrar novo produto
                    </Button>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 sm:p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-display text-xl text-foreground">{selectedProduct.name}</h3>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">{selectedProduct.brand}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedProduct(null)} className="rounded-lg hover:bg-muted">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Selecione a apresentação</p>
            
            <div className="space-y-3 mb-8">
              <label className="relative flex cursor-pointer items-center justify-between rounded-lg border border-border bg-muted/10 p-4 transition-all hover:bg-muted/20 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/20 border border-border/50 text-muted-foreground">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-foreground">Caixa</div>
                    <div className="text-[10px] text-muted-foreground">1 unidade</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-primary">{brl(selectedProduct.price)}</span>
                  <input type="radio" name="presentation" value="box" defaultChecked className="h-4 w-4 accent-primary" />
                </div>
              </label>

              {hasAmpouleVariant(selectedProduct) && (
                <label className="relative flex cursor-pointer items-center justify-between rounded-lg border border-border bg-muted/10 p-4 transition-all hover:bg-muted/20 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/20 border border-border/50 text-muted-foreground">
                      <div className="h-5 w-5 rotate-45 border-2 border-current rounded-lg flex items-center justify-center">
                        <div className="h-2 w-2 bg-current rounded-lg" />
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">Ampola</div>
                      <div className="text-[10px] text-muted-foreground">1 unidade</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold text-primary">{brl(selectedProduct.ampoulePrice!)}</span>
                    <input type="radio" name="presentation" value="unit" className="h-4 w-4 accent-primary" />
                  </div>
                </label>
              )}
            </div>

            <Button 
              className="w-full h-12 rounded-lg bg-primary font-bold text-primary-foreground shadow-lg shadow-primary/10 border border-primary/20 hover:bg-primary/90 transition-all"
              onClick={() => {
                const checked = document.querySelector('input[name="presentation"]:checked') as HTMLInputElement;
                onPick(selectedProduct.id, checked.value as "box" | "unit");
                setTerm("");
                setSelectedProduct(null);
              }}
            >
              Confirmar seleção
            </Button>
          </div>
        </div>
      )}
    </div>

  );
}









