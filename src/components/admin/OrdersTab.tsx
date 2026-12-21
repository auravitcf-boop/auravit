import { friendlyError } from "@/utils/validation";
import { isPixDirect } from "@/utils/link-freight";
import { matchesDelivery, type DeliveryFilter } from "@/utils/delivery-kind";
import { OrderHistoryDialog } from "./orders/OrderHistoryDialog";
import { ClientEditDialog } from "./ClientEditDialog";
import { ClientSearchResults } from "./ClientSearchResults";
import { orderDisplayName, waLink } from "@/utils/format";
import { clientDuplicateNotice } from "@/utils/client-duplicates";
import { MessageCircle } from "lucide-react";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import {
  ChevronDown,
  History,
  MessageSquareText,
  Pencil,
  Percent,
  Plus,
  Search,
  Trash2,
  X,
  Package,
  UserPlus,
  Minus,
  User,
  Phone,
  CreditCard,
  Mail,
  MapPin,
  Building,
  ChevronRight,
  Check,
  AlertCircle,
  ArrowRight,
  LayoutList,
  LayoutGrid,
  Rows3,
  Link,
  Copy,
  CheckCircle2,
  ShoppingBag,
  Truck,
  FileText,
  Eye,
} from "lucide-react";

import { toast } from "sonner";
import { cn } from "@/lib/utils";

import type { DiscountType, Order, OrderItem, OrderStatus, Product, Client, PaymentMethod } from "@/types";
import { paidSoFar, validateCoupon, type OrderInput } from "@/services/db";
import { applyCoupon, couponEligibility, type AppliedCoupon, type CouponRules } from "@/utils/coupon";
import {
  computeLineTotal,
  computeOrderProfit,
  computeOrderTotals,
  effectivePrice,
  hasAmpouleVariant,
  promoSavings,
  orderStatusLabel,
  isOrderCompleted,
} from "@/types";
import { findMotoboyRule } from "@/utils/link-freight";
import { brl, digitsOnly, formatDate, maskPhone, maskCPF, maskCEP, monthYearLabel } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { StatusBadge } from "./DashboardTab";
import { OrderStatusPicker } from "./OrderStatusPicker";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";

import {
  useOrders,
  useOrderMutations,
  useProducts,
  useClients,
  useClientMutations,
  useAppSettings,
  useDeliveryBase,
  useDeliveryRules,
  useCarriers,
} from "@/hooks/useDb";
import { OrderLinkDialog } from "./OrderLinkDialog";

import { OrderMessageDialog } from "./OrderMessageDialog";
import { OrderMessageDropdown } from "./OrderMessageDropdown";
import { OrderSummaryDialog } from "./OrderSummaryDialog";
import { buildOrderLink } from "@/lib/public-url";
import { useNavigate } from "@tanstack/react-router";
import { OrderDetailView, initials, orderCode } from "./orders/OrderDetailView";
import { ProductRowList } from "./orders/ProductRowList";
import { Bike, Banknote, CalendarDays, Clock, Inbox, QrCode, Send, ShoppingCart, Save } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { ClientHistoryDialog } from "./ClientHistoryDialog";
import { readOrdersView, writeOrdersView, type OrdersView } from "@/utils/orders-view";

const STATUSES: OrderStatus[] = [
  "pending",
  "waiting_client",
  "confirmed",
  "delivering",
  "delivered",
  "dispatched",
  "cancelled",
];
/** Filtros da lista: grupos na ordem do caminho do pedido; os que têm mais de um status ganham subfiltros. */
type StatusGroupKey = "all" | "open" | "sent" | "delivered";
/** Subfiltro: um status ou, em Entregue, o tipo de entrega do pedido. */
type SubKey = OrderStatus | "via_motoboy" | "via_transportadora";
const STATUS_GROUPS: {
  key: Exclude<StatusGroupKey, "all">;
  label: string;
  icon: typeof Clock;
  items: OrderStatus[];
  subs?: SubKey[];
}[] = [
  { key: "open", label: "Em aberto", icon: Inbox, items: ["waiting_client", "confirmed"] },
  { key: "sent", label: "Enviado", icon: Send, items: ["delivering", "dispatched"] },
  {
    key: "delivered",
    label: "Entregue",
    icon: CheckCircle2,
    items: ["delivered"],
    subs: ["via_motoboy", "via_transportadora"],
  },
];
const SUB_TAB: Record<string, { label: string; icon: typeof Clock }> = {
  waiting_client: { label: orderStatusLabel("waiting_client"), icon: Clock },
  confirmed: { label: orderStatusLabel("confirmed"), icon: Check },
  delivering: { label: orderStatusLabel("delivering"), icon: Bike },
  dispatched: { label: orderStatusLabel("dispatched"), icon: Truck },
  via_motoboy: { label: "Motoboy", icon: Bike },
  via_transportadora: { label: "Transportadora", icon: Truck },
};
/** Pedidos antigos com status "pendente" aparecem junto com Aguardando (o status salvo não muda). */
const matchesStatus = (status: string, s: OrderStatus) =>
  s === "waiting_client" ? status === "waiting_client" || status === "pending" : status === s;
/** Entregues por motoboy ou transportadora: vem do tipo de entrega salvo no pedido. */
const matchesSub = (o: Order, s: SubKey) =>
  s === "via_motoboy"
    ? o.status === "delivered" && o.deliveryType === "motoboy"
    : s === "via_transportadora"
      ? o.status === "delivered" && o.deliveryType === "standard"
      : matchesStatus(o.status, s);

type FilterProps = {
  group: StatusGroupKey;
  sub: SubKey | null;
  count: (items: SubKey[] | null) => number;
  onChange: (group: StatusGroupKey, sub: SubKey | null) => void;
};

function CountBadge({ n, on }: { n: number; on?: boolean }) {
  return (
    <span
      className={cn(
        "num rounded-full px-1.5 text-[10px] font-bold",
        on ? "bg-primary-foreground/20" : "bg-background/60",
      )}
    >
      {n}
    </span>
  );
}

