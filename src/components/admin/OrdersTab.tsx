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
import { brl, digitsOnly, formatDate, maskPhone, maskCPF, maskCEP } from "@/utils/format";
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
  useOrders, useOrderMutations, useProducts, useClients, useClientMutations, useAppSettings, useDeliveryBase, useDeliveryRules
} from "@/hooks/useDb";

import { OrderMessageDialog } from "./OrderMessageDialog";
import { OrderForm } from "./OrderForm";
import { OrderMessageDropdown } from "./OrderMessageDropdown";
import { OrderLinkDialog } from "./OrderLinkDialog";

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
              "h-9 w-9 rounded-md flex items-center justify-center text-xs font-bold transition-all duration-300",
              i < current ? "bg-[#3B82F6] text-white" : 
              i === current ? "border-2 border-[#3B82F6] text-[#3B82F6] bg-[#3B82F6]/5" : 
              "bg-[#121519] text-[#A7ADB5] border border-[#282D33]"
            )}>
              {i < current ? <Check className="h-4 w-4" /> : i + 1}
            </div>
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-widest absolute -bottom-6 whitespace-nowrap",
              i === current ? "text-[#3B82F6]" : "text-[#8b9198]"
            )}>
              {step}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className="flex-1 h-[2px] mx-2 bg-[#282D33] relative top-[-10px]">
              <div className={cn(
                "h-full bg-[#3B82F6] transition-all duration-500",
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
        <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[#A7ADB5]">{title}</h3>
        {description && <p className="mt-1 text-[11px] text-[#8b9198]/80">{description}</p>}
        <div className="mt-3 h-px bg-[#282D33]" />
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
    <div className="space-y-6 text-[#A7ADB5]">
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por cliente ou telefone..."
            className="h-9 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] focus:bg-[#121519] pl-9 text-sm" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`h-8 rounded-md px-2.5 text-[11.5px] font-semibold uppercase tracking-wider transition ${
                filter === s ? "bg-[#3B82F6] text-white"
                  : "border border-[#282D33] bg-[#121519] text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5]"}`}>
              {s === "all" ? "Todos" : LABEL[s]}
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <Button 
            onClick={() => setCreating(true)} 
            className="h-9 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md shadow-lg shadow-blue-500/10 transition-all px-6"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Novo pedido
          </Button>

        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface p-12 text-center text-sm text-[#A7ADB5] border border-dashed border-[#282D33] !bg-[#121519] !rounded-lg">Nenhum pedido encontrado.</div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedOrders).map(([week, weekOrders]) => (
            <div key={week} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#282D33]" />
                <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#A7ADB5]">{week}</h3>
                <div className="h-px flex-1 bg-[#282D33]" />
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {weekOrders.map((o) => {
                  const open = expanded === o.id;
                  const { profit, margin } = computeOrderProfit(o, products);
                  const profitTone = "text-white/60";
                  return (
                    <li key={o.id} className="surface surface-hover overflow-hidden h-full flex flex-col !bg-[#1B1E22] !border-[#282D33] !rounded-lg">
                      <div className="flex flex-col p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex-shrink-0 grid h-8 w-8 place-items-center rounded-md bg-[#121519] border border-[#282D33] font-bold text-xs text-[#A7ADB5]">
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
                            <StatusBadge status={o.status} className="scale-90 origin-right !rounded-md" />
                            <button onClick={() => setExpanded(open ? null : o.id)} className="p-1 text-[#8b9198]">
                              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[#282D33] pt-3">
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
                            className="h-9 w-9 shrink-0 rounded-md border border-[#282D33] bg-[#121519] text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5] transition-colors"
                          />
                          <div className="flex items-center gap-0.5">
                            {o.origin === 'link' && o.status === 'waiting_client' && (
                              <button onClick={() => setLinkOrder(o)} className="rounded-lg p-1.5 text-[#3B82F6] transition hover:bg-[#3B82F6]/10" title="Link do Pedido">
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


                      {open && <OrderExpanded order={o} products={products} onSaveDiscount={(items, dt, dv) => setDiscount.mutateAsync({ id: o.id, items, discountType: dt, discountValue: dv }).then(() => toast.success("Descontos atualizados", { className: "admin-shell-content bg-[#22262B] border border-[#282D33] text-white rounded-md" }))} />}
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
      <DialogContent className="admin-shell-content bg-[#22262B] border border-[#282D33] max-w-md rounded-lg shadow-2xl">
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
                  <div className={`h-2.5 w-2.5 rounded-sm border border-white/20 mt-1.5 ${i === 0 ? 'bg-[#3B82F6]' : 'bg-transparent'}`} />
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
      <DialogContent className="admin-shell-content bg-[#1B1E22] border border-white/5 max-w-md rounded-lg shadow-2xl">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            <Link className="h-5 w-5 text-[#3B82F6]" />
            Link do Pedido
          </DialogTitle>
        </DialogHeader>
        
        <div className="mt-6 space-y-6">
          <div className="bg-white/5 border border-white/5 p-4 rounded-lg space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Link de acesso exclusivo</div>
            <div className="flex gap-2">
              <div className="flex-1 bg-[#15171A] border border-white/5 rounded-lg px-3 py-2 text-[10px] text-[#F1F3F5] truncate select-all">
                {orderLink}
              </div>
              <Button size="icon" variant="ghost" onClick={copyToClipboard} className="h-8 w-8 text-[#3B82F6] hover:bg-[#3B82F6]/10">
                {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <Button onClick={shareViaWhatsApp} className="w-full bg-[#25D366] hover:bg-[#25D366]/90 text-white font-bold h-11 rounded-lg shadow-lg border-none transition-all">
              Enviar via WhatsApp
            </Button>
            <Button variant="ghost" onClick={onClose} className="w-full text-[#A1A7AE] hover:text-[#F1F3F5] hover:bg-white/5 rounded-lg">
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
            <li key={it.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] p-3 border border-white/5">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f1f3f5]">{it.name}</div>
                <div className="num text-[10px] text-[#8b9198]">
                  {it.quantity} × {brl(it.price)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-lg bg-white/5 p-1">
                  <button onClick={() => patchItem(it.id!, { quantity: Math.max(1, it.quantity - 1) })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><Minus className="h-3 w-3" /></button>
                  <span className="num w-5 text-center text-[11px] font-bold text-[#f1f3f5]">{it.quantity}</span>
                  <button onClick={() => patchItem(it.id!, { quantity: it.quantity + 1 })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><Plus className="h-3 w-3" /></button>
                </div>
                <div className="num text-xs font-bold text-[#f1f3f5]">{brl(it.lineTotal || 0)}</div>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#282D33] mt-2">
          <div className="flex items-center gap-2">
            <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
              <SelectTrigger className="h-8 w-24 border-[#282D33] bg-[#121519] text-[10px] uppercase font-bold tracking-wider text-[#F1F3F5]"><SelectValue /></SelectTrigger>
              <SelectContent className="border-[#282D33] bg-[#22262B] rounded-md p-1 shadow-2xl">
                <SelectItem value="none" className="text-xs focus:bg-[#282D33] focus:text-white rounded-md">Sem desc.</SelectItem>
                <SelectItem value="amount" className="text-xs focus:bg-[#282D33] focus:text-white rounded-md">Valor (R$)</SelectItem>
                <SelectItem value="percent" className="text-xs focus:bg-[#282D33] focus:text-white rounded-md">Perc. (%)</SelectItem>
              </SelectContent>
            </Select>
            {dt !== "none" && (
              <Input type="number" min={0} value={dv} onChange={(e) => setDv(Number(e.target.value))} className="h-8 w-20 border-[#282D33] bg-[#121519] text-xs text-[#F1F3F5]" />
            )}
          </div>
          <div className="text-right">
            <div className="num text-xs font-bold text-[#f1f3f5]">{brl(totals.total)}</div>
            <div className="num text-[10px] font-medium text-white/60">Lucro {brl(profit)} ({Math.round(margin * 100)}%)</div>
          </div>
        </div>

        {changed && (
          <Button size="sm" onClick={() => onSaveDiscount(items, dt, dv)} className="w-full h-9 rounded-md bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold transition-all">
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
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [dt, setDt] = useState<DiscountType>("none");
  const [dv, setDv] = useState(0);
  const [deliveryType, setDeliveryType] = useState<"standard" | "motoboy">("standard");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [status, setStatus] = useState<OrderStatus>("pending");
  const [notes, setNotes] = useState("");
  const [orderDate, setOrderDate] = useState<string>(() => toLocalDateTimeInput(new Date()));
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [createViaLink, setCreateViaLink] = useState(false);




  const totals = computeOrderTotals(items, dt, dv, deliveryFee);

  const reset = () => {
    setCurrentStep(0);
    setQ("");
    setClientId(null); setClientName(""); setClientPhone("");
    setEmail(""); setCpf(""); setCep(""); setStreet(""); setNumber("");
    setComplement(""); setNeighborhood(""); setCity(""); setState("");

    setItems([]); setDt("none"); setDv(0); setDeliveryType("standard"); setDeliveryFee(0); setStatus("pending"); setNotes("");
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
        return fullAddressText.includes(reg) || normalizedNeighborhood.includes(reg);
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
        notes: [
          deliveryType === "motoboy" ? "Entrega: 🏍️ Motoboy" : "Entrega: 📦 Transportadora",
          notes?.trim()
        ].filter(Boolean).join("\n"),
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
      <DialogContent className="admin-shell-content bg-[#1B1E22] border-white/10 max-h-[92vh] max-w-3xl overflow-hidden p-0 rounded-lg shadow-2xl">
        <div className="flex max-h-[92vh] flex-col">
          <DialogHeader className="sticky top-0 z-10 border-b border-white/5 bg-[#1B1E22] px-6 py-5">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="font-display text-xl">{isEdit ? "Editar pedido" : "Novo pedido"}</DialogTitle>
                <p className="mt-1 text-xs text-[#8b9198]">Crie e registre um novo pedido com todos os detalhes</p>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="rounded-lg hover:bg-white/10">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <StepIndicator current={currentStep} />
          </DialogHeader>


          <div className="flex-1 overflow-y-auto bg-[#15171A] px-6 py-8">
            <div className="mx-auto max-w-2xl space-y-12">
              {/* ETAPAS */}
              <div className="min-h-[400px]">
                {currentStep === 0 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    {!isEdit && (
                      <div className="rounded-lg border border-white/10 bg-[#1B1E22] p-4 space-y-3 shadow-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6]/10 text-[#3B82F6]">
                              <Link className="h-5 w-5" />
                            </div>
                            <div>
                              <div className="text-sm font-bold text-[#F1F3F5]">Pedido por Link</div>
                              <div className="text-[10px] text-[#8b9198]">Enviar para o cliente preencher dados e pagar</div>
                            </div>
                          </div>
                          <Switch checked={createViaLink} onCheckedChange={setCreateViaLink} />
                        </div>
                      </div>
                    )}
                    <Section title="Dados do Cliente">
                      {createViaLink && (
                        <div className="rounded-lg bg-blue-500/5 p-4 text-[11px] leading-relaxed text-[#3B82F6] border border-[#3B82F6]/10 mb-2">
                          <strong>Modo Pedido por Link:</strong> Preencha apenas o <strong>Nome</strong> e o <strong>WhatsApp</strong> do cliente. O restante dos dados será preenchido pelo próprio cliente ao acessar o link.
                        </div>
                      )}
                      <div className="space-y-4">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
                          <Input 
                            placeholder="Buscar cliente por nome ou WhatsApp..." 
                            onChange={(e) => setQ(e.target.value)}
                            value={q}
                            className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5]" 
                          />
                          
                          {q.trim().length > 0 && !clientId && (
                            <div className="absolute left-0 top-full z-[100] mt-1 w-full overflow-hidden rounded-lg border border-white/5 bg-[#1B1E22] shadow-2xl animate-in fade-in slide-in-from-top-2">
                              <ul className="max-h-[200px] overflow-y-auto py-2">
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
                                      className="flex items-center justify-between px-4 py-2.5 cursor-pointer hover:bg-white/5 transition-colors"
                                    >
                                      <div>
                                        <div className="text-sm font-bold text-[#f1f3f5]">{c.name}</div>
                                        <div className="text-[10px] text-[#8b9198]">{maskPhone(c.whatsapp)}</div>
                                      </div>
                                      <ChevronRight className="h-3 w-3 text-[#8b9198]" />
                                    </li>
                                  ))}
                                {clients.filter(c => 
                                  c.name.toLowerCase().includes(q.toLowerCase()) || 
                                  c.whatsapp.replace(/\D/g, "").includes(q.replace(/\D/g, ""))
                                ).length === 0 && (
                                  <li className="px-4 py-3 text-center text-xs text-[#8b9198]">
                                    Nenhum cliente encontrado
                                  </li>
                                )}
                              </ul>
                            </div>
                          )}
                        </div>

                        {clientId ? (
                          <div className="flex items-center justify-between rounded-lg bg-[#3B82F6]/5 border border-[#3B82F6]/20 p-4 transition-all">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 text-white/40">
                                <User className="h-5 w-5" />
                              </div>
                              <div>
                                <div className="text-sm font-bold text-[#F1F3F5]">{clientName}</div>
                                <div className="text-[10px] text-[#8b9198]">{maskPhone(clientPhone)}</div>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => { setClientId(null); setClientName(""); setClientPhone(""); setQ(""); }} className="text-[#8b9198] hover:bg-white/5 hover:text-[#F1F3F5] rounded-lg">Alterar</Button>
                          </div>
                        ) : (
                          <details className="group/new-client" open={!q.trim()}>
                            <summary className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/5 rounded-lg cursor-pointer hover:bg-white/5 list-none">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-lg bg-[#3B82F6]/10 flex items-center justify-center">
                                  <Plus className="h-4 w-4 text-[#3B82F6]" />
                                </div>
                                <div>
                                  <div className="text-sm font-bold text-[#f1f3f5]">Novo Cadastro</div>
                                </div>
                              </div>
                              <ChevronDown className="h-4 w-4 text-[#8b9198] group-open/new-client:rotate-180 transition-transform" />
                            </summary>
                            <div className="p-6 pt-4 space-y-4 animate-in fade-in">
                              <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Nome Completo</Label>
                                  <Input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Ex: João Silva" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">WhatsApp</Label>
                                  <Input value={clientPhone} onChange={(e) => setClientPhone(maskPhone(e.target.value))} placeholder="(00) 00000-0000" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                                </div>
                              </div>
                              {!createViaLink && (
                                <div className="grid gap-4 sm:grid-cols-2">
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">CPF</Label>
                                    <Input value={cpf} onChange={(e) => setCpf(maskCPF(e.target.value))} placeholder="000.000.000-00" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                                  </div>
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">E-mail</Label>
                                    <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="cliente@email.com" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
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

                {currentStep === 1 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    <Section title="Adicionar Produtos">
                      <div className="rounded-lg border border-white/5 bg-white/[0.04] overflow-hidden">
                        <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-white/10">
                            {items.map((it) => (
                              <tr key={it._key}>
                                <td className="px-4 py-3 font-bold text-[#f1f3f5]">{it.name}</td>
                                <td className="px-4 py-3"><div className="flex items-center gap-1.5 rounded-lg bg-white/5 p-1 w-fit"><button onClick={() => patch(it._key, { quantity: Math.max(1, it.quantity - 1) })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><Minus className="h-3 w-3" /></button><span className="num w-5 text-center text-[11px] font-bold text-[#f1f3f5]">{it.quantity}</span><button onClick={() => patch(it._key, { quantity: it.quantity + 1 })} className="grid h-6 w-6 place-items-center rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><Plus className="h-3 w-3" /></button></div></td>
                                <td className="px-4 py-3 text-right"><button onClick={() => removeItem(it._key)} className="text-[#ff4d4d]"><Trash2 className="h-4 w-4" /></button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex justify-center w-full"><ProductPicker products={products} onPick={addProduct} /></div>
                    </Section>
                  </div>
                )}

                {currentStep === 2 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    <Section title="Logística e Entrega">
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                          <button
                            onClick={() => setDeliveryType("motoboy")}
                            className={cn(
                              "flex flex-col items-center gap-2 rounded-lg border p-4 transition-all",
                              deliveryType === "motoboy" 
                                ? "border-[#1683F7] bg-[#3B82F6]/5 text-[#3B82F6]" 
                                : "border-white/5 bg-white/5 text-[#8b9198] hover:bg-white/10"
                            )}
                          >
                            <Truck className="h-6 w-6" />
                            <span className="text-xs font-bold uppercase tracking-wider">Motoboy</span>
                          </button>
                          <button
                            onClick={() => setDeliveryType("standard")}
                            className={cn(
                              "flex flex-col items-center gap-2 rounded-lg border p-4 transition-all",
                              deliveryType === "standard" 
                                ? "border-[#1683F7] bg-[#3B82F6]/5 text-[#3B82F6]" 
                                : "border-white/5 bg-white/5 text-[#8b9198] hover:bg-white/10"
                            )}
                          >
                            <Package className="h-6 w-6" />
                            <span className="text-xs font-bold uppercase tracking-wider">Transportadora</span>
                          </button>
                        </div>

                        <div className="space-y-4 rounded-lg bg-white/[0.04] p-6 border border-white/5">
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">
                              {deliveryType === "motoboy" ? "Taxa de Entrega (Motoboy)" : "Taxa de Envio (Transportadora)"}
                            </Label>
                            <span className="num text-xs font-bold text-[#f1f3f5]">{brl(deliveryFee)}</span>
                          </div>
                          <div className="flex gap-2">
                            <Input 
                              type="number" 
                              value={deliveryFee || ""} 
                              onChange={(e) => setDeliveryFee(Number(e.target.value))}
                              placeholder="R$ 0,00"
                              className="h-11 flex-1 border-white/10 bg-white/5 text-[#f1f3f5]" 
                            />
                            {deliveryType === "motoboy" && (
                              <Button 
                                type="button"
                                variant="outline"
                                className="h-11 border-white/10 bg-white/5 text-[#8b9198] hover:bg-white/10"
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
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">CEP</Label>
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
                                    className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" 
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Rua</Label>
                                  <Input value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Logradouro" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                                </div>
                              </div>
                              <div className="grid gap-4 sm:grid-cols-3">
                                <div className="space-y-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Número</Label>
                                  <Input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="123" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                                </div>
                                <div className="space-y-2 sm:col-span-2">
                                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Bairro</Label>
                                  <Input value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Bairro" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                                </div>
                              </div>
                            </div>
                          </Section>
                        )}
                      </div>
                    </Section>
                  </div>
                )}

                {currentStep === 3 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    <Section title="Resumo do Pedido">
                      <div className="space-y-6">
                        <div className="rounded-lg border border-white/5 bg-[#1B1E22] p-6 shadow-2xl space-y-4">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-[#8b9198]">Subtotal</span>
                            <span className="num font-bold text-[#f1f3f5]">{brl(totals.subtotal)}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-[#8b9198]">Entrega ({deliveryType === "motoboy" ? "Motoboy" : "Transportadora"})</span>
                            <span className="num font-bold text-[#f1f3f5]">{brl(deliveryFee)}</span>
                          </div>
                          
                          <div className="pt-4 border-t border-white/5 space-y-4">
                            <div className="flex items-center justify-between">
                              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Aplicar Desconto</Label>
                              <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
                                <SelectTrigger className="h-8 w-32 border-white/10 bg-white/5 text-[10px] uppercase font-bold tracking-wider text-[#f1f3f5]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="border-white/5 bg-[#1B1E22] ">
                                  <SelectItem value="none" className="text-xs focus:bg-white/10 focus:text-white rounded-lg">Sem desconto</SelectItem>
                                  <SelectItem value="amount" className="text-xs focus:bg-white/10 focus:text-white rounded-lg">Valor Fixo (R$)</SelectItem>
                                  <SelectItem value="percent" className="text-xs focus:bg-white/10 focus:text-white rounded-lg">Percentual (%)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            {dt !== "none" && (
                              <div className="flex items-center gap-2 animate-in fade-in zoom-in-95">
                                <div className="relative flex-1">
                                  {dt === "amount" ? (
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#8b9198]">R$</span>
                                  ) : (
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#8b9198]">%</span>
                                  )}
                                  <Input 
                                    type="number" 
                                    value={dv || ""} 
                                    onChange={(e) => setDv(Number(e.target.value))}
                                    className={cn(
                                      "h-10 border-white/10 bg-white/5 text-xs text-[#f1f3f5]",
                                      dt === "amount" ? "pl-9" : "pr-9"
                                    )} 
                                  />
                                </div>
                              </div>
                            )}

                            {totals.discountAmount > 0 && (
                              <div className="flex items-center justify-between text-sm text-[#ff4d4d]">
                                <span>Desconto aplicado</span>
                                <span className="num font-bold">-{brl(totals.discountAmount)}</span>
                              </div>
                            )}
                          </div>

                          <div className="pt-4 border-t border-[#3B82F6]/20 flex items-center justify-between">
                            <span className="text-base font-bold text-[#f1f3f5]">Total Final</span>
                            <span className="num text-2xl font-bold text-[#3B82F6]">{brl(totals.total)}</span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Observações do Pedido</Label>
                          <Textarea 
                            value={notes} 
                            onChange={(e) => setNotes(e.target.value)} 
                            placeholder="Adicione observações importantes sobre o pedido ou entrega..." 
                            className="h-24 bg-white/5 border-white/10 text-[#f1f3f5] resize-none" 
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Status do Pedido</Label>
                            <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                              <SelectTrigger className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="border-white/5 bg-[#1B1E22] ">
                                {STATUSES.map(s => (
                                  <SelectItem key={s} value={s} className="text-xs rounded-lg focus:bg-white/10 focus:text-white">{ORDER_STATUS_LABEL[s]}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Data do Pedido</Label>
                            <Input 
                              type="datetime-local" 
                              value={orderDate} 
                              onChange={(e) => setOrderDate(e.target.value)}
                              className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" 
                            />
                          </div>
                        </div>
                      </div>
                    </Section>
                  </div>
                )}
              </div>

            </div>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 border-t border-white/10 bg-[#1B1E22] px-6 py-5 ">
            <div className="flex w-full items-center justify-between">
              <Button 
                variant="ghost" 
                onClick={currentStep === 0 ? onClose : () => setCurrentStep(prev => prev - 1)} 
                className="text-[#8b9198] hover:bg-white/5 hover:text-[#f1f3f5]"
              >
                {currentStep === 0 ? "Cancelar" : "Voltar"}
              </Button>
              
              <Button 
                onClick={currentStep === 3 ? submit : () => setCurrentStep(prev => prev + 1)} 
                disabled={saving} 
                className="h-11 min-w-[180px] rounded-lg bg-[#3B82F6] font-bold text-white hover:bg-[#3B82F6]/90 disabled:opacity-60 transition-all"
              >
                {saving ? "Salvando..." : currentStep === 3 ? (isEdit ? "Salvar alterações" : "Confirmar e criar pedido →") : "Próximo passo"}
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
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8b9198] transition-colors group-focus-within:text-[#3B82F6]" />
            <Input 
              placeholder="Buscar produto por nome ou código..." 
              value={term} 
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-14 w-full border-white/10 bg-white/5 pl-12 pr-10 text-base text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10 focus:ring-0 rounded-lg transition-all"

              autoFocus
            />
            {term && (
              <button 
                onClick={() => setTerm("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8b9198] hover:text-[#f1f3f5]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {term && (
            <div className="absolute left-0 top-full z-[100] mt-2 w-full overflow-hidden rounded-lg border border-white/10 bg-[#1B1E22] shadow-2xl animate-in fade-in slide-in-from-top-2">
              <ul ref={scrollRef} className="max-h-[300px] overflow-y-auto py-2">
                {filtered.map((p, i) => (
                  <li 
                    key={p.id} 
                    onClick={() => onSelect(p)}
                    className={cn(
                      "flex items-center justify-between px-4 py-3 cursor-pointer transition-colors rounded-lg mx-1",
                      i === activeIndex ? "bg-[#3B82F6]/10 text-white" : "hover:bg-white/5 text-[#f1f3f5]"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-[#8b9198]">
                        <Package className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold">{p.name}</div>
                        <div className="text-[10px] text-[#8b9198] uppercase tracking-wider">{p.brand}</div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#8b9198]" />
                  </li>
                ))}
                {filtered.length === 0 && (
                  <li className="px-4 py-8 text-center">
                    <div className="text-sm text-[#8b9198] mb-4">Nenhum produto encontrado</div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="border-white/10 text-xs font-bold uppercase tracking-wider hover:bg-white/5"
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
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-lg border border-white/10 bg-[#1B1E22] p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-display text-xl text-[#f1f3f5]">{selectedProduct.name}</h3>
                <p className="text-[10px] text-[#8b9198] uppercase tracking-wider mt-1">{selectedProduct.brand}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedProduct(null)} className="rounded-lg hover:bg-white/10">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <p className="text-xs font-bold text-[#8b9198] uppercase tracking-widest mb-4">Selecione a apresentação</p>
            
            <div className="space-y-3 mb-8">
              <label className="relative flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 p-4 transition-all hover:bg-white/10 has-[:checked]:border-[#1683F7] has-[:checked]:bg-[#3B82F6]/5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 text-[#8b9198]">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#f1f3f5]">Caixa</div>
                    <div className="text-[10px] text-[#8b9198]">1 unidade</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-[#3B82F6]">{brl(selectedProduct.price)}</span>
                  <input type="radio" name="presentation" value="box" defaultChecked className="h-4 w-4 accent-[#1683F7]" />
                </div>
              </label>

              {hasAmpouleVariant(selectedProduct) && (
                <label className="relative flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 p-4 transition-all hover:bg-white/10 has-[:checked]:border-[#1683F7] has-[:checked]:bg-[#3B82F6]/5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 text-[#8b9198]">
                      <div className="h-5 w-5 rotate-45 border-2 border-current rounded-lg flex items-center justify-center">
                        <div className="h-2 w-2 bg-current rounded-lg" />
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#f1f3f5]">Ampola</div>
                      <div className="text-[10px] text-[#8b9198]">1 unidade</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold text-[#3B82F6]">{brl(selectedProduct.ampoulePrice!)}</span>
                    <input type="radio" name="presentation" value="unit" className="h-4 w-4 accent-[#1683F7]" />
                  </div>
                </label>
              )}
            </div>

            <Button 
              className="w-full h-12 rounded-lg bg-[#3B82F6] font-bold text-white shadow-lg border border-white/10 hover:bg-[#3B82F6]/90 transition-all"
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









