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
import { validateCoupon, type OrderInput } from "@/services/db";
import { applyCoupon, couponEligibility, type AppliedCoupon, type CouponRules } from "@/utils/coupon";
import {
  computeLineTotal,
  computeOrderProfit,
  computeOrderTotals,
  effectivePrice,
  hasAmpouleVariant,
  promoSavings,
  ORDER_STATUS_LABEL,
  isOrderCompleted,
} from "@/types";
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
import { Bike, Banknote, Clock, Inbox, QrCode, Send, ShoppingCart, Save } from "lucide-react";
import { MonthFolder, itemsSummary } from "./orders/MonthViews";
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
  waiting_client: { label: "Aguardando", icon: Clock },
  confirmed: { label: "Confirmado", icon: Check },
  delivering: { label: "Motoboy", icon: Bike },
  dispatched: { label: "Despachado", icon: Truck },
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
    <div className="flex flex-1 gap-2 overflow-x-auto pb-1 lg:pb-0">
      {tabs.map((g) => {
        const on = group === g.key;
        const Icon = g.icon;
        return (
          <button
            key={g.key}
            type="button"
            onClick={() => onChange(g.key, null)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition",
              on ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" /> {g.label} <CountBadge n={count(g.items)} on={on} />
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
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition",
              on ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" /> <CountBadge n={deliveryCount(k)} on={on} />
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
      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition",
      on ? "bg-secondary text-foreground ring-1 ring-primary/60" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-card/40 p-1.5">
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

const LABEL = ORDER_STATUS_LABEL;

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

function StepIndicator({ current }: { current: number }) {
  const steps = ["Cliente", "Produtos", "Logística", "Resumo"];
  return (
    <div className="mb-10 flex items-center justify-between px-1 sm:mb-12 sm:px-2">
      {steps.map((step, i) => (
        <div key={step} className="flex flex-1 items-center">
          <div className="flex flex-col items-center gap-2 relative z-10">
            <div
              className={cn(
                "h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300",
                i < current
                  ? "bg-primary text-white"
                  : i === current
                    ? "bg-primary text-white ring-4 ring-primary/20"
                    : "bg-secondary text-muted-foreground border border-border",
              )}
            >
              {i < current ? <Check className="h-4 w-4" /> : i + 1}
            </div>
            <span
              className={cn(
                "text-[10px] font-bold uppercase tracking-widest absolute -bottom-6 whitespace-nowrap",
                i === current ? "text-foreground" : "text-muted-foreground/60",
              )}
            >
              {step}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className="flex-1 h-[2px] mx-4 bg-border relative top-[-12px] rounded-full overflow-hidden">
              <div className={cn("h-full bg-primary transition-all duration-500", i < current ? "w-full" : "w-0")} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const SECTION_NUM: Record<string, string> = { Produtos: "1", Cliente: "2", Entrega: "3", Pagamento: "4" };
function Section({
  title,
  description,
  children,
  className,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  /** Controle à direita do título (ex.: "Pedido por link"). */
  action?: React.ReactNode;
}) {
  const n = SECTION_NUM[title];
  if (!n) {
    return (
      <div className={cn("space-y-5", className)}>
        <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">{title}</h4>
        <div className="space-y-5">{children}</div>
      </div>
    );
  }
  // Novo pedido B (22/11/2026): cada parte num quadro, com o número numa bolinha.
  return (
    <section
      className={cn("min-w-0 space-y-4 rounded-[22px] border border-border/70 bg-card/40 p-4 sm:p-5", className)}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-bold text-foreground sm:text-lg">{title}</h3>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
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
  const { data: orders = [], isFetched: ordersFetched } = useOrders();
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: appSettings } = useAppSettings();
  const { setStatus, remove, create, update, setDiscount } = useOrderMutations();
  const { upsert: upsertClient } = useClientMutations();

  const [q, setQ] = useState("");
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
            setMessageFor(created);
          }, 500);
        }
      } catch (e: any) {
        console.error("Erro ao criar pedido:", e);
        toast.error(e?.message ?? "Falha ao criar");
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
  const filterProps: FilterProps = {
    group,
    sub,
    count: (items) => (items ? orders.filter((o) => items.some((s) => matchesSub(o, s))).length : orders.length),
    onChange: (g, s) => {
      setGroup(g);
      setSub(s);
    },
  };

  const monthGroups = useMemo(() => {
    const groups: Record<string, { label: string; orders: Order[]; current: boolean }> = {};
    const n = new Date();
    filtered.forEach((o) => {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      groups[key] ??= {
        label: monthYearLabel(d),
        orders: [],
        current: d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(),
      };
      groups[key].orders.push(o);
    });
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [filtered]);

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

  const now = new Date();
  const monthOrders = orders.filter((o) => {
    const d = new Date(o.createdAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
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
    <div className="space-y-6 text-muted-foreground">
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
      {
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex w-full items-center gap-2 lg:w-auto lg:max-w-sm">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/60" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Buscar por cliente, telefone ou código (#AV...)"
                  className="h-10 rounded-full border-border bg-secondary pl-10 text-sm text-foreground"
                />
              </div>
              <div className="flex shrink-0 items-center gap-1 rounded-full border border-border bg-secondary p-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Ver em grade"
                  aria-pressed={view === "grid"}
                  title="Ver em grade"
                  onClick={() => changeView("grid")}
                  className={cn(
                    "h-7 w-7 rounded-full p-0",
                    view === "grid"
                      ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Ver em lista"
                  aria-pressed={view === "list"}
                  title="Ver em lista"
                  onClick={() => changeView("list")}
                  className={cn(
                    "h-7 w-7 rounded-full p-0",
                    view === "list"
                      ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  <Rows3 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <StatusFilterMain
              {...filterProps}
              delivery={delivery}
              onDelivery={(v) => setDelivery(delivery === v ? "all" : v)}
              deliveryCount={(f) => orders.filter((o) => matchesDelivery(o, f)).length}
            />
            <Button onClick={() => setCreating(true)} className="h-10 rounded-full px-6 font-bold">
              <Plus className="mr-2 h-4 w-4" /> Novo pedido
            </Button>
          </div>
          <StatusFilterSub {...filterProps} />

          {filtered.length === 0 ? (
            <div className="glass-surface rounded-[22px] p-10 text-center text-sm text-muted-foreground">
              Nenhum pedido encontrado.
            </div>
          ) : (
            <div className="space-y-4">
              {monthGroups.map(([monthKey, group]) => (
                <MonthFolder
                  key={monthKey}
                  monthKey={monthKey}
                  label={group.label}
                  orders={group.orders}
                  defaultOpen={group.current}
                  view={view}
                  renderCard={(o) => {
                    const { qty, names } = itemsSummary(o);
                    const city = o.deliveryCity || clients.find((c) => c.id === o.clientId)?.city;
                    const when =
                      new Date(o.createdAt).toLocaleDateString("pt-BR") +
                      ", " +
                      new Date(o.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
                    const actionClass =
                      "h-8 w-8 shrink-0 rounded-full p-0 text-muted-foreground hover:bg-secondary hover:text-foreground";
                    // A pílula de telefone abre a conversa direto, sem mensagem preenchida.
                    const waHref = waLink(o.clientPhone);
                    if (view === "list") {
                      // Lista (imagem de referência): cartão largo por pedido — nome, telefone,
                      // cidade e produtos à esquerda; status, valor e ações à direita.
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
                          className="flex min-w-0 cursor-pointer flex-col gap-2 rounded-2xl border border-border/50 bg-secondary/30 px-4 py-3 transition hover:border-border hover:bg-secondary/60 sm:flex-row sm:items-center sm:gap-4"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-bold text-foreground">{orderDisplayName(o)}</p>
                            <div
                              className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Abrir conversa no WhatsApp"
                                  className="inline-flex h-auto min-h-6 max-w-full items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2 py-0.5 text-xs font-medium text-success transition hover:bg-success/20 hover:text-success"
                                >
                                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                                  {maskPhone(o.clientPhone)}
                                </a>
                              )}
                              {city && (
                                <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-border/60 bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                                  <span className="break-words">{city}</span>
                                </span>
                              )}
                              <p className="min-w-0 break-words text-xs text-muted-foreground">
                                {qty} {qty === 1 ? "produto" : "produtos"} · {names || "—"}
                              </p>
                            </div>
                            <p className="num mt-1 text-[10px] font-semibold text-muted-foreground">
                              {orderCode(o)} · {when}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-center sm:gap-1.5">
                            <div onClick={(e) => e.stopPropagation()}>
                              <OrderStatusPicker
                                orderId={o.id}
                                status={o.status}
                                trackingCode={o.trackingCode}
                                orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
                              />
                            </div>
                            {o.freightPending && (
                              <span className="self-start rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning">
                                Frete a combinar
                              </span>
                            )}
                            <p className="num text-sm font-bold text-foreground">{brl(o.total)}</p>
                            <div
                              className="flex flex-wrap items-center justify-end gap-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={actionClass}
                                title="Mensagens prontas"
                                aria-label="Mensagens prontas"
                                onClick={() => setMessageFor(o)}
                              >
                                <MessageCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={actionClass}
                                title="Copiar link do pedido"
                                aria-label="Copiar link do pedido"
                                disabled={!o.secureToken}
                                onClick={() => void copyLink(o)}
                              >
                                <Link className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={actionClass}
                                title="Ver separação"
                                aria-label="Ver separação"
                                onClick={() => setViewing(o)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={actionClass}
                                title="Editar pedido"
                                aria-label="Editar pedido"
                                onClick={() => setEditing(o)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={actionClass}
                                title="Histórico do pedido"
                                aria-label="Histórico do pedido"
                                onClick={() => setHistoryFor(o)}
                              >
                                <History className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={cn(actionClass, "hover:text-destructive")}
                                title="Excluir pedido"
                                aria-label="Excluir pedido"
                                onClick={() => setToDelete(o)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    }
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
                        className="flex min-w-0 cursor-pointer flex-col gap-2 rounded-3xl border border-border/60 bg-secondary/40 p-4 transition hover:border-border hover:bg-secondary/60"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="num min-w-0 text-[10px] font-semibold text-muted-foreground">
                            {orderCode(o)} · {when}
                          </p>
                          <div onClick={(e) => e.stopPropagation()}>
                            <OrderStatusPicker
                              orderId={o.id}
                              status={o.status}
                              trackingCode={o.trackingCode}
                              orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
                            />
                          </div>
                        </div>
                        <p className="break-words text-base font-bold text-foreground">{orderDisplayName(o)}</p>
                        {o.freightPending && (
                          <span className="self-start rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning">
                            Frete a combinar
                          </span>
                        )}
                        <div
                          className="flex min-w-0 flex-wrap items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Abrir conversa no WhatsApp"
                              className="inline-flex h-auto min-h-6 max-w-full items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2 py-0.5 text-xs font-medium text-success transition hover:bg-success/20 hover:text-success"
                            >
                              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                              {maskPhone(o.clientPhone)}
                            </a>
                          )}
                          {city && (
                            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-border/60 bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5 shrink-0" />
                              <span className="break-words">{city}</span>
                            </span>
                          )}
                        </div>
                        <p className="break-words text-xs text-muted-foreground">
                          {qty} {qty === 1 ? "produto" : "produtos"} · {names || "—"}
                        </p>
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                          <p className="num text-base font-bold text-foreground">{brl(o.total)}</p>
                          <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className={actionClass}
                              title="Mensagens prontas"
                              aria-label="Mensagens prontas"
                              onClick={() => setMessageFor(o)}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className={actionClass}
                              title="Copiar link do pedido"
                              aria-label="Copiar link do pedido"
                              disabled={!o.secureToken}
                              onClick={() => void copyLink(o)}
                            >
                              <Link className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className={actionClass}
                              title="Ver separação"
                              aria-label="Ver separação"
                              onClick={() => setViewing(o)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className={actionClass}
                              title="Editar pedido"
                              aria-label="Editar pedido"
                              onClick={() => setEditing(o)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className={actionClass}
                              title="Histórico do pedido"
                              aria-label="Histórico do pedido"
                              onClick={() => setHistoryFor(o)}
                            >
                              <History className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className={cn(actionClass, "hover:text-destructive")}
                              title="Excluir pedido"
                              aria-label="Excluir pedido"
                              onClick={() => setToDelete(o)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
              ))}
            </div>
          )}
        </>
      }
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
            await update.mutateAsync({ id: editing.id, input });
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

      <OrderMessageDialog open={!!messageFor} order={messageFor} onClose={() => setMessageFor(null)} />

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
  children,
}: {
  title: string;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  solid?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("rounded-2xl border bg-card/40", solid ? "border-border" : "border-dashed border-border")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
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
      {open && <div className="border-t border-border px-4 py-5">{children}</div>}
    </div>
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
    setCurrentStep(0);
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
    setPaymentMethod("pix");
    setInstallments(1);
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

  // Compara cidade e bairro sem diferenciar acentos e maiúsculas
  const normalizeText = (t: string) =>
    t
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  // Mesma regra do checkout (src/routes/checkout.tsx): regra do bairro na cidade, senão a regra geral da cidade.
  const findMotoboyRule = () => {
    const normalizedCity = normalizeText(city);
    if (!normalizedCity) return null;
    const cityRules = deliveryRules.filter((r) => r.isActive && normalizeText(r.city) === normalizedCity);
    const normalizedDistrict = normalizeText(neighborhood);
    const districtRule = normalizedDistrict
      ? cityRules.find((r) => r.region && normalizeText(r.region) === normalizedDistrict)
      : null;
    return districtRule ?? cityRules.find((r) => !r.region) ?? null;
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
    if (!createViaLink && !pendingLink && (!clientName.trim() || !clientPhone.trim()))
      return toast.error("Escolha o cliente do pedido");
    if (items.length === 0) return toast.error("Adicione ao menos um item");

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
        notes: notes?.trim() || "",
        paymentMethod: createViaLink ? null : paymentMethod,
        installments: !createViaLink && paymentMethod === "cartao" ? installments : null,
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
      toast.error(e?.message || "Erro ao salvar pedido");
    } finally {
      setSaving(false);
    }
  };

  const isEdit = mode === "edit";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (quickEdit) return;
        if (!o) {
          onClose();
          if (!isEdit) reset();
        }
      }}
    >
      <DialogContent
        onEscapeKeyDown={(e) => {
          if (quickEdit) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (quickEdit) e.preventDefault();
        }}
        className="admin-shell-content bg-background border border-border rounded-2xl shadow-2xl max-w-[1240px] p-0 overflow-hidden w-[calc(100vw-1rem)] sm:w-[94vw] h-[94svh] [&>button:last-child]:right-5 [&>button:last-child]:top-5 [&>button:last-child]:z-20 [&>button:last-child]:grid [&>button:last-child]:h-9 [&>button:last-child]:w-9 [&>button:last-child]:place-items-center [&>button:last-child]:rounded-full [&>button:last-child]:bg-muted/60"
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
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
          <DialogHeader className="shrink-0 z-10 border-b border-border bg-background px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex items-start justify-between gap-3 pr-8 sm:items-center">
              <div className="min-w-0">
                <DialogTitle className="font-display text-lg text-foreground sm:text-xl">
                  {isEdit ? "Editar pedido" : "Novo pedido"}
                </DialogTitle>
                <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                  Selecione os produtos, informe o cliente e finalize o pedido
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background px-4 py-6 custom-scrollbar sm:px-8 sm:py-8">
            <div className="mx-auto grid max-w-[1180px] gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start text-foreground">
              <div className="min-w-0 space-y-5">
                {
                  <div className="space-y-6 ">
                    <Section title="Produtos">
                      <ProductRowList
                        products={products}
                        counts={items.reduce<Record<string, number>>((acc, it) => {
                          if (it.productId) acc[it.productId] = (acc[it.productId] ?? 0) + it.quantity;
                          return acc;
                        }, {})}
                        onPick={addProduct}
                      />
                    </Section>
                  </div>
                }

                {
                  <div className="space-y-6 ">
                    <Section
                      title="Cliente"
                      action={
                        !isEdit ? (
                          <label
                            className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
                            title="O cliente preenche nome, WhatsApp e endereço pelo link"
                          >
                            <Link className="h-3.5 w-3.5 text-primary" />
                            <span className="font-semibold text-foreground">Pedido por link</span>
                            <Switch checked={createViaLink} onCheckedChange={setCreateViaLink} />
                          </label>
                        ) : undefined
                      }
                    >
                      {createViaLink && (
                        <div className="rounded-lg bg-primary/10 p-4 text-xs leading-relaxed text-primary border border-primary/20">
                          <strong>Pedido por link:</strong>{" "}
                          {clientId
                            ? `o link vai pré-preenchido com os dados de ${clientName}. O cliente pode corrigir o que estiver errado.`
                            : "o cliente preenche nome, WhatsApp e endereço ao abrir o link. Escolha um cliente abaixo para pré-preencher."}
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

                        {clientId ? (
                          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl border border-border bg-secondary/40 p-4 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
                            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-secondary text-lg font-bold text-foreground">
                              {initials(clientName)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start gap-1.5">
                                <div className="break-words text-base font-bold text-foreground">{clientName}</div>
                                <button
                                  type="button"
                                  aria-label="Editar cliente"
                                  onClick={() => {
                                    const c = clients.find((x) => x.id === clientId);
                                    if (c) setQuickEdit(c);
                                  }}
                                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-primary"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              {cpf && <div className="break-words text-xs text-muted-foreground">CPF {cpf}</div>}
                              {(() => {
                                const c = clients.find((x) => x.id === clientId);
                                return c?.createdAt ? (
                                  <div className="text-xs text-muted-foreground">
                                    Cliente desde{" "}
                                    {new Date(c.createdAt).toLocaleDateString("pt-BR", {
                                      month: "short",
                                      year: "numeric",
                                    })}
                                  </div>
                                ) : null;
                              })()}
                            </div>
                            <div className="col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1">
                              <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <div>
                                <div className="num text-sm font-bold text-foreground">{maskPhone(clientPhone)}</div>
                                <div className="text-[11px] text-muted-foreground">WhatsApp</div>
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              onClick={clearSelectedClient}
                              className="col-span-2 h-11 w-full rounded-xl border-border sm:w-auto"
                            >
                              Alterar cliente <ChevronRight className="ml-1 h-4 w-4" />
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </Section>
                  </div>
                }

                <div className="min-w-0 space-y-5">
                  {
                    <div className="min-w-0 space-y-6">
                      <Section title="Entrega">
                        <div className="space-y-6">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                            <button
                              type="button"
                              onClick={() => setDeliveryType("motoboy")}
                              className={cn(
                                "relative flex flex-col items-start gap-0.5 rounded-2xl border-2 p-4 text-left transition-all",
                                deliveryType === "motoboy"
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-card hover:bg-secondary",
                              )}
                            >
                              {deliveryType === "motoboy" && (
                                <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
                                  <CheckCircle2 className="h-4 w-4" />
                                </span>
                              )}
                              <Bike
                                className={cn(
                                  "mb-1.5 h-6 w-6",
                                  deliveryType === "motoboy" ? "text-primary" : "text-muted-foreground",
                                )}
                              />
                              <span className="text-base font-bold text-foreground">Motoboy</span>
                              <span
                                className={cn(
                                  "text-xs",
                                  deliveryType === "motoboy" ? "text-primary" : "text-muted-foreground",
                                )}
                              >
                                Entrega no mesmo dia
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeliveryType("standard")}
                              className={cn(
                                "relative flex flex-col items-start gap-0.5 rounded-2xl border-2 p-4 text-left transition-all",
                                deliveryType === "standard"
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-card hover:bg-secondary",
                              )}
                            >
                              {deliveryType === "standard" && (
                                <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
                                  <CheckCircle2 className="h-4 w-4" />
                                </span>
                              )}
                              <Package
                                className={cn(
                                  "mb-1.5 h-6 w-6",
                                  deliveryType === "standard" ? "text-primary" : "text-muted-foreground",
                                )}
                              />
                              <span className="text-base font-bold text-foreground">Transportadora</span>
                              <span
                                className={cn(
                                  "text-xs",
                                  deliveryType === "standard" ? "text-primary" : "text-muted-foreground",
                                )}
                              >
                                Prazo conforme região
                              </span>
                            </button>
                          </div>

                          {deliveryType === "standard" && (
                            <div className="space-y-2">
                              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Código de rastreio (opcional)
                              </Label>
                              <Input
                                value={trackingCode}
                                onChange={(e) => setTrackingCode(e.target.value.toUpperCase())}
                                placeholder="Ex.: BR123456789"
                                className="h-11"
                              />
                            </div>
                          )}

                          <div className="space-y-4 rounded-xl bg-card p-4 sm:p-6 border border-border shadow-inner">
                            <div className="flex items-center justify-between mb-2">
                              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                {deliveryType === "motoboy"
                                  ? "Taxa de Entrega (Motoboy)"
                                  : "Taxa de Envio (Transportadora)"}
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
                                  onClick={() => {
                                    // Mesma regra do checkout: taxa do bairro na cidade, senão a taxa geral da cidade.
                                    if (!city.trim()) return toast.error("Preencha a cidade para calcular");
                                    const rule = findMotoboyRule();
                                    if (!rule)
                                      return toast.info(
                                        `Sem taxa de motoboy cadastrada para ${city}. Taxa a consultar.`,
                                      );
                                    setDeliveryFee(rule.fee);
                                    toast.success(`Taxa calculada: ${brl(rule.fee)}`);
                                  }}
                                >
                                  <MapPin className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>

                          {!createViaLink && (
                            <Fold
                              title="Endereço de entrega"
                              hint={
                                street
                                  ? `${street}${number ? ", " + number : ""}${neighborhood ? " — " + neighborhood : ""}`
                                  : "Normalmente o cliente preenche pelo link · clique para preencher"
                              }
                            >
                              <div className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-2">
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                      CEP
                                    </Label>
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
                                      className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                      Rua
                                    </Label>
                                    <Input
                                      value={street}
                                      onChange={(e) => setStreet(e.target.value)}
                                      placeholder="Logradouro"
                                      className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"
                                    />
                                  </div>
                                </div>
                                <div className="grid gap-4 sm:grid-cols-3">
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                      Número
                                    </Label>
                                    <Input
                                      value={number}
                                      onChange={(e) => setNumber(e.target.value)}
                                      placeholder="123"
                                      className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"
                                    />
                                  </div>
                                  <div className="space-y-2 sm:col-span-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                      Bairro
                                    </Label>
                                    <Input
                                      value={neighborhood}
                                      onChange={(e) => setNeighborhood(e.target.value)}
                                      placeholder="Bairro"
                                      className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"
                                    />
                                  </div>
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2">
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                      Complemento (opcional)
                                    </Label>
                                    <Input
                                      value={complement}
                                      onChange={(e) => setComplement(e.target.value)}
                                      placeholder="Apto, bloco..."
                                      className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                      Ponto de referência (opcional)
                                    </Label>
                                    <Input
                                      value={reference}
                                      onChange={(e) => setReference(e.target.value)}
                                      placeholder="Próximo à praça, portão azul..."
                                      className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"
                                    />
                                  </div>
                                </div>
                              </div>
                            </Fold>
                          )}
                        </div>
                      </Section>
                    </div>
                  }
                  <Fold
                    title="Mais opções"
                    hint={`Observações, status e data · ${ORDER_STATUS_LABEL[status]}${notes.trim() ? " · com observação" : ""}`}
                    icon={LayoutList}
                    solid
                  >
                    <div className="space-y-6">
                      <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Observações do Pedido
                        </Label>
                        <Textarea
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Adicione observações importantes sobre o pedido ou entrega..."
                          className="h-24 bg-secondary border-border text-foreground transition-all focus:bg-secondary/80 resize-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Status do Pedido
                          </Label>
                          <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                            <SelectTrigger className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="border-border bg-popover ">
                              {STATUSES.map((s) => (
                                <SelectItem
                                  key={s}
                                  value={s}
                                  className="text-xs rounded-lg focus:bg-secondary focus:text-foreground text-muted-foreground"
                                >
                                  {ORDER_STATUS_LABEL[s]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Data do Pedido
                          </Label>
                          <Input
                            type="datetime-local"
                            value={orderDate}
                            onChange={(e) => setOrderDate(e.target.value)}
                            className="h-11 border-border bg-secondary text-foreground transition-all focus:bg-secondary/80"
                          />
                        </div>
                      </div>
                    </div>
                  </Fold>
                </div>
              </div>
              <aside className="min-w-0 lg:sticky lg:top-0">
                <div className="min-w-0 space-y-5 rounded-[24px] border border-border bg-card/80 p-4 text-foreground shadow-xl sm:p-5">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <h3 className="text-lg font-bold">Resumo do pedido</h3>
                    {items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setItems([])}
                        className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Limpar tudo
                      </button>
                    )}
                  </div>
                  {items.length === 0 ? (
                    <p className="rounded-xl bg-secondary/60 py-6 text-center text-xs text-muted-foreground">
                      Adicione produtos ao pedido.
                    </p>
                  ) : (
                    <ul className="max-h-64 space-y-1 overflow-y-auto custom-scrollbar divide-y divide-border/60">
                      {items.map((it) => {
                        const prod = products.find((x) => x.id === it.productId);
                        return (
                          <li key={it._key} className="flex items-center gap-3 py-2">
                            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
                              {prod?.image ? (
                                <img src={prod.image} alt="" className="h-full w-full object-contain" />
                              ) : null}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{it.name}</span>
                              <span className="num flex items-center gap-1 text-xs text-muted-foreground">
                                <button
                                  type="button"
                                  onClick={() =>
                                    it.quantity > 1
                                      ? patch(it._key, { quantity: it.quantity - 1 })
                                      : removeItem(it._key)
                                  }
                                  className="grid h-5 w-5 place-items-center rounded bg-secondary hover:bg-secondary/70"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-4 text-center font-bold text-foreground">{it.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => patch(it._key, { quantity: it.quantity + 1 })}
                                  className="grid h-5 w-5 place-items-center rounded bg-secondary hover:bg-secondary/70"
                                >
                                  <Plus className="h-3 w-3" />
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
                  <div className="space-y-1.5 border-t border-border/60 pt-3 text-sm">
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
                        <span className="num font-semibold text-foreground">
                          -{brl(promoSavings(items) + totals.discountAmount)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 border-t border-border/60 pt-3 sm:flex-row sm:items-end sm:justify-between">
                    <span className="text-sm font-semibold">Total do pedido</span>
                    <span className="num text-3xl font-extrabold text-primary">{brl(totals.total)}</span>
                  </div>
                  <div className="space-y-3 border-t border-border/60 pt-4">
                    <h4 className="text-sm font-bold">Forma de pagamento</h4>
                    {!createViaLink && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(
                            [
                              ["pix", "Pix", "Aprovação imediata", QrCode],
                              ["cartao", "Cartão de crédito", "Até 12x", CreditCard],
                            ] as const
                          ).map(([method, label, sub, Icon]) => (
                            <Button
                              key={method}
                              type="button"
                              variant="ghost"
                              aria-pressed={paymentMethod === method}
                              onClick={() => setPaymentMethod(method as PaymentMethod)}
                              className={cn(
                                "relative grid h-auto min-h-16 grid-cols-[auto_minmax(0,1fr)] justify-items-start gap-x-3 gap-y-1 whitespace-normal rounded-2xl border-2 p-3 pr-10 text-left shadow-none sm:flex sm:flex-col sm:items-start sm:gap-1 sm:p-4",
                                paymentMethod === method
                                  ? "border-primary bg-primary/10 hover:bg-primary/15"
                                  : "border-border bg-background/60 hover:bg-background",
                              )}
                            >
                              {paymentMethod === method && (
                                <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
                                  <CheckCircle2 className="h-4 w-4" />
                                </span>
                              )}
                              <Icon
                                className={cn(
                                  "row-span-2 h-6 w-6 shrink-0 self-center sm:mb-2 sm:h-7 sm:w-7",
                                  paymentMethod === method ? "text-primary" : "text-muted-foreground",
                                )}
                              />
                              <span
                                className={cn(
                                  "text-sm font-bold",
                                  paymentMethod === method ? "text-primary" : "text-foreground",
                                )}
                              >
                                {label}
                              </span>
                              <span
                                className={cn(
                                  "text-xs",
                                  paymentMethod === method ? "text-primary" : "text-muted-foreground",
                                )}
                              >
                                {sub}
                              </span>
                            </Button>
                          ))}
                        </div>
                        {paymentMethod === "cartao" && (
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => {
                              const charge = calculateCreditCharge(
                                totals.total,
                                count,
                                appSettings as unknown as Record<string, unknown>,
                              ).charge;
                              return (
                                <Button
                                  key={count}
                                  type="button"
                                  variant={installments === count ? "default" : "outline"}
                                  className="h-auto min-h-11 min-w-0 flex-col whitespace-normal px-2 py-2 text-xs"
                                  onClick={() => setInstallments(count)}
                                >
                                  <span>
                                    {count}x de {brl(charge / count)}
                                  </span>
                                  <span className="text-[9px] opacity-70">Cobrar {brl(charge)}</span>
                                </Button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl bg-background p-3 text-foreground space-y-3">
                    <div className="space-y-4">
                      {!isEdit && (
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Cupom de desconto
                          </Label>
                          {coupon ? (
                            <div className="flex items-center justify-between gap-2 rounded-lg bg-secondary px-3 py-2">
                              <span className="text-xs font-bold text-primary">{coupon.code} aplicado</span>
                              <button
                                type="button"
                                aria-label="Remover cupom"
                                onClick={() => setCoupon(null)}
                                className="text-xs font-bold text-muted-foreground hover:text-foreground"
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
                                placeholder="Digite o cupom"
                                aria-label="Cupom de desconto"
                                className="h-10 min-w-0 flex-1 border-border bg-secondary text-xs text-foreground"
                              />
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={applyCouponCode}
                                disabled={couponLoading || !couponInput.trim()}
                                className="h-10 px-4 text-xs font-bold"
                              >
                                {couponLoading ? "..." : "Aplicar"}
                              </Button>
                            </div>
                          )}
                          {couponError && <p className="text-[11px] font-medium text-destructive">{couponError}</p>}
                        </div>
                      )}

                      {!coupon && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Aplicar Desconto
                          </Label>
                          <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
                            <SelectTrigger className="h-11 w-full border-border bg-secondary text-[10px] uppercase font-bold tracking-wider text-foreground rounded-lg sm:w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="border-border bg-popover ">
                              <SelectItem
                                value="none"
                                className="text-xs focus:bg-secondary focus:text-foreground rounded-lg text-muted-foreground"
                              >
                                Sem desconto
                              </SelectItem>
                              <SelectItem
                                value="amount"
                                className="text-xs focus:bg-secondary focus:text-foreground rounded-lg text-muted-foreground"
                              >
                                Valor Fixo (R$)
                              </SelectItem>
                              <SelectItem
                                value="percent"
                                className="text-xs focus:bg-secondary focus:text-foreground rounded-lg text-muted-foreground"
                              >
                                Percentual (%)
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {dt !== "none" && (
                        <div className="flex items-center gap-2 animate-in fade-in zoom-in-95">
                          <div className="relative flex-1">
                            {dt === "amount" ? (
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                                R$
                              </span>
                            ) : (
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                                %
                              </span>
                            )}
                            <Input
                              type="number"
                              value={dv || ""}
                              onChange={(e) => setDv(Number(e.target.value))}
                              className={cn(
                                "h-10 border-border bg-secondary text-xs text-foreground transition-all focus:bg-secondary/80",
                                dt === "amount" ? "pl-9" : "pr-9",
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
                  </div>
                  <Button
                    onClick={submit}
                    disabled={saving}
                    className="h-12 w-full rounded-2xl bg-primary text-base font-bold text-primary-foreground hover:bg-primary/90"
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? "Salvando..." : isEdit ? "Salvar alterações" : "Salvar pedido"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={onClose}
                    className="h-11 w-full text-center text-xs text-muted-foreground shadow-none hover:bg-secondary hover:text-foreground"
                  >
                    Cancelar
                  </Button>
                </div>
              </aside>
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