/** Grupos, na barra ao lado da busca. */
function StatusFilterMain({
  group,
  count,
  onChange,
  delivery,
  onDelivery,
  deliveryCount,
}: FilterProps & {
  delivery: DeliveryFilter;
  onDelivery: (v: DeliveryFilter) => void;
  deliveryCount: (f: DeliveryFilter) => number;
}) {
  const tabs = [{ key: "all" as const, label: "Todos", icon: LayoutList, items: null }, ...STATUS_GROUPS];
  return (
    <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((g) => {
        const on = group === g.key;
        return (
          <button
            key={g.key}
            type="button"
            onClick={() => onChange(g.key, null)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold transition",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {g.label} <span className="num text-[11px] opacity-70">{count(g.items)}</span>
          </button>
        );
      })}
      <span className="mx-1 w-px shrink-0 self-stretch bg-border" aria-hidden />
      {(
        [
          ["motoboy", "Motoboy", Bike],
          ["standard", "Transportadora", Truck],
        ] as const
      ).map(([k, label, Icon]) => {
        const on = delivery === k;
        return (
          <button
            key={k}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={on}
            onClick={() => onDelivery(k)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold transition",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" /> <span className="num text-[11px] opacity-70">{deliveryCount(k)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Subfiltros do grupo escolhido, abaixo da barra. */
function StatusFilterSub({ group, sub, count, onChange }: FilterProps) {
  const g = STATUS_GROUPS.find((x) => x.key === group);
  const subs: SubKey[] = g?.subs ?? g?.items ?? [];
  if (!g || subs.length < 2) return null;
  const pill = (on: boolean) =>
    cn(
      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition",
      on ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <div className="-mt-1 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <button type="button" onClick={() => onChange(g.key, null)} className={pill(sub === null)}>
        Todos de {g.label.toLowerCase()} <CountBadge n={count(g.items)} />
      </button>
      {subs.map((s) => {
        const Icon = SUB_TAB[s].icon;
        return (
          <button key={s} type="button" onClick={() => onChange(g.key, s)} className={pill(sub === s)}>
            <Icon className="h-3.5 w-3.5" /> {SUB_TAB[s].label} <CountBadge n={count([s])} />
          </button>
        );
      })}
    </div>
  );
}

const DELIVERY_KEY = "auravit:orders-delivery-filter";

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function parseDateInput(s: string, fallback: Date): number {
  if (!s) return fallback.getTime();
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback.getTime() : d.getTime();
}

function formatDeliveryLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Símbolo do Pix (sem texto). */
function PixMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M17.3 16.6a3 3 0 0 1-2.1-.9l-2.8-2.8a.6.6 0 0 0-.8 0l-2.8 2.8a3 3 0 0 1-2.1.9h-.6l3.6 3.5a2.9 2.9 0 0 0 4.1 0l3.5-3.5h0ZM6.7 7.4a3 3 0 0 1 2.1.9l2.8 2.8c.2.2.6.2.8 0l2.8-2.8a3 3 0 0 1 2.1-.9h.1l-3.6-3.5a2.9 2.9 0 0 0-4.1 0L6.1 7.4h.6Z" />
      <path d="m20.1 9.9-2.1-2.1a.4.4 0 0 1-.2.1h-.9c-.5 0-1 .2-1.3.5l-2.8 2.8a1.3 1.3 0 0 1-1.9 0L8.2 8.4c-.4-.3-.8-.5-1.3-.5H5.7l-.1-.1-2.1 2.1a2.9 2.9 0 0 0 0 4.1l2.1 2.1.1-.1h1.2c.5 0 1-.2 1.3-.5l2.8-2.8a1.4 1.4 0 0 1 1.9 0l2.8 2.8c.3.3.8.5 1.3.5h.9l.2.1 2.1-2.1a2.9 2.9 0 0 0 0-4.1Z" />
    </svg>
  );
}

/** Entrega e pagamento (borda verde = pago) do pedido, em círculos juntos. */
function OrderMarks({ order: o, small, className }: { order: Order; small?: boolean; className?: string }) {
  const ring = cn(
    "relative grid shrink-0 place-items-center rounded-full border border-border bg-secondary text-muted-foreground",
    small ? "h-[26px] w-[26px]" : "h-9 w-9",
  );
  const icon = small ? "h-3.5 w-3.5" : "h-[18px] w-[18px]";
  const DeliveryIcon = o.deliveryType === "motoboy" ? Bike : Truck;
  const pay = o.paymentMethod;
  const payName = pay === "pix" ? "Pix" : pay === "cartao" ? "Cartão" : pay === "dinheiro" ? "Dinheiro" : "A definir";
  const parcial = !o.paymentReceived && (o.paidAmount ?? 0) > 0;
  const payTitle = `${payName} · ${
    o.paymentReceived
      ? "pago"
      : parcial
        ? `pago em parte, falta ${brl(Math.max(0, o.total - (o.paidAmount ?? 0)))}`
        : "aguardando pagamento"
  }`;
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span className={ring} title={o.deliveryType === "motoboy" ? "Motoboy" : "Transportadora"}>
        <DeliveryIcon className={icon} />
      </span>
      <span
        className={cn(
          ring,
          o.paymentReceived && "border-[1.5px] border-success text-success",
          parcial && "border-[1.5px] border-dashed border-amber-500 text-amber-600",
        )}
        title={payTitle}
      >
        {pay === "pix" ? (
          <PixMark className={icon} />
        ) : pay === "cartao" ? (
          <CreditCard className={icon} />
        ) : pay === "dinheiro" ? (
          <Banknote className={icon} />
        ) : (
          <Clock className={icon} />
        )}
        <span className="sr-only">{payTitle}</span>
      </span>
    </div>
  );
}

export function OrdersTab({ selectedId }: { selectedId?: string } = {}) {
  const navigate = useNavigate();
  const { data: orders = [], isFetched: ordersFetched } = useOrders();
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: appSettings } = useAppSettings();
  const { setStatus, remove, create, update, setDiscount } = useOrderMutations();
  const { upsert: upsertClient } = useClientMutations();

  const [q, setQ] = useState("");
  /** Mês escolhido no calendário ("2026-12"); null = automático. */
  const [month, setMonth] = useState<string | null>(null);
  /** Mostrando o que ficou sem entregar em outros meses (aviso "Ver"). */
  const [others, setOthers] = useState(false);
  const [group, setGroup] = useState<StatusGroupKey>("all");
  const [delivery, setDeliveryState] = useState<DeliveryFilter>("all");
  useEffect(() => {
    try {
      const v = localStorage.getItem(DELIVERY_KEY);
      if (v === "motoboy" || v === "standard") setDeliveryState(v);
    } catch {}
  }, []);
  const setDelivery = (v: DeliveryFilter) => {
    setDeliveryState(v);
    try {
      localStorage.setItem(DELIVERY_KEY, v);
    } catch {}
  };
  const [sub, setSub] = useState<SubKey | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Order | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [messageFor, setMessageFor] = useState<Order | null>(null);
  // Mensagem logo após criar: pedido no Pix (sem pagar na entrega) vai só com o link do Pix.
  const [messagePix, setMessagePix] = useState(false);
  const [linkOrder, setLinkOrder] = useState<Order | null>(null);
  const [historyFor, setHistoryFor] = useState<Order | null>(null);
  const [viewing, setViewing] = useState<Order | null>(null);
  const [panelId, setPanelId] = useState<string | null>(null);
  const [profileOf, setProfileOf] = useState<Client | null>(null);
  const [editClient, setEditClient] = useState<Client | null>(null);
  const [createFor, setCreateFor] = useState<Client | null>(null);
  const [view, setView] = useState<OrdersView>("grid");

  // A preferência é lida só no navegador para evitar divergir da pré-renderização.
  useEffect(() => {
    setView(readOrdersView());
  }, []);

  const changeView = (v: OrdersView) => {
    setView(v);
    writeOrdersView(v);
  };

  // Vindo do perfil na tela Clientes (/admin/pedidos?novo=<id>): abre o Novo pedido com a cliente escolhida.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = new URLSearchParams(window.location.search).get("novo");
    if (!id) return;
    const c = (clients as Client[]).find((x) => x.id === id);
    if (!c) return;
    setCreateFor(c);
    setCreating(true);
    void navigate({ to: "/admin/pedidos", replace: true });
  }, [clients, navigate]);

  const handleCreateSubmit = useCallback(
    async (input: OrderInput) => {
      try {
        const created = await create.mutateAsync(input);
        if (!created || !created.id) {
          throw new Error("Resposta do servidor não contém ID do pedido");
        }
        toast.success("Pedido criado");
        setCreating(false);

        // If it's a link order, show the link dialog
        if (input.origin === "link") {
          setLinkOrder(created);
        } else {
          // Trigger the message dialog for the newly created order
          setTimeout(() => {
            setMessagePix(isPixDirect(created) && !created.paymentReceived);
            setMessageFor(created);
          }, 500);
        }
      } catch (e: any) {
        console.error("Erro ao criar pedido:", e);
        toast.error(friendlyError(e, "Falha ao criar"));
        throw e;
      }
    },
    [create, setCreating, setLinkOrder, setMessageFor],
  );

  const filtered = useMemo(() => {
    return orders
      .filter((o) => matchesDelivery(o, delivery))
      .filter((o) => {
        if (group === "all") return true;
        if (sub) return matchesSub(o, sub);
        const g = STATUS_GROUPS.find((x) => x.key === group);
        return !!g && g.items.some((s) => matchesStatus(o.status, s));
      })
      .filter((o) => {
        if (!q.trim()) return true;
        const search = q.toLowerCase();
        const searchDigits = q.replace(/\D/g, "");
        // Código do pedido (ex.: "#AV4FFB2F"): ignora "#", espaços e maiúsculas.
        const codeSearch = q.replace(/[^a-z0-9]/gi, "").toLowerCase();
        const codeMatch =
          codeSearch.length > 0 &&
          orderCode(o)
            .replace(/[^a-z0-9]/gi, "")
            .toLowerCase()
            .includes(codeSearch);
        if (/^\s*#/.test(q) || /^\s*av[0-9a-f]*\d[0-9a-f]*\s*$/i.test(q)) return codeMatch;
        return (
          o.clientName.toLowerCase().includes(search) ||
          (searchDigits && o.clientPhone.replace(/\D/g, "").includes(searchDigits)) ||
          codeMatch
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, group, sub, q, delivery]);
  const monthKeyOf = (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const currentMonth = monthKeyOf(Date.now());
  const monthKeys = useMemo(
    () => Array.from(new Set(orders.map((o) => monthKeyOf(o.createdAt)))).sort((a, b) => b.localeCompare(a)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders],
  );
  // Sem escolha, o mês atual (ou o mais recente com pedidos). A busca procura em todos os meses.
  const baseMonth = month ?? (monthKeys.includes(currentMonth) ? currentMonth : (monthKeys[0] ?? null));
  const searching = !!q.trim();
  const shownMonth = searching || others ? null : baseMonth;
  const inMonth = (o: Order) => !baseMonth || monthKeyOf(o.createdAt) === baseMonth;
  // Não entregues de outros meses: em aberto e enviados, conforme o filtro.
  const groupOf = (o: Order) =>
    STATUS_GROUPS.find((g) => g.key !== "delivered" && g.items.some((s) => matchesStatus(o.status, s)))?.key;
  const otherOrders = searching ? [] : filtered.filter((o) => !inMonth(o) && !!groupOf(o));
  const nOpen = otherOrders.filter((o) => groupOf(o) === "open").length;
  const nSent = otherOrders.length - nOpen;
  const othersLabel = [nOpen && `${nOpen} em aberto`, nSent && `${nSent} ${nSent === 1 ? "enviado" : "enviados"}`]
    .filter(Boolean)
    .join(" e ");
  const visible = searching ? filtered : others ? otherOrders : filtered.filter(inMonth);
  const counted = searching ? orders : orders.filter(inMonth);
  const filterProps: FilterProps = {
    group,
    sub,
    count: (items) => (items ? counted.filter((o) => items.some((s) => matchesSub(o, s))).length : counted.length),
    onChange: (g, s) => {
      setGroup(g);
      setSub(s);
      setOthers(false);
    },
  };
  const monthLabel = (k: string) => {
    const [y, m] = k.split("-").map(Number);
    const s = new Date(y, m - 1, 1)
      .toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
      .replace(" de ", " ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const groupedOrders = useMemo(() => {
    const groups: Record<string, { label: string; orders: Order[]; open: boolean }> = {};
    const now = new Date();
    filtered.forEach((o) => {
      const date = new Date(o.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const isCurrentMonth = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
      const isCurrentDelivered = isCurrentMonth && isOrderCompleted(o.status);
      const key = isCurrentDelivered ? `${monthKey}-delivered` : monthKey;
      if (!groups[key])
        groups[key] = {
          label: isCurrentDelivered
            ? `Entregues · ${monthYearLabel(date)}`
            : isCurrentMonth
              ? `Mês atual · ${monthYearLabel(date)}`
              : `Arquivo · ${monthYearLabel(date)}`,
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
    if (toDelete.id === (panelId ?? selectedId)) closePanel();
    setToDelete(null);
  };

  const monthOrders = orders.filter(inMonth);
  const stats = [
    { label: "Pedidos no mês", value: monthOrders.length, icon: ShoppingBag },
    { label: "Entregues", value: monthOrders.filter((o) => isOrderCompleted(o.status)).length, icon: CheckCircle2 },
    {
      label: "Em andamento",
      value: monthOrders.filter((o) => o.status === "confirmed" || o.status === "delivering").length,
      icon: Truck,
    },
    {
      label: "Aguardando",
      value: monthOrders.filter((o) => o.status === "waiting_client" || o.status === "pending").length,
      icon: MessageSquareText,
    },
  ];
  // Detalhe em painel lateral: clicar abre por cima da lista, sem trocar de página.
  // O endereço /admin/pedidos/<id> continua funcionando (abre a lista com o painel aberto).
  const openOrder = (o: Order) => setPanelId(o.id);
  const shownId = panelId ?? selectedId ?? null;
  const closePanel = () => {
    if (panelId) setPanelId(null);
    else if (selectedId) void navigate({ to: "/admin/pedidos" });
  };
  const copyLink = async (o: Order) => {
    if (!o.secureToken) return;
    try {
      await navigator.clipboard.writeText(buildOrderLink(o.secureToken, o.shortCode));
      toast.success("Link copiado!");
    } catch {
      toast.error("Falha ao copiar link");
    }
  };

  /** Perfil do cliente aberto a partir do pedido ("Ver perfil"). */
  const openClient = (o: Order) => {
    const wa = digitsOnly(o.clientPhone || "");
    const list = clients as Client[];
    const c =
      list.find((x) => x.id === o.clientId) ?? (wa ? list.find((x) => digitsOnly(x.whatsapp) === wa) : undefined);
    if (!c) return toast.info("Este cliente ainda não tem cadastro");
    setProfileOf(c);
  };

  return (
    <div className="space-y-5 text-muted-foreground">
      {shownId && (
        <OrderDetailView
          order={orders.find((o) => o.id === shownId) ?? null}
          loading={!ordersFetched || orders.length === 0}
          settings={appSettings}
          onEdit={setEditing}
          onDelete={setToDelete}
          onClose={closePanel}
          onOpenClient={openClient}
          onOpenHistory={setHistoryFor}
        />
      )}
      <ClientHistoryDialog
        client={profileOf}
        onClose={() => setProfileOf(null)}
        onEdit={(c) => setEditClient(c)}
        onNewOrder={(c) => {
          setProfileOf(null);
          setCreateFor(c);
          setCreating(true);
        }}
        onOpenOrder={(o) => {
          setProfileOf(null);
          setPanelId(o.id);
        }}
      />
      <ClientEditDialog
        open={!!editClient}
        onOpenChange={(v) => {
          if (!v) setEditClient(null);
        }}
        client={editClient}
        onSaved={(c) => {
          if (c?.id && profileOf?.id === c.id) setProfileOf(c);
        }}
      />
      <div className="flex items-center gap-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">Pedidos</h1>
          <span className="num rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
            {visible.length}
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              title="Escolher mês"
              aria-label="Escolher mês"
              className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-sm font-bold text-foreground transition hover:bg-accent sm:px-3.5"
            >
              <CalendarDays className="h-[18px] w-[18px] text-muted-foreground" />
              <span className="hidden sm:inline">
                {shownMonth ? monthLabel(shownMonth) : others && !searching ? "Outros meses" : "Todos os meses"}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-72 w-48 overflow-y-auto">
            {monthKeys.map((k) => (
              <DropdownMenuItem
                key={k}
                onClick={() => {
                  setQ("");
                  setMonth(k);
                  setOthers(false);
                }}
                className={cn("py-2", k === shownMonth && "font-bold text-primary")}
              >
                <span className="flex-1">{monthLabel(k)}</span>
                {k === shownMonth && <Check className="h-4 w-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button onClick={() => setCreating(true)} className="h-11 shrink-0 gap-2 rounded-[10px] px-4 font-extrabold">
          <Plus className="h-4 w-4" /> Novo pedido
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 rounded-xl border border-border bg-card px-4 py-3.5 sm:px-5">
            <p className="truncate text-[13px] text-muted-foreground">{s.label}</p>
            <p className="num mt-1 text-2xl font-extrabold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar cliente, telefone ou código"
          className="h-[46px] rounded-full border-border bg-card pl-11 pr-4 text-sm text-foreground shadow-none"
        />
      </div>
      <StatusFilterMain
        {...filterProps}
        delivery={delivery}
        onDelivery={(v) => {
          setDelivery(delivery === v ? "all" : v);
          setOthers(false);
        }}
        deliveryCount={(f) => counted.filter((o) => matchesDelivery(o, f)).length}
      />
      <StatusFilterSub {...filterProps} />
      {!searching && (others || otherOrders.length > 0) && (
        <p className="-mt-1 text-[13px] text-muted-foreground">
          {others ? "Não entregues de outros meses" : `${othersLabel} de outros meses`} ·{" "}
          <button type="button" onClick={() => setOthers(!others)} className="font-bold text-[#6db5f7] hover:underline">
            {others ? "Voltar ao mês" : "Ver"}
          </button>
        </p>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Nenhum pedido encontrado.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {visible.map((o) => {
            const d = new Date(o.createdAt);
            const when =
              d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) +
              " " +
              d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
            const waHref = waLink(o.clientPhone);
            const iconBtn =
              "grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-30";
            return (
              <div
                key={o.id}
                role="button"
                aria-label={`Abrir pedido ${orderCode(o)}`}
                tabIndex={0}
                onClick={() => openOrder(o)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openOrder(o);
                  }
                }}
                className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-[#222931] px-4 py-3 transition first:border-t-0 hover:bg-white/[0.025] lg:grid-cols-[270px_minmax(0,1fr)_132px_132px] lg:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center self-start rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7] lg:self-auto">
                    {initials(orderDisplayName(o))}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-foreground">{orderDisplayName(o)}</p>
                    <div className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
                      <span className="inline-flex" onClick={(e) => e.stopPropagation()}>
                        <OrderStatusPicker
                          orderId={o.id}
                          status={o.status}
                          trackingCode={o.trackingCode}
                          orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
                          plain
                        />
                      </span>
                      <span className="num whitespace-nowrap">· {when}</span>
                      {o.freightPending && <span className="font-semibold text-warning">Frete a combinar</span>}
                    </div>
                    <OrderMarks order={o} className="mt-2 lg:hidden" small />
                  </div>
                </div>
                <OrderMarks order={o} className="hidden lg:flex" />
                <div className="flex flex-col items-end gap-2 self-stretch lg:contents">
                  <span className="num whitespace-nowrap pt-0.5 text-right text-[15px] font-extrabold text-foreground lg:pt-0 lg:text-base">
                    {brl(o.total)}
                  </span>
                  <div
                    className="-mr-2 mt-auto flex items-center justify-end gap-0.5 lg:mr-0 lg:mt-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMessagePix(false);
                        setMessageFor(o);
                      }}
                      title="Mensagens prontas"
                      aria-label="Mensagens prontas do WhatsApp"
                      className={cn(iconBtn, "text-success hover:bg-success/15 hover:text-success")}
                    >
                      <MessageCircle className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      className={cn(iconBtn, "hidden sm:grid")}
                      title="Copiar link do pedido"
                      aria-label="Copiar link do pedido"
                      disabled={!o.secureToken}
                      onClick={() => void copyLink(o)}
                    >
                      <Link className="h-[18px] w-[18px]" />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button type="button" className={iconBtn} aria-label="Mais ações">
                          <MoreHorizontal className="h-[18px] w-[18px]" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        {waHref && (
                          <DropdownMenuItem asChild>
                            <a href={waHref} target="_blank" rel="noopener noreferrer">
                              <MessageCircle className="mr-2 h-4 w-4" /> Abrir conversa
                            </a>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem disabled={!o.secureToken} onClick={() => void copyLink(o)}>
                          <Link className="mr-2 h-4 w-4" /> Copiar link do pedido
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setViewing(o)}>
                          <Eye className="mr-2 h-4 w-4" /> Ver separação
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setEditing(o)}>
                          <Pencil className="mr-2 h-4 w-4" /> Editar pedido
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setHistoryFor(o)}>
                          <History className="mr-2 h-4 w-4" /> Histórico
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setToDelete(o)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" /> Excluir pedido
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {linkOrder && <OrderLinkDialog order={linkOrder} open={!!linkOrder} onClose={() => setLinkOrder(null)} />}

      <OrderFormDialog
        open={creating}
        onClose={() => {
          setCreating(false);
          setCreateFor(null);
        }}
        mode="create"
        initial={null}
        presetClient={createFor}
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
            const ajuste = await update.mutateAsync({ id: editing.id, input });
            setEditing(null);
            if (ajuste.falta > 0) {
              // Ficou mais caro depois de pago: pago em parte; abre a mensagem com o Pix da diferença.
              toast.success(`Pedido atualizado · falta pagar ${brl(ajuste.falta)}`);
              const novo: Order = {
                ...editing,
                total: ajuste.paid + ajuste.falta,
                paymentReceived: false,
                paidAmount: ajuste.paid,
              };
              setTimeout(() => {
                setMessagePix(true);
                setMessageFor(novo);
              }, 400);
            } else if (ajuste.sobra > 0) {
              toast.success(`Pedido atualizado · sobra ${brl(ajuste.sobra)} para devolver ao cliente`);
            } else {
              toast.success("Pedido atualizado");
            }
          } catch (e: any) {
            console.error("Erro ao editar pedido:", e);
            toast.error(friendlyError(e, "Falha ao salvar"));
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
        pixLink={messagePix}
        onClose={() => setMessageFor(null)}
      />

      <OrderHistoryDialog open={!!historyFor} order={historyFor} onClose={() => setHistoryFor(null)} />

      <OrderSummaryDialog
        open={!!viewing}
        order={viewing}
        client={viewing ? ((clients as Client[]).find((c) => c.id === viewing.clientId) ?? null) : null}
        settings={appSettings}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}

// ---------- Expanded order (edit discounts) ----------
function OrderExpanded({
  order,
  products,
  onSaveDiscount,
}: {
  order: Order;
  products: Product[];
  onSaveDiscount: (items: OrderItem[], dt: DiscountType, dv: number) => void;
}) {
  const [items, setItems] = useState<OrderItem[]>(order.items);
  const [dt, setDt] = useState<DiscountType>(order.discountType);
  const [dv, setDv] = useState<number>(order.discountValue);
  const totals = computeOrderTotals(items, dt, dv, order.deliveryFee ?? 0);
  const { cost, profit, margin } = computeOrderProfit(
    { items, total: totals.total, deliveryFee: totals.deliveryFee },
    products,
  );
  const changed =
    JSON.stringify(items) !== JSON.stringify(order.items) || dt !== order.discountType || dv !== order.discountValue;

  const patchItem = (id: string, patch: Partial<OrderItem>) =>
    setItems((cur) =>
      cur.map((it) => (it.id === id ? { ...it, ...patch, lineTotal: computeLineTotal({ ...it, ...patch }) } : it)),
    );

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
                  <button
                    onClick={() => patchItem(it.id!, { quantity: Math.max(1, it.quantity - 1) })}
                    className="grid h-6 w-6 place-items-center rounded-lg hover:bg-input text-muted-foreground hover:text-foreground"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="num w-5 text-center text-[11px] font-bold text-foreground">{it.quantity}</span>

                  <button
                    onClick={() => patchItem(it.id!, { quantity: it.quantity + 1 })}
                    className="grid h-6 w-6 place-items-center rounded-lg hover:bg-input text-muted-foreground hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <div className="num text-xs font-bold text-foreground">{brl(it.lineTotal || 0)}</div>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border mt-2">
          <div className="flex items-center gap-2">
            <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
              <SelectTrigger className="h-8 w-24 border-border bg-[bg-muted/20] text-[10px] uppercase font-bold tracking-wider text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover rounded-md p-1 shadow-2xl">
                <SelectItem value="none" className="text-xs focus:bg-accent focus:text-foreground rounded-md">
                  Sem desc.
                </SelectItem>
                <SelectItem value="amount" className="text-xs focus:bg-accent focus:text-foreground rounded-md">
                  Valor (R$)
                </SelectItem>
                <SelectItem value="percent" className="text-xs focus:bg-accent focus:text-foreground rounded-md">
                  Perc. (%)
                </SelectItem>
              </SelectContent>
            </Select>
            {dt !== "none" && (
              <Input
                type="number"
                min={0}
                value={dv}
                onChange={(e) => setDv(Number(e.target.value))}
                className="h-8 w-20 border-border bg-[bg-muted/20] text-xs text-foreground"
              />
            )}
          </div>
          <div className="text-right">
            <div className="num text-xs font-bold text-foreground">{brl(totals.total)}</div>
            <div className="num text-[10px] font-medium text-muted-foreground">
              Lucro {brl(profit)} ({Math.round(margin * 100)}%)
            </div>
          </div>
        </div>

        {changed && (
          <Button
            size="sm"
            onClick={() => onSaveDiscount(items, dt, dv)}
            className="w-full h-9 rounded-md bg-primary hover:bg-primary/90 text-white font-bold transition-all border-none"
          >
            Salvar alterações
          </Button>
        )}
      </div>
    </div>
  );
}

type DraftItem = OrderItem & { _key: string };

/** Seção recolhível (endereço, mais opções): fechada por padrão, abre ao clicar. */
function Fold({
  title,
  hint,
  icon: Icon = MapPin,
  solid,
  plain,
  children,
}: {
  title: string;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  solid?: boolean;
  /** Sem quadro: só a linha com título (usado em "Mais opções"). */
  plain?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={cn(
        plain ? "" : "rounded-xl border bg-card/40",
        !plain && (solid ? "border-border" : "border-dashed border-border"),
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn("flex w-full items-center gap-3 text-left", plain ? "py-1" : "px-4 py-3.5")}
      >
        <Icon className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-foreground">{title}</span>
          {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>
      {open && <div className={cn(plain ? "pt-4" : "border-t border-border px-4 py-5")}>{children}</div>}
    </div>
  );
}

/** Etapa do pedido, igual ao checkout: aberta, concluída (linha com "Alterar") ou aguardando. */
function StepBlock({
  n,
  title,
  state,
  summary,
  hint,
  action,
  onEdit,
  children,
}: {
  n: number;
  title: string;
  state: "open" | "done" | "wait";
  summary?: string;
  hint?: string;
  action?: React.ReactNode;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  if (state === "open")
    return (
      <section className="min-w-0 rounded-xl border border-primary bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
            {n}
          </span>
          <h3 className="min-w-0 flex-1 text-[17px] font-extrabold text-foreground">{title}</h3>
          {action}
        </div>
        <div className="space-y-4">{children}</div>
      </section>
    );
  const done = state === "done";
  return (
    <section
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 sm:px-5",
        !done && "opacity-55",
      )}
    >
      <span
        className={cn(
          "grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold",
          done ? "bg-[#059669] text-white" : "bg-secondary text-muted-foreground",
        )}
      >
        {done ? <Check className="h-3.5 w-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-extrabold text-foreground">{title}</h3>
        <p className="truncate text-[13px] text-muted-foreground">{done ? summary : hint}</p>
      </div>
      {done && (
        <Button
          type="button"
          variant="outline"
          onClick={onEdit}
          className="h-9 shrink-0 rounded-[10px] border-border bg-transparent px-3 text-[13px] font-bold"
        >
          Alterar
        </Button>
      )}
    </section>
  );
}

/** Linha de escolha única (entrega e pagamento). */
function ChoiceRow({
  on,
  icon,
  title,
  text,
  price,
  onClick,
}: {
  on: boolean;
  icon: React.ReactNode;
  title: string;
  text: string;
  price?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-[10px] border px-3.5 py-3 text-left transition",
        on ? "border-primary bg-[#12273b]" : "border-border hover:bg-accent",
      )}
    >
      <span
        className={cn(
          "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2",
          on ? "border-primary" : "border-[#5d7690]",
        )}
      >
        {on && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
      </span>
      <span className={cn("shrink-0", on ? "text-[#6db5f7]" : "text-muted-foreground")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-foreground">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
      {price && <span className="num shrink-0 text-sm font-bold text-foreground">{price}</span>}
    </button>
  );
}

function OrderFormDialog({
  open,
  mode,
  initial,
  onClose,
  onSubmit,
  products,
  clients,
  presetClient = null,
}: {
  open: boolean;
  mode: "create" | "edit";
  initial: Order | null;
  onClose: () => void;
  onSubmit: (input: OrderInput) => Promise<void>;
  products: Product[];
  clients: Client[];
  /** Novo pedido aberto pelo perfil: a cliente já vem escolhida. */
  presetClient?: Client | null;
}) {
  const { upsert: upsertClient } = useClientMutations();
  const { data: deliveryBase } = useDeliveryBase();
  const { data: deliveryRules = [] } = useDeliveryRules();
  const [currentStep, setCurrentStep] = useState(0);
  /** Etapas já liberadas (no Editar, todas). */
  const [reached, setReached] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [newClient, setNewClient] = useState(false);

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
  const [trackingCode, setTrackingCode] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const { data: carriers = [] } = useCarriers();
  const [status, setStatus] = useState<OrderStatus>("pending");
  const [notes, setNotes] = useState("");
  const [orderDate, setOrderDate] = useState<string>(() => toLocalDateTimeInput(new Date()));
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [createViaLink, setCreateViaLink] = useState(false);
  const [payOnDelivery, setPayOnDelivery] = useState(false);
  /** Novo pedido: o cliente já pagou. */
  const [markPaid, setMarkPaid] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [installments, setInstallments] = useState(1);
  const { data: appSettings } = useAppSettings();

  const [coupon, setCoupon] = useState<(AppliedCoupon & CouponRules) | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const baseTotals = computeOrderTotals(items, dt, dv, deliveryFee);
  // Cupom desconta só dos produtos (ou zera o frete, se for de frete grátis), igual ao checkout.
  const couponResult = applyCoupon(baseTotals.subtotal, baseTotals.deliveryFee, coupon);
  const totals = coupon
    ? {
        ...baseTotals,
        discountAmount: couponResult.discount,
        deliveryFee: couponResult.shipping,
        total: couponResult.total,
      }
    : baseTotals;

  const applyCouponCode = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await validateCoupon(code);
      if (res.ok) {
        const rules = { minSubtotal: res.minSubtotal, deliveryScope: res.deliveryScope };
        const blocked = couponEligibility(baseTotals.subtotal, deliveryType, rules);
        if (blocked) setCouponError(blocked);
        else {
          setCoupon({ code: res.code, type: res.type, value: res.value, ...rules });
          setCouponInput("");
          // O servidor usa o desconto do cupom no lugar do manual.
          setDt("none");
          setDv(0);
        }
      } else setCouponError(res.error);
    } catch {
      setCouponError("Não foi possível validar o cupom.");
    } finally {
      setCouponLoading(false);
    }
  };

  // Remove o cupom se os itens ou a forma de entrega deixarem de atender às regras.
  useEffect(() => {
    if (!coupon) return;
    const blocked = couponEligibility(baseTotals.subtotal, deliveryType, coupon);
    if (blocked) {
      setCoupon(null);
      setCouponError(blocked);
    }
  }, [coupon, baseTotals.subtotal, deliveryType]);

  const reset = () => {
    setMarkPaid(false);
    setCurrentStep(0);
    setReached(0);
    setSummaryOpen(false);
    setNewClient(false);
    setQ("");
    setClientId(null);
    setClientName("");
    setClientPhone("");
    setEmail("");
    setCpf("");
    setCep("");
    setStreet("");
    setNumber("");
    setComplement("");
    setReference("");
    setNeighborhood("");
    setCity("");
    setState("");

    setItems([]);
    setDt("none");
    setDv(0);
    setCoupon(null);
    setCouponInput("");
    setCouponError(null);
    setDeliveryType("standard");
    setDeliveryFee(0);
    setStatus("pending");
    setNotes("");
    setOrderDate(toLocalDateTimeInput(new Date()));
    setDeliveryDate("");
    setCreateViaLink(false);
    setPayOnDelivery(false);
    setPaymentMethod("pix");
    setInstallments(1);
  };

  // Preenche o formulário quando abrir para editar
  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initial) {
      setCurrentStep(0);
      setReached(4);
      setSummaryOpen(false);
      setNewClient(false);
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
      setPayOnDelivery(!!initial.allowPayOnDelivery);
      setDeliveryType(initial.deliveryType ?? "standard");
      setTrackingCode(initial.trackingCode ?? "");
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
      if (presetClient) fillFromClient(presetClient);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id, mode, presetClient?.id]);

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
    setClientId(null);
    setClientName("");
    setClientPhone("");
    setQ("");
    setEmail("");
    setCpf("");
    setCep("");
    setStreet("");
    setNumber("");
    setComplement("");
    setReference("");
    setNeighborhood("");
    setCity("");
    setState("");
  };

  const [quickEdit, setQuickEdit] = useState<Client | null>(null);
  const pickClient = (id: string) => {
    const client = clients.find((candidate) => candidate.id === id);
    if (client) fillFromClient(client);
  };

  const addProduct = (productId: string, variant: "unit" | "box") => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const isAmpoule = variant === "unit" && hasAmpouleVariant(p);
    // Mesmo preço do checkout: promocional quando preenchido e menor que a venda.
    // O preço cheio fica guardado para mostrar o desconto no resumo.
    const listPrice = isAmpoule ? p.ampoulePrice! : p.price;
    const price = isAmpoule
      ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice)
      : effectivePrice(p.price, p.promoPrice);
    const item: DraftItem = {
      _key: `${productId}-${variant}-${Date.now()}`,
      productId,
      name: isAmpoule ? `${p.name} · Ampola` : `${p.name} · Caixa`,
      price,
      listPrice: listPrice > price ? listPrice : undefined,
      quantity: 1,
      variant,
      dosesPerUnit: p.dosesPerUnit,
      weeksPerDose: p.weeksPerDose,
      itemDiscountType: "none",
      itemDiscountValue: 0,
      lineTotal: price,
    };
    setItems((cur) => {
      const existing = cur.find((x) => x.productId === productId && x.variant === variant);
      if (existing)
        return cur.map((x) =>
          x._key === existing._key
            ? { ...x, quantity: x.quantity + 1, lineTotal: computeLineTotal({ ...x, quantity: x.quantity + 1 }) }
            : x,
        );
      return [...cur, item];
    });
  };

  const patch = (key: string, p: Partial<DraftItem>) =>
    setItems((cur) =>
      cur.map((it) => (it._key === key ? { ...it, ...p, lineTotal: computeLineTotal({ ...it, ...p }) } : it)),
    );

  const removeItem = (key: string) => setItems((cur) => cur.filter((it) => it._key !== key));

  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return;
    const pendingLink = mode === "edit" && initial?.status === "waiting_client" && !clientId;
    if (!createViaLink && !pendingLink && (!clientName.trim() || !clientPhone.trim())) {
      setCurrentStep(1);
      return toast.error("Escolha o cliente do pedido");
    }
    if (items.length === 0) {
      setCurrentStep(0);
      return toast.error("Adicione ao menos um item");
    }

    setSaving(true);
    try {
      if (createViaLink && mode === "create") {
        await onSubmit({
          // Com cliente escolhido, o link já vai pré-preenchido e o cliente pode corrigir os dados.
          clientId: clientId ?? null,
          clientName: clientId ? clientName.trim() : "",
          clientPhone: clientId ? digitsOnly(clientPhone) : "",
          ...(clientId
            ? {
                clientEmail: (email || "").trim(),
                clientCpf: digitsOnly(cpf || ""),
                deliveryCep: digitsOnly(cep || ""),
                deliveryStreet: (street || "").trim(),
                deliveryNumber: (number || "").trim(),
                deliveryComplement: (complement || "").trim(),
                deliveryNeighborhood: (neighborhood || "").trim(),
                deliveryCity: (city || "").trim(),
                deliveryState: (state || "").trim(),
                deliveryReference: (reference || "").trim(),
              }
            : {}),
          items: items.map(({ _key, ...rest }) => rest),
          discountType: dt,
          discountValue: dv,
          couponCode: coupon?.code ?? null,
          deliveryFee,
          status: "waiting_client",
          origin: "link",
          allowPayOnDelivery: payOnDelivery && deliveryType === "motoboy",
          notes: notes?.trim() || "",
          paymentMethod: null,
          installments: null,
          deliveryType,
          trackingCode,
          createdAt: parseDateInput(orderDate, new Date()),
          deliveryDate: deliveryDate || null,
        } as OrderInput);
        reset();
        onClose();
        return;
      }
      if (pendingLink) {
        // Pedido por link ainda sem cliente: salva só itens/valores, sem criar cliente vazio.
        await onSubmit({
          clientId: null,
          clientName: "",
          clientPhone: "",
          items: items.map(({ _key, ...rest }) => rest),
          discountType: dt,
          discountValue: dv,
          couponCode: coupon?.code ?? null,
          deliveryFee,
          status: "waiting_client",
          origin: initial?.origin ?? "link",
          allowPayOnDelivery: payOnDelivery && deliveryType === "motoboy",
          notes: notes?.trim() || "",
          paymentMethod: null,
          installments: null,
          deliveryType,
          trackingCode,
          createdAt: parseDateInput(orderDate, new Date()),
          deliveryDate: deliveryDate || null,
        } as OrderInput);
        onClose();
        return;
      }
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
        toast.info(`Cliente já cadastrado como ${savedClient.name}. O cadastro existente será utilizado.`, {
          id: "client-reused",
        });
        fillFromClient(savedClient);
      }
      const duplicateNotice = clientDuplicateNotice({
        duplicateName: savedClient.duplicateOf?.name,
        typedPhone: clientPhone,
        storedPhone: initial?.clientPhone ?? "",
      });
      if (duplicateNotice) toast.info(duplicateNotice, { id: "client-duplicate" });

      const addressSource = savedClient.existed && !clientId ? savedClient : null;

      const payload: OrderInput = {
        clientId: savedClient?.id ?? clientId ?? null,
        clientName: clientName.trim(),
        clientPhone: digitsOnly(clientPhone),
        items: items.map(({ _key, ...rest }) => rest),
        discountType: dt,
        discountValue: dv,
        couponCode: coupon?.code ?? null,
        deliveryFee,
        status: createViaLink ? "waiting_client" : status,
        origin: createViaLink ? "link" : "site",
        ...(createViaLink || initial?.origin === "link"
          ? { allowPayOnDelivery: payOnDelivery && deliveryType === "motoboy" }
          : {}),
        notes: notes?.trim() || "",
        paymentMethod: createViaLink ? null : paymentMethod,
        installments: !createViaLink && paymentMethod === "cartao" ? installments : null,
        ...(!isEdit && !createViaLink && markPaid ? { paid: true } : {}),
        deliveryType,
        trackingCode,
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
      toast.error(friendlyError(e, "Erro ao salvar pedido"));
    } finally {
      setSaving(false);
    }
  };

  const isEdit = mode === "edit";
  // Editando pedido que já tinha pagamento: o resumo mostra "Já pago" e quanto falta (ou sobra).
  const paidBefore = isEdit && initial ? paidSoFar(initial) : 0;
  const paidHow = initial?.paymentMethod === "pix" ? "Pix" : initial?.paymentMethod === "cartao" ? "cartão" : "";
  const pendingLinkOrder = isEdit && initial?.status === "waiting_client" && !clientId;
  const close = () => {
    onClose();
    if (!isEdit) reset();
  };

  // Tela cheia: a página de trás não rola enquanto o pedido está aberto.
  useEffect(() => {
    if (!open) return;
    const el = document.documentElement;
    const before = el.style.overflow;
    el.style.overflow = "hidden";
    return () => {
      el.style.overflow = before;
    };
  }, [open]);

  const stepState = (i: number) => (i === currentStep ? "open" : i < reached ? "done" : "wait");
  const goNext = () => {
    if (currentStep === 0 && items.length === 0) return void toast.error("Adicione ao menos um item");
    if (currentStep === 1 && !createViaLink && !pendingLinkOrder && (!clientName.trim() || !clientPhone.trim()))
      return void toast.error("Escolha o cliente do pedido");
    const next = currentStep + 1;
    setReached((r) => Math.max(r, next));
    setCurrentStep(next);
  };
  const nextBtn = (text: string) => (
    <Button type="button" onClick={goNext} className="h-[46px] w-full rounded-[10px] text-sm font-extrabold">
      {text}
    </Button>
  );

  const qty = items.reduce((s, it) => s + it.quantity, 0);
  const itemsText = `${qty} ${qty === 1 ? "item" : "itens"}`;
  const addressText = [street && `${street}${number ? `, ${number}` : ""}`, neighborhood, city]
    .filter(Boolean)
    .join(" · ");
  const hasClient = !!clientId || (isEdit && !!clientName.trim());
  const clientSummary = hasClient
    ? [clientName, maskPhone(clientPhone), createViaLink && "pedido por link"].filter(Boolean).join(" · ")
    : "O cliente preenche pelo link";
  const deliverySummary = [
    deliveryType === "motoboy" ? "Motoboy" : "Transportadora",
    brl(totals.deliveryFee),
    !createViaLink && addressText,
  ]
    .filter(Boolean)
    .join(" · ");
  const paySummary = createViaLink
    ? "O cliente escolhe no link"
    : paymentMethod === "cartao"
      ? `Cartão · ${installments}x`
      : paymentMethod === "dinheiro"
        ? "Dinheiro"
        : "Pix";
  const saveLabel = saving
    ? "Salvando..."
    : isEdit
      ? "Salvar alterações"
      : createViaLink
        ? "Criar link do pedido"
        : markPaid
          ? `Salvar como pago · ${brl(totals.total)}`
          : `Salvar pedido · ${brl(totals.total)}`;
  const field = "h-[46px] rounded-[10px] border-border bg-[#12161b] text-sm text-foreground shadow-none";
  const label = "text-[13px] font-bold text-muted-foreground";
  const selectItem = "rounded-lg text-sm text-muted-foreground focus:bg-secondary focus:text-foreground";

  return (
    <Dialog
      open={open}
      modal={false}
      onOpenChange={(o) => {
        if (quickEdit || newClient) return;
        if (!o) close();
      }}
    >
      <DialogContent
        onEscapeKeyDown={(e) => {
          if (quickEdit || newClient) e.preventDefault();
        }}
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="admin-shell-content bottom-0 left-0 right-0 top-0 block h-[100dvh] max-h-none w-auto max-w-none translate-x-0 translate-y-0 overflow-y-auto overscroll-contain rounded-none border-0 bg-background p-0 text-foreground shadow-none custom-scrollbar data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:w-auto sm:rounded-none sm:p-0 md:left-[92px] [&>button:last-child]:hidden"
      >
        <ClientEditDialog
          open={!!quickEdit}
          onOpenChange={(o) => {
            if (!o) setQuickEdit(null);
          }}
          client={quickEdit}
          onSaved={(c) => {
            if (c?.id && c.id === clientId) fillFromClient(c);
          }}
        />
        <ClientEditDialog
          open={newClient}
          onOpenChange={setNewClient}
          client={null}
          onSaved={(c) => {
            if (c?.id) {
              fillFromClient(c);
              setQ("");
            }
          }}
        />
        <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-5 sm:px-8 sm:pt-8">
          <DialogHeader className="mb-5 flex-row items-center gap-3 space-y-0 text-left">
            <DialogTitle className="min-w-0 flex-1 truncate text-2xl font-extrabold leading-8 tracking-tight text-foreground">
              {isEdit ? "Editar pedido" : "Novo pedido"}
            </DialogTitle>
            {paidBefore > 0 && (
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                  initial?.paymentReceived ? "bg-success/15 text-success" : "bg-amber-500/15 text-amber-500"
                }`}
              >
                {initial?.paymentReceived ? "Pago" : "Pago em parte"}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={close}
              className="h-11 shrink-0 rounded-[10px] border-border bg-transparent px-4 font-bold"
            >
              Cancelar
            </Button>
          </DialogHeader>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_370px]">
            <aside className="min-w-0 rounded-xl border border-border bg-card lg:sticky lg:top-8 lg:order-2">
              <button
                type="button"
                aria-expanded={summaryOpen}
                onClick={() => setSummaryOpen(!summaryOpen)}
                className="flex w-full items-center gap-2 px-4 py-3.5 text-left text-sm font-bold text-foreground lg:hidden"
              >
                <span className="min-w-0 flex-1 truncate">
                  {summaryOpen ? "Ocultar resumo" : "Ver resumo"} · {itemsText}
                </span>
                <ChevronDown
                  className={cn("h-4 w-4 text-muted-foreground transition-transform", summaryOpen && "rotate-180")}
                />
                <span className="num text-base font-extrabold">{brl(totals.total)}</span>
              </button>
              <div
                className={cn(
                  "space-y-4 p-4 sm:p-5 lg:block",
                  summaryOpen ? "border-t border-border lg:border-t-0" : "hidden",
                )}
              >
                <div className="flex items-center gap-2">
                  <h3 className="flex-1 text-base font-extrabold text-foreground">Resumo</h3>
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setItems([])}
                      className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Limpar tudo
                    </button>
                  )}
                </div>
                {items.length === 0 ? (
                  <p className="rounded-[10px] bg-secondary py-6 text-center text-[13px] text-muted-foreground">
                    Adicione produtos ao pedido.
                  </p>
                ) : (
                  <ul className="max-h-72 divide-y divide-[#222931] overflow-y-auto custom-scrollbar">
                    {items.map((it) => {
                      const prod = products.find((x) => x.id === it.productId);
                      const qtyBtn =
                        "grid h-7 w-7 place-items-center rounded-lg bg-secondary text-[#6db5f7] transition hover:bg-accent";
                      return (
                        <li key={it._key} className="flex items-start gap-3 py-2.5 first:pt-0">
                          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white">
                            {prod?.image ? (
                              <img src={prod.image} alt="" className="h-full w-full object-contain p-0.5" />
                            ) : null}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold leading-snug">{it.name}</span>
                            <span className="num mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <button
                                type="button"
                                aria-label={it.quantity > 1 ? "Diminuir" : "Remover"}
                                onClick={() =>
                                  it.quantity > 1 ? patch(it._key, { quantity: it.quantity - 1 }) : removeItem(it._key)
                                }
                                className={qtyBtn}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-sm font-bold text-foreground">{it.quantity}</span>
                              <button
                                type="button"
                                aria-label="Aumentar"
                                onClick={() => patch(it._key, { quantity: it.quantity + 1 })}
                                className={qtyBtn}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                              <span className="ml-1">× {brl(it.price)}</span>
                            </span>
                          </span>
                          <span className="num text-sm font-bold">{brl(computeLineTotal(it))}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {!isEdit && (
                  <div className="space-y-2">
                    {coupon ? (
                      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-secondary px-3 py-2.5">
                        <span className="text-[13px] font-bold text-[#6db5f7]">{coupon.code} aplicado</span>
                        <button
                          type="button"
                          aria-label="Remover cupom"
                          onClick={() => setCoupon(null)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Input
                          value={couponInput}
                          onChange={(e) => {
                            setCouponInput(e.target.value.toUpperCase());
                            setCouponError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void applyCouponCode();
                            }
                          }}
                          placeholder="Cupom de desconto"
                          aria-label="Cupom de desconto"
                          className={cn(field, "min-w-0 flex-1")}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={applyCouponCode}
                          disabled={couponLoading || !couponInput.trim()}
                          className="h-[46px] rounded-[10px] border-border bg-transparent px-4 font-bold"
                        >
                          {couponLoading ? "..." : "Aplicar"}
                        </Button>
                      </div>
                    )}
                    {couponError && <p className="text-xs font-medium text-destructive">{couponError}</p>}
                  </div>
                )}

                {!coupon &&
                  (dt === "none" ? (
                    <button
                      type="button"
                      onClick={() => setDt("amount")}
                      className="text-[13px] font-bold text-[#6db5f7] hover:underline"
                    >
                      + Desconto manual
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
                        <SelectTrigger aria-label="Tipo de desconto" className={field}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none" className={selectItem}>
                            Sem desconto
                          </SelectItem>
                          <SelectItem value="amount" className={selectItem}>
                            Valor fixo (R$)
                          </SelectItem>
                          <SelectItem value="percent" className={selectItem}>
                            Percentual (%)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        value={dv || ""}
                        onChange={(e) => setDv(Number(e.target.value))}
                        placeholder={dt === "percent" ? "%" : "R$"}
                        aria-label="Valor do desconto"
                        className={field}
                      />
                    </div>
                  ))}

                <div className="space-y-2 rounded-[10px] bg-[#12161b] p-4 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="num font-semibold text-foreground">
                      {brl(totals.subtotal + promoSavings(items))}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Frete ({deliveryType === "motoboy" ? "Motoboy" : "Transportadora"})</span>
                    <span className="num font-semibold text-foreground">
                      {coupon?.type === "free_shipping" ? "Grátis (cupom)" : brl(totals.deliveryFee)}
                    </span>
                  </div>
                  {promoSavings(items) + totals.discountAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Desconto</span>
                      <span className="num font-semibold text-success">
                        −{brl(promoSavings(items) + totals.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between border-t border-border pt-3">
                    <span className="font-bold">Total</span>
                    <span className="num text-2xl font-extrabold text-foreground">{brl(totals.total)}</span>
                  </div>
                  {paidBefore > 0 && (
                    <div className="space-y-2 border-t border-border pt-3">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Já pago{paidHow ? ` (${paidHow})` : ""}</span>
                        <span className="num font-semibold text-foreground">{brl(paidBefore)}</span>
                      </div>
                      {totals.total - paidBefore > 0.009 ? (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Falta pagar</span>
                          <span className="num font-extrabold text-amber-500">{brl(totals.total - paidBefore)}</span>
                        </div>
                      ) : paidBefore - totals.total > 0.009 ? (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Sobra para devolver</span>
                          <span className="num font-extrabold text-success">{brl(paidBefore - totals.total)}</span>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
                {isEdit && currentStep !== 3 && (
                  <Button
                    type="button"
                    onClick={submit}
                    disabled={saving}
                    className="h-[46px] w-full rounded-[10px] text-sm font-extrabold"
                  >
                    {saveLabel}
                  </Button>
                )}
              </div>
            </aside>

            <div className="min-w-0 space-y-3 lg:order-1">
              <StepBlock
                n={1}
                title="Produtos"
                state={stepState(0)}
                summary={[itemsText, ...items.map((it) => `${it.quantity}x ${it.name}`)].join(" · ")}
                onEdit={() => setCurrentStep(0)}
              >
                <ProductRowList
                  products={products}
                  counts={items.reduce<Record<string, number>>((acc, it) => {
                    if (it.productId) acc[it.productId] = (acc[it.productId] ?? 0) + it.quantity;
                    return acc;
                  }, {})}
                  onPick={addProduct}
                />
                {nextBtn("Ir para cliente")}
              </StepBlock>

              <StepBlock
                n={2}
                title="Cliente"
                state={stepState(1)}
                summary={clientSummary}
                hint="Escolha os produtos para continuar"
                onEdit={() => setCurrentStep(1)}
              >
                {!isEdit && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-border px-3.5 py-3">
                    <Link className="h-[18px] w-[18px] shrink-0 text-[#6db5f7]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">Pedido por link</span>
                      <span className="block text-xs text-muted-foreground">
                        {createViaLink && clientId
                          ? `O link vai pré-preenchido com os dados de ${clientName}. O cliente pode corrigir.`
                          : "O cliente preenche nome, WhatsApp e endereço. Escolher um cliente abaixo é opcional."}
                      </span>
                    </span>
                    <Switch checked={createViaLink} onCheckedChange={setCreateViaLink} />
                  </label>
                )}
                {hasClient ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-[10px] bg-secondary p-3.5">
                    <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7]">
                      {initials(clientName)}
                    </span>
                    <div className="min-w-0 flex-1 basis-40">
                      <div className="break-words text-[15px] font-bold text-foreground">{clientName}</div>
                      <div className="num text-[13px] text-muted-foreground">
                        {[maskPhone(clientPhone), cpf && `CPF ${cpf}`].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <div className="flex w-full gap-2 sm:w-auto">
                      {clientId && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            const c = clients.find((x) => x.id === clientId);
                            if (c) setQuickEdit(c);
                          }}
                          className="h-10 flex-1 rounded-[10px] border-border bg-transparent px-3.5 font-bold sm:flex-none"
                        >
                          Editar
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={clearSelectedClient}
                        className="h-10 flex-1 rounded-[10px] border-border bg-transparent px-3.5 font-bold sm:flex-none"
                      >
                        Trocar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Buscar cliente por nome ou WhatsApp"
                        onChange={(e) => setQ(e.target.value)}
                        value={q}
                        className="h-[46px] rounded-full border-border bg-[#12161b] pl-11 text-sm text-foreground shadow-none"
                      />
                      {q.trim().length > 0 && (
                        <ClientSearchResults
                          clients={clients}
                          q={q}
                          onPick={(c) => {
                            pickClient(c.id);
                            setQ("");
                          }}
                          onEdit={(c) => setQuickEdit(c)}
                        />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewClient(true)}
                      className="inline-flex items-center gap-2 text-sm font-bold text-[#6db5f7] hover:underline"
                    >
                      <UserPlus className="h-4 w-4" /> Cadastrar novo cliente
                    </button>
                  </>
                )}
                {nextBtn("Ir para entrega")}
              </StepBlock>

              <StepBlock
                n={3}
                title="Entrega"
                state={stepState(2)}
                summary={deliverySummary}
                hint="Escolha o cliente para continuar"
                onEdit={() => setCurrentStep(2)}
              >
                {!createViaLink && (
                  <Fold
                    title="Endereço de entrega"
                    hint={addressText || "Normalmente o cliente preenche pelo link · toque para preencher"}
                    solid
                  >
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label className={label}>CEP</Label>
                          <Input
                            value={cep}
                            onChange={(e) => {
                              const masked = maskCEP(e.target.value);
                              setCep(masked);
                              if (digitsOnly(masked).length === 8) {
                                // Auto-fetch CEP
                                fetch(`https://viacep.com.br/ws/${digitsOnly(masked)}/json/`)
                                  .then((r) => r.json())
                                  .then((j) => {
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
                            className={field}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className={label}>Rua</Label>
                          <Input
                            value={street}
                            onChange={(e) => setStreet(e.target.value)}
                            placeholder="Logradouro"
                            className={field}
                          />
                        </div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                          <Label className={label}>Número</Label>
                          <Input
                            value={number}
                            onChange={(e) => setNumber(e.target.value)}
                            placeholder="123"
                            className={field}
                          />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label className={label}>Bairro</Label>
                          <Input
                            value={neighborhood}
                            onChange={(e) => setNeighborhood(e.target.value)}
                            placeholder="Bairro"
                            className={field}
                          />
                        </div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label className={label}>Complemento (opcional)</Label>
                          <Input
                            value={complement}
                            onChange={(e) => setComplement(e.target.value)}
                            placeholder="Apto, bloco..."
                            className={field}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className={label}>Ponto de referência (opcional)</Label>
                          <Input
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            placeholder="Próximo à praça, portão azul..."
                            className={field}
                          />
                        </div>
                      </div>
                    </div>
                  </Fold>
                )}

                <div role="radiogroup" aria-label="Forma de entrega" className="space-y-2">
                  <ChoiceRow
                    on={deliveryType === "motoboy"}
                    icon={<Bike className="h-5 w-5" />}
                    title="Motoboy"
                    text="Entrega no mesmo dia"
                    price={deliveryType === "motoboy" ? brl(deliveryFee) : undefined}
                    onClick={() => setDeliveryType("motoboy")}
                  />
                  <ChoiceRow
                    on={deliveryType === "standard"}
                    icon={<Truck className="h-5 w-5" />}
                    title="Transportadora"
                    text="Prazo conforme região"
                    price={deliveryType === "standard" ? brl(deliveryFee) : undefined}
                    onClick={() => setDeliveryType("standard")}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className={label}>
                      {deliveryType === "motoboy" ? "Taxa de entrega (motoboy)" : "Taxa de envio (transportadora)"}
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        value={deliveryFee || ""}
                        onChange={(e) => setDeliveryFee(Number(e.target.value))}
                        placeholder="R$ 0,00"
                        className={cn(field, "min-w-0 flex-1")}
                      />
                      {deliveryType === "motoboy" && (
                        <Button
                          type="button"
                          variant="outline"
                          className="h-[46px] gap-2 rounded-[10px] border-border bg-transparent px-3.5 font-bold"
                          onClick={() => {
                            // Mesma regra do checkout: taxa do bairro na cidade, senão a taxa geral da cidade.
                            if (!city.trim()) return toast.error("Preencha a cidade para calcular");
                            const rule = findMotoboyRule(deliveryRules, city, neighborhood);
                            if (!rule)
                              return toast.info(`Motoboy não atende este endereço: sem taxa cadastrada para ${city}.`);
                            setDeliveryFee(rule.fee);
                            toast.success(`Taxa calculada: ${brl(rule.fee)}`);
                          }}
                        >
                          <MapPin className="h-4 w-4" /> Calcular
                        </Button>
                      )}
                    </div>
                  </div>
                  {deliveryType === "standard" && (
                    <div className="space-y-2">
                      <Label className={label}>Código de rastreio (opcional)</Label>
                      <Input
                        value={trackingCode}
                        onChange={(e) => setTrackingCode(e.target.value.toUpperCase())}
                        placeholder="Ex.: BR123456789"
                        className={field}
                      />
                    </div>
                  )}
                </div>

                <Fold
                  title="Mais opções"
                  hint={`Observações, status e data · ${orderStatusLabel(status)}${notes.trim() ? " · com observação" : ""}`}
                  icon={LayoutList}
                  solid
                >
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className={label}>Observações do pedido</Label>
                      <Textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Adicione observações importantes sobre o pedido ou entrega..."
                        className="h-24 resize-none rounded-[10px] border-border bg-[#12161b] text-foreground"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label className={label}>Status do pedido</Label>
                        <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                          <SelectTrigger className={field}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((s) => (
                              <SelectItem key={s} value={s} className={selectItem}>
                                {orderStatusLabel(s)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className={label}>Data do pedido</Label>
                        <Input
                          type="datetime-local"
                          value={orderDate}
                          onChange={(e) => setOrderDate(e.target.value)}
                          className={field}
                        />
                      </div>
                    </div>
                  </div>
                </Fold>
                {nextBtn("Ir para pagamento")}
              </StepBlock>

              <StepBlock
                n={4}
                title="Pagamento"
                state={stepState(3)}
                summary={paySummary}
                hint="Escolha a entrega para continuar"
                onEdit={() => setCurrentStep(3)}
              >
                {deliveryType === "motoboy" && (createViaLink || initial?.origin === "link") && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-border px-3.5 py-3">
                    <Banknote className="h-5 w-5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">Pagar na entrega</span>
                      <span className="block text-xs text-muted-foreground">Libera essa opção no link do cliente</span>
                    </span>
                    <Switch checked={payOnDelivery} onCheckedChange={setPayOnDelivery} />
                  </label>
                )}
                {createViaLink ? (
                  <p className="rounded-[10px] bg-secondary px-3.5 py-3 text-[13px] text-muted-foreground">
                    O cliente escolhe a forma de pagamento ao abrir o link.
                  </p>
                ) : (
                  <>
                    <div role="radiogroup" aria-label="Forma de pagamento" className="space-y-2">
                      <ChoiceRow
                        on={paymentMethod === "pix"}
                        icon={<PixMark className="h-5 w-5" />}
                        title="Pix"
                        text="Aprovação imediata"
                        onClick={() => setPaymentMethod("pix")}
                      />
                      <ChoiceRow
                        on={paymentMethod === "cartao"}
                        icon={<CreditCard className="h-5 w-5" />}
                        title="Cartão de crédito"
                        text="Até 12x"
                        onClick={() => setPaymentMethod("cartao")}
                      />
                    </div>
                    {paymentMethod === "cartao" && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => {
                          const charge = calculateCreditCharge(
                            totals.total,
                            count,
                            appSettings as unknown as Record<string, unknown>,
                          ).charge;
                          const on = installments === count;
                          return (
                            <button
                              key={count}
                              type="button"
                              aria-pressed={on}
                              onClick={() => setInstallments(count)}
                              className={cn(
                                "num rounded-[10px] border px-2 py-2.5 text-center text-[13px] font-bold transition",
                                on
                                  ? "border-primary bg-[#12273b] text-foreground"
                                  : "border-border text-foreground hover:bg-accent",
                              )}
                            >
                              {count}x de {brl(charge / count)}
                              <span className="block text-[11px] font-medium text-muted-foreground">
                                Cobrar {brl(charge)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {!isEdit && (
                      <label
                        className={cn(
                          "flex w-fit cursor-pointer select-none items-center gap-2 text-[13px] font-bold transition",
                          markPaid ? "text-success" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={markPaid}
                          onChange={(e) => setMarkPaid(e.target.checked)}
                          className="h-[18px] w-[18px] cursor-pointer rounded-[5px] accent-emerald-500"
                        />
                        Pago
                      </label>
                    )}
                  </>
                )}
                <Button
                  type="button"
                  onClick={submit}
                  disabled={saving}
                  className="h-[46px] w-full rounded-[10px] text-sm font-extrabold"
                >
                  {saveLabel}
                </Button>
              </StepBlock>
            </div>
          </div>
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

  const filtered = products
    .filter(
      (p) =>
        p.available &&
        (p.name.toLowerCase().includes(term.toLowerCase()) ||
          (p.brand && p.brand.toLowerCase().includes(term.toLowerCase()))),
    )
    .slice(0, 10);

  useEffect(() => {
    setActiveIndex(-1);
  }, [term]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (selectedProduct) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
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
                      i === activeIndex ? "bg-primary/10 text-foreground" : "hover:bg-accent/50 text-foreground",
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
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">
                  {selectedProduct.brand}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedProduct(null)}
                className="rounded-lg hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">
              Selecione a apresentação
            </p>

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
                  <input
                    type="radio"
                    name="presentation"
                    value="box"
                    defaultChecked
                    className="h-4 w-4 accent-primary"
                  />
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
