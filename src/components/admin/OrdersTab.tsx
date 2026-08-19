import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { 
  ChevronDown, History, MessageSquareText, Pencil, Percent, Plus, Search, Trash2, X, Package, 
  UserPlus, Minus, User, Phone, CreditCard, Mail, MapPin, Building, ChevronRight, Check,
  AlertCircle, ArrowRight, LayoutList, Link, Copy, CheckCircle2, ShoppingBag, Truck, FileText
} from "lucide-react";

import { toast } from "sonner";
import { cn } from "@/lib/utils";

import type { DiscountType, Order, OrderItem, OrderStatus, Product, Client } from "@/types";
import type { OrderInput } from "@/services/db";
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
import { Switch } from "@/components/ui/switch";

import {
  useOrders, useOrderMutations, useProducts, useClients, useClientMutations, useAppSettings
} from "@/hooks/useDb";
import { OrderMessageDialog } from "./OrderMessageDialog";
import { OrderForm } from "./OrderForm";
import { OrderMessageDropdown } from "./OrderMessageDropdown";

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

// Helper for link dialog is defined below


function StepIndicator({ current }: { current: number }) {
  const steps = ["Cliente", "Itens", "Entrega", "Resumo"];
  return (
    <div className="flex items-center justify-between px-2 mb-10">
      {steps.map((step, i) => (
        <div key={step} className="flex flex-1 items-center">
          <div className="flex flex-col items-center gap-2 relative z-10">
            <div className={cn(
              "h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300",
              i < current ? "bg-[#1683f7] text-white shadow-[0_0_15px_rgba(22,131,247,0.4)]" : 
              i === current ? "border-2 border-[#1683f7] text-[#1683f7] bg-[#1683f7]/5" : 
              "bg-white/5 text-[#8b9198] border border-white/10"
            )}>
              {i < current ? <Check className="h-4 w-4" /> : i + 1}
            </div>
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-widest absolute -bottom-6 whitespace-nowrap",
              i === current ? "text-[#1683f7]" : "text-[#8b9198]"
            )}>
              {step}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className="flex-1 h-[2px] mx-2 bg-white/5 relative top-[-10px]">
              <div className={cn(
                "h-full bg-[#1683f7] transition-all duration-500",
                i < current ? "w-full" : "w-0"
              )} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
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
  const [linkOrder, setLinkOrder] = useState<Order | null>(null);
  const [historyFor, setHistoryFor] = useState<Order | null>(null);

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
            className="h-9 border-white/10 bg-white/5 text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10 pl-9 text-sm" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`h-8 rounded-md px-2.5 text-[11.5px] font-semibold uppercase tracking-wider transition ${
                filter === s ? "bg-white/10 text-white shadow-[0_4px_12px_rgba(255,255,255,0.05)]"
                  : "border border-white/10 bg-white/5 text-[#8b9198] hover:bg-white/10 hover:text-[#f1f3f5]"}`}>
              {s === "all" ? "Todos" : LABEL[s]}
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <Button onClick={() => setCreating(true)} className="h-9 bg-white/10 hover:bg-white/15 text-white border border-white/10 shadow-lg backdrop-blur-sm">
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
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {weekOrders.map((o) => {
                  const open = expanded === o.id;
                  const { profit, margin } = computeOrderProfit(o, products);
                  const profitTone = "text-white/60";
                  return (
                    <li key={o.id} className="surface surface-hover overflow-hidden h-full flex flex-col">
                      <div className="flex flex-col p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex-shrink-0 grid h-9 w-9 place-items-center rounded-full bg-white/5 font-bold text-xs text-white/40">
                              {o.clientName.slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold text-[#f1f3f5]">{o.clientName}</div>
                              <div className="num mt-0.5 text-[10px] text-[#8b9198] whitespace-nowrap">
                                {formatDate(o.createdAt)}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-shrink-0 items-center gap-2">
                            <StatusBadge status={o.status} className="scale-90 origin-right" />
                            <button onClick={() => setExpanded(open ? null : o.id)} className="p-1 text-[#8b9198]">
                              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3">
                          <div className="num text-xs font-bold text-[#f1f3f5]">
                            {brl(o.total)}
                            {o.discountAmount > 0 && <span className="ml-2 text-[10px] font-normal text-white/40">−{brl(o.discountAmount)}</span>}
                          </div>
                          <div className="num text-[10px] font-medium text-white/60">
                            Lucro {brl(profit)}
                          </div>
                        </div>

                        {o.deliveryDate && (
                          <div className="mt-2 text-[10px] text-white/40 italic">
                            Entrega {formatDeliveryLabel(o.deliveryDate)}
                          </div>
                        )}

                        <div className="mt-4 flex items-center gap-2 overflow-x-hidden">
                          <WhatsAppButton
                            phone={o.clientPhone}
                            className="h-9 w-9 shrink-0 rounded-xl shadow-none border border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
                          />
                          <div className="flex items-center gap-0.5">
                            {o.origin === 'link' && o.status === 'waiting_client' && (
                              <button onClick={() => setLinkOrder(o)} className="rounded-lg p-1.5 text-[#1683F7] transition hover:bg-[#1683F7]/10" title="Link do Pedido">
                                <Link className="h-4 w-4" />
                              </button>
                            )}
                            <OrderMessageDropdown order={o} />
                            <button onClick={() => setHistoryFor(o)} className="rounded-lg p-1.5 text-[#8b9198] transition hover:bg-white/[0.08]" title="Histórico">
                              <History className="h-4 w-4" />
                            </button>
                            <button onClick={() => setMessageFor(o)} className="rounded-lg p-1.5 text-[#8b9198] transition hover:bg-white/[0.08]" title="Mensagem">
                              <MessageSquareText className="h-4 w-4" />
                            </button>
                            <button onClick={() => setEditing(o)} className="rounded-lg p-1.5 text-[#8b9198] transition hover:bg-white/[0.08]" title="Editar">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => setToDelete(o)} className="rounded-lg p-1.5 text-[#8b9198] transition hover:bg-[#ff4d4d]/10 hover:text-[#ff4d4d]" title="Excluir">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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

      <OrderLinkDialog
        open={!!linkOrder}
        order={linkOrder}
        onClose={() => setLinkOrder(null)}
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
      <DialogContent className="admin-shell-content glass-strong max-w-md">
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
                  <div className={`h-3 w-3 rounded-full border-2 border-white/20 mt-1.5 ${i === 0 ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.3)]' : 'bg-transparent'}`} />
                  {i < history.length - 1 && <div className="w-px flex-1 bg-white/10 mt-1" />}
                </div>
                <div className="pb-6">
                  <div className="text-xs font-bold text-foreground uppercase tracking-wider">{ORDER_STATUS_LABEL[h.status]}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    {formatDate(h.createdAt)} às {new Date(h.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  {h.changedByName && (
                    <div className="text-[10px] text-white/40 mt-1">Atualizado por: {h.changedByName}</div>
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

function OrderLinkDialog({
  open, order, onClose
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  if (!order) return null;

  const orderLink = `${window.location.origin}/pedido/${order.secureToken}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(orderLink);
    setCopied(true);
    toast.success("Link copiado!");
    setTimeout(() => setCopied(false), 2000);
  };

  const shareViaWhatsApp = () => {
    const text = encodeURIComponent(`Olá ${order.clientName}, criei um pedido para você! 🛍️\n\nPor favor, acesse o link abaixo para conferir os itens, preencher seus dados de entrega e escolher a forma de pagamento:\n\n${orderLink}\n\nAguardamos sua confirmação! 🙏`);
    window.open(`https://wa.me/${digitsOnly(order.clientPhone)}?text=${text}`, "_blank");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-shell-content glass-strong max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            <Link className="h-5 w-5 text-[#1683F7]" />
            Link do Pedido
          </DialogTitle>
        </DialogHeader>
        
        <div className="mt-6 space-y-6">
          <div className="bg-[#1B1E22] border border-white/10 p-4 rounded-xl space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Link de acesso exclusivo</div>
            <div className="flex gap-2">
              <div className="flex-1 bg-[#15171A] border border-white/5 rounded-lg px-3 py-2 text-[10px] text-[#F1F3F5] truncate select-all">
                {orderLink}
              </div>
              <Button size="icon" variant="ghost" onClick={copyToClipboard} className="h-8 w-8 text-[#1683F7] hover:bg-[#1683F7]/10">
                {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <Button onClick={shareViaWhatsApp} className="w-full bg-[#25D366] hover:bg-[#25D366]/90 text-white font-bold h-11 rounded-xl shadow-lg border-none">
              Enviar via WhatsApp
            </Button>
            <Button variant="ghost" onClick={onClose} className="w-full text-[#A1A7AE] hover:text-[#F1F3F5] hover:bg-white/5">
              Fechar
            </Button>
          </div>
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
    <div className="border-t border-white/5 bg-white/[0.01] p-4 animate-in fade-in slide-in-from-top-2">
      <div className="space-y-4">
        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between rounded-xl bg-white/[0.03] p-3 border border-white/5">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f1f3f5]">{it.name}</div>
                <div className="num text-[10px] text-[#8b9198]">
                  {it.quantity} × {brl(it.price)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-lg bg-white/5 p-1">
                  <button onClick={() => patchItem(it.id!, { quantity: Math.max(1, it.quantity - 1) })} className="grid h-6 w-6 place-items-center rounded-md hover:bg-white/10 text-white/40 hover:text-white"><Minus className="h-3 w-3" /></button>
                  <span className="num w-5 text-center text-[11px] font-bold text-[#f1f3f5]">{it.quantity}</span>
                  <button onClick={() => patchItem(it.id!, { quantity: it.quantity + 1 })} className="grid h-6 w-6 place-items-center rounded-md hover:bg-white/10 text-white/40 hover:text-white"><Plus className="h-3 w-3" /></button>
                </div>
                <div className="num text-xs font-bold text-[#f1f3f5]">{brl(it.lineTotal || 0)}</div>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/5 mt-2">
          <div className="flex items-center gap-2">
            <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
              <SelectTrigger className="h-8 w-24 border-white/10 bg-white/5 text-[10px] uppercase font-bold tracking-wider text-[#f1f3f5]"><SelectValue /></SelectTrigger>
              <SelectContent className="border-white/10 bg-[#1B1E22] backdrop-blur-xl rounded-2xl p-1">
                <SelectItem value="none" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">Sem desc.</SelectItem>
                <SelectItem value="amount" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">Valor (R$)</SelectItem>
                <SelectItem value="percent" className="text-xs focus:bg-white/10 focus:text-white rounded-xl">Perc. (%)</SelectItem>
              </SelectContent>
            </Select>
            {dt !== "none" && (
              <Input type="number" min={0} value={dv} onChange={(e) => setDv(Number(e.target.value))} className="h-8 w-20 border-white/10 bg-white/5 text-xs text-[#f1f3f5]" />
            )}
          </div>
          <div className="text-right">
            <div className="num text-xs font-bold text-[#f1f3f5]">{brl(totals.total)}</div>
            <div className="num text-[10px] font-medium text-white/60">Lucro {brl(profit)} ({Math.round(margin * 100)}%)</div>
          </div>
        </div>

        {changed && (
          <Button size="sm" onClick={() => onSaveDiscount(items, dt, dv)} className="w-full h-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-bold shadow-lg">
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
  const [currentStep, setCurrentStep] = useState(0);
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
  const [createViaLink, setCreateViaLink] = useState(false);




  const totals = computeOrderTotals(items, dt, dv, deliveryFee);

  const reset = () => {
    setCurrentStep(0);
    setClientId(null); setClientName(""); setClientPhone("");
    setEmail(""); setCpf(""); setCep(""); setStreet(""); setNumber("");
    setComplement(""); setNeighborhood(""); setCity(""); setState("");

    setItems([]); setDt("none"); setDv(0); setDeliveryFee(0); setStatus("pending"); setNotes("");
    setOrderDate(toLocalDateTimeInput(new Date()));
    setDeliveryDate("");
    setCreateViaLink(false);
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
        neighborhood: neighborhood?.trim() || "",
        city: city?.trim() || "",
        state: state?.trim() || "",
      } as any);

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
            <StepIndicator current={currentStep} />
          </DialogHeader>


          <div className="flex-1 overflow-y-auto bg-[#15171A] px-6 py-8">
            <div className="mx-auto max-w-2xl space-y-12">
              {/* CONFIGURAÇÃO DE LINK */}
              {!isEdit && (
                <div className="rounded-2xl border border-white/10 bg-[#1B1E22] p-5 space-y-3 shadow-xl mb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1683F7]/10 text-[#1683F7]">
                        <Link className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#F1F3F5]">Pedido por Link</div>
                        <div className="text-[10px] text-[#8b9198]">Enviar para o cliente preencher dados e pagar</div>
                      </div>
                    </div>
                    <Switch
                      checked={createViaLink}
                      onCheckedChange={setCreateViaLink}
                    />
                  </div>
                  {createViaLink && (
                    <div className="rounded-xl bg-blue-500/5 p-3 text-[10px] leading-relaxed text-[#1683F7] border border-[#1683F7]/10">
                      O pedido será criado como <strong>Aguardando Cliente</strong>. Você receberá um link exclusivo para compartilhar.
                    </div>
                  )}
                </div>
              )}

              {/* CLIENTE */}
              <Section title="Cliente">
                {createViaLink && (
                  <div className="rounded-xl bg-blue-500/5 p-4 text-[11px] leading-relaxed text-[#1683F7] border border-[#1683F7]/10 mb-2">
                    <strong>Modo Pedido por Link:</strong> Preencha apenas o <strong>Nome</strong> e o <strong>WhatsApp</strong> do cliente. O restante dos dados será preenchido pelo próprio cliente ao acessar o link.
                  </div>
                )}
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                    <Input 
                      placeholder="Buscar cliente cadastrado por nome ou WhatsApp..." 
                      onChange={(e) => {
                        const val = e.target.value;
                        const search = val.toLowerCase();
                        const searchDigits = val.replace(/\D/g, "");
                        const c = clients.find((x) => 
                          x.name.toLowerCase().includes(search) || 
                          (searchDigits && x.whatsapp.replace(/\D/g, "").includes(searchDigits))
                        );
                        if (c) pickClient(c.id);
                      }}
                      className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5] placeholder:text-[#8b9198]" 
                    />
                  </div>
                  
                  {clientId && (
                    <div className="flex items-center justify-between rounded-xl bg-[#1683F7]/5 border border-[#1683F7]/20 p-4 animate-in fade-in zoom-in-95">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-white/40">
                          <User className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#F1F3F5]">{clientName}</div>
                          <div className="text-[10px] text-[#8b9198]">{clientPhone}</div>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => { setClientId(null); setClientName(""); setClientPhone(""); }} className="text-[#8b9198] hover:text-[#F1F3F5]">
                        Alterar
                      </Button>
                    </div>
                  )}

                  {!clientId && (
                    <details className="group/new-client">
                      <summary className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/5 rounded-2xl cursor-pointer hover:bg-white/5 transition-colors list-none">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-[#1683F7]/10 flex items-center justify-center">
                            <Plus className="h-4 w-4 text-[#1683F7]" />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#f1f3f5]">Cadastrar Novo Cliente</div>
                            <div className="text-[10px] text-[#8b9198]">Se o cliente não existir, clique aqui</div>
                          </div>
                        </div>
                        <ChevronDown className="h-4 w-4 text-[#8b9198] group-open/new-client:rotate-180 transition-transform" />
                      </summary>
                      
                      <div className="p-6 pt-4 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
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

                      {!createViaLink && (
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
                      )}

                      {!createViaLink && (
                        <>
                          <div className="h-px bg-white/5 my-2" />
                          <h4 className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Endereço de Entrega</h4>
                        </>
                      )}

                      {!createViaLink && (
                        <>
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
                        </>
                      )}
                    </div>
                  </details>
                )}
              </div>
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
                  {!createViaLink && (
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Status</Label>
                      <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                        <SelectTrigger className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#1B1E22] backdrop-blur-xl rounded-2xl p-1">
                          {STATUSES.map((s) => (<SelectItem key={s} value={s} className="text-xs focus:bg-white/10 focus:text-white rounded-xl">{LABEL[s]}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {!createViaLink && (
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa de Entrega</Label>
                      <Input type="number" min={0} step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(Math.max(0, Number(e.target.value) || 0))} className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                    </div>
                  )}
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
              <Button variant="ghost" onClick={onClose} className="text-[#8b9198] hover:bg-white/5 hover:text-[#f1f3f5]">Cancelar</Button>
              <Button onClick={submit} disabled={saving} className="h-11 min-w-[180px] rounded-xl bg-[#1683f7] font-bold text-white shadow-[0_8px_20px_-8px_rgba(22,131,247,0.5)] hover:bg-[#1683f7]/90 disabled:opacity-60">
                {saving ? "Salvando..." : isEdit ? "Salvar alterações" : "Confirmar e criar pedido →"}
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
        <Button variant="ghost" className="h-8 gap-2 text-xs text-[#1683F7] hover:bg-[#1683F7]/10">
          <Plus className="h-3 w-3" /> Adicionar
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 border-white/10 bg-[#1B1E22] p-2 backdrop-blur-xl rounded-2xl shadow-2xl">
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








