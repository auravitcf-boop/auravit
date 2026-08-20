import { type Order, type OrderStatus, type PaymentMethod, ORDER_STATUS_LABEL, PAYMENT_LABELS } from "@/types";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

import {
  Bike, CheckCircle2, Clock, DollarSign,
  MessageCircle, Plus, QrCode, CreditCard, Receipt, Banknote, Landmark,
  Truck, Route as RouteIcon, Trash2, UserCog, Phone, Radio, Activity
} from "lucide-react";
import { toast } from "sonner";
import { useRoutes } from "@/hooks/useRoutes";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { brl, waLink, waNumber } from "@/utils/format";
import {
  useOrders, useDeliverers, useDelivererMutations,
  useOrderMutations, useOrderOperationMutations, useRealtimeOperations,
} from "@/hooks/useDb";

const METHODS: PaymentMethod[] = ["pix", "cartao", "debito"];

function isToday(ts: number) {
  const d = new Date(ts);
  const t = new Date();
  return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
}

function timeAgo(ts: number) {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h`;
  return `${Math.floor(hrs / 24)} d`;
}

export function OperationTab() {
  useRealtimeOperations(true);
  const { data: orders = [] } = useOrders() as any;
  const { data: deliverers = [] } = useDeliverers();
  const { data: routes = [] } = useRoutes();
  const [showRoutesFull, setShowRoutesFull] = useState(false);

  // Agrupar pedidos por ID para evitar duplicidades visuais caso o banco retorne linhas repetidas

  const uniqueOrders = useMemo(() => {
    const m: Record<string, Order> = {};
    (orders as any[]).forEach((o) => { if (o?.id) m[o.id] = o; });
    return Object.values(m);
  }, [orders]);



  const todayOrders = useMemo(() => uniqueOrders.filter((o) => isToday(o.createdAt)), [uniqueOrders]);
  const active = useMemo(
    () => uniqueOrders.filter((o) => o.status !== "delivered" && o.status !== "cancelled"),
    [uniqueOrders],
  );


  const pending = active.filter((o) => o.status === "pending");
  const delivering = active.filter((o) => o.status === "delivering");
  const deliveredToday = todayOrders.filter((o) => o.status === "delivered");
  const aReceber = active.filter((o) => !o.paymentReceived).reduce((s, o) => s + o.total, 0);
  const aguardandoContato = active.filter((o) => Date.now() - o.createdAt > 30 * 60000 && (o.status === "pending"));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-6 border-b border-border/40 pb-6">
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Operação em Tempo Real</h2>
        <div className="flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
          <Activity className="h-3 w-3" />
          <span>Monitorando Atividade</span>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={<Clock className="h-4 w-4" />} label="Pendentes" value={pending.length} tone="amber" />
        <Kpi icon={<Truck className="h-4 w-4" />} label="Em Entrega" value={delivering.length} tone="violet" />
        <Kpi icon={<CheckCircle2 className="h-4 w-4" />} label="Concluídos Hoje" value={deliveredToday.length} tone="leaf" />
        <Kpi icon={<DollarSign className="h-4 w-4" />} label="A Receber" value={brl(aReceber)} tone="blue" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Column title="Fila de Pendentes" icon={<Clock className="h-4 w-4" />} orders={pending} deliverers={deliverers} nextStatus="delivering" nextLabel="Iniciar Entrega" />
        <Column title="Pedidos em Rota" icon={<Truck className="h-4 w-4" />} orders={delivering} deliverers={deliverers} nextStatus="delivered" nextLabel="Finalizar" />
      </div>

      {aguardandoContato.length > 0 && (
        <section className="rounded-xl p-5 border border-warning/20 bg-warning/5">
          <div className="mb-3 flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-warning" />
            <h3 className="font-display text-sm font-bold text-warning">Atenção: Clientes sem contato (+30min)</h3>
          </div>
          <ul className="divide-y divide-border/20">
            {aguardandoContato.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-sm text-foreground">
                <span className="truncate">{o.clientName} ({timeAgo(o.createdAt)})</span>
                <a href={waLink(o.clientPhone) || "#"} target="_blank" rel="noreferrer" className="text-[10px] font-bold uppercase tracking-wider text-warning hover:underline">Chamar no WhatsApp</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Resumo de Rotas simplificado */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm transition-all hover:shadow-md">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RouteIcon className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-display text-base font-bold text-foreground">Status das Rotas Ativas</h3>
          </div>
          <Link to="/admin" search={{ tab: "routes" }} className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:underline">Ver Gestão Completa</Link>
        </div>
        
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {routes.filter(r => r.routeDate === new Date().toISOString().slice(0, 10)).map(r => (
            <div key={r.id} className="rounded-lg border border-border bg-card p-3 shadow-inner">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">{r.delivererName || "Sem entregador"}</span>
                <span className="text-[10px] text-muted-foreground">{r.stops.filter(s => s.done).length}/{r.stops.length} concluídas</span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-lg bg-input">
                <div className="h-full bg-primary/40" style={{ width: `${(r.stops.filter(s => s.done).length / (r.stops.length || 1)) * 100}%` }} />
              </div>
            </div>
          ))}
          {routes.filter(r => r.routeDate === new Date().toISOString().slice(0, 10)).length === 0 && (
            <p className="col-span-full py-4 text-center text-xs text-muted-foreground">Nenhuma rota ativa para hoje.</p>
          )}
        </div>
      </section>
    </div>
  );
}

// ----------------- KPI card -----------------
const KPI_TONE: Record<string, string> = {
  amber: "warn",
  blue: "brand",
  violet: "violet",
  leaf: "success",
  rose: "white",
  orange: "gold",
};

function Kpi({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string | number; tone: string }) {
  const tones: Record<string, string> = {
    amber: "text-amber-500 bg-amber-500/10 border-amber-500/20 shadow-amber-500/5",
    blue: "text-blue-500 bg-blue-500/10 border-blue-500/20 shadow-blue-500/5",
    violet: "text-violet-500 bg-violet-500/10 border-violet-500/20 shadow-violet-500/5",
    leaf: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-500/5",
  };

  return (
    <div className="group relative overflow-hidden rounded-xl border border-border/40 bg-card p-5 transition-all duration-300 hover:border-border hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">{label}</span>
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg border shadow-sm transition-transform duration-300 group-hover:scale-110", tones[tone] || tones.blue)}>
          {icon}
        </span>
      </div>
      <div className="num mt-3 text-2xl font-bold tracking-tight text-foreground">{value}</div>
    </div>
  );
}


// ----------------- Column -----------------
function Column({
  title, icon, orders, deliverers, nextStatus, nextLabel,
}: {
  title: string; icon: React.ReactNode; orders: Order[];
  deliverers: { id: string; name: string; active: boolean }[];
  nextStatus: OrderStatus; nextLabel: string;
}) {
  return (
    <section className="rounded-xl border border-border/40 bg-card p-6 shadow-sm transition-all hover:border-border">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary shadow-sm">{icon}</span>
          <h3 className="font-display text-base font-bold tracking-tight text-foreground">{title}</h3>
        </div>
        <span className="num rounded-lg bg-muted/50 border border-border px-3 py-1 text-xs font-bold text-muted-foreground shadow-inner">{orders.length}</span>
      </div>
      {orders.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
          Sem pedidos nesta etapa.
        </div>
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} deliverers={deliverers} nextStatus={nextStatus} nextLabel={nextLabel} />
          ))}
        </ul>
      )}
    </section>
  );
}

function OrderCard({
  order, deliverers, nextStatus, nextLabel,
}: {
  order: Order;
  deliverers: { id: string; name: string; active: boolean }[];
  nextStatus: OrderStatus; nextLabel: string;
}) {
  const { setStatus } = useOrderMutations();
  const { assignDeliverer, markPayment } = useOrderOperationMutations();
  const activeDeliverers = deliverers.filter((d) => d.active || d.id === order.delivererId);

  return (
    <li className="group relative rounded-xl border border-border/40 bg-card p-4 transition-all duration-300 hover:border-border hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary">{order.clientName}</div>
          <div className="text-[11px] font-medium text-muted-foreground/60">
            {timeAgo(order.createdAt)} · <span className="num text-foreground/80">{brl(order.total)}</span> · {order.items.length} it.
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Badge variant="outline" className="h-5 rounded-lg border-border/60 bg-muted/20 px-2 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
            {ORDER_STATUS_LABEL[order.status]}
          </Badge>
          <QuickMessageMenu order={order} />
        </div>
      </div>

      {nextStatus === "delivering" && (
        <div className="mt-2 flex items-center gap-1.5">
          <Bike className="h-3.5 w-3.5 text-muted-foreground" />
          <Select
            value={order.delivererId ?? "none"}
            onValueChange={(v) => assignDeliverer.mutate({ id: order.id, delivererId: v === "none" ? null : v })}
          >
            <SelectTrigger className="h-8 border-border/50 bg-muted/10 text-xs text-foreground rounded-md transition-all hover:bg-accent focus:ring-1 focus:ring-ring">
              <SelectValue placeholder="Entregador" />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover rounded-md p-1 shadow-2xl">
              <SelectItem value="none" className="text-xs focus:bg-accent focus:text-foreground">Sem entregador</SelectItem>
              {activeDeliverers.map((d) => (
                <SelectItem key={d.id} value={d.id} className="text-xs focus:bg-accent focus:text-foreground">
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {order.delivererName && nextStatus !== "delivering" && (
        <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Bike className="h-3 w-3" /> <span className="text-foreground">{order.delivererName}</span>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-4 border-t border-border/20 pt-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Select
              value={order.paymentMethod ?? "none"}
              onValueChange={(v) => markPayment.mutate({ id: order.id, received: !!order.paymentReceived, method: v === "none" ? null : (v as PaymentMethod) })}
            >
              <SelectTrigger className="h-8 w-[120px] border-border/40 bg-muted/20 text-[11px] font-bold text-foreground rounded-lg transition-all hover:bg-muted/40 focus:ring-2 focus:ring-primary/20">
                <SelectValue placeholder="Pagamento" />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover rounded-xl p-1 shadow-2xl">
                <SelectItem value="none" className="rounded-lg text-[11px] focus:bg-accent">---</SelectItem>
                <SelectItem value="pix" className="rounded-lg text-[11px] focus:bg-accent">
                  <div className="flex items-center gap-2"><QrCode className="h-3.5 w-3.5 text-emerald-500" /> {PAYMENT_LABELS.pix}</div>
                </SelectItem>
                <SelectItem value="cartao" className="rounded-lg text-[11px] focus:bg-accent">
                  <div className="flex items-center gap-2"><CreditCard className="h-3.5 w-3.5 text-blue-500" /> {PAYMENT_LABELS.cartao}</div>
                </SelectItem>
                <SelectItem value="debito" className="rounded-lg text-[11px] focus:bg-accent">
                  <div className="flex items-center gap-2"><CreditCard className="h-3.5 w-3.5 text-sky-500" /> {PAYMENT_LABELS.debito}</div>
                </SelectItem>
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 cursor-pointer rounded-lg border border-border/40 bg-muted/20 px-2 py-1 transition-all hover:bg-muted/40">
              <Switch
                checked={!!order.paymentReceived}
                onCheckedChange={(v) => markPayment.mutate({ id: order.id, received: v })}
                className="scale-75"
              /> 
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Pago</span>
            </label>
          </div>
        </div>
        <Button
          size="sm" className="h-8 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-[11px] uppercase tracking-wider shadow-lg shadow-primary/20 transition-all border-none"
          onClick={() => setStatus.mutate({ id: order.id, status: nextStatus }, {
            onSuccess: () => toast.success(`Pedido → ${ORDER_STATUS_LABEL[nextStatus]}`),
          })}
        >
          {nextLabel}
        </Button>
      </div>
    </li>
  );
}

// ----------------- Quick WhatsApp messages -----------------
type MsgTemplate = { key: string; label: string; build: (o: Order) => string };

const MSG_TEMPLATES: MsgTemplate[] = [
  {
    key: "confirm",
    label: "Confirmação do pedido",
    build: (o) =>
      `Olá, ${o.clientName}! Confirmamos o seu pedido no valor de ${brl(o.total)}. ` +
      `Já estamos preparando com carinho e avisamos assim que sair para entrega. 💚`,
  },
  {
    key: "separating",
    label: "Em separação",
    build: (o) =>
      `Oi, ${o.clientName}! Seu pedido (${brl(o.total)}) já está em separação por aqui. ` +
      `Em instantes ele sai para entrega!`,
  },
  {
    key: "delivering",
    label: "Saiu para entrega",
    build: (o) =>
      `Boa notícia, ${o.clientName}! Seu pedido acabou de sair para entrega${
        o.delivererName ? ` com ${o.delivererName}` : ""
      }. Já já chega aí. 🛵`,
  },
  {
    key: "delay",
    label: "Atraso na entrega",
    build: (o) =>
      `Oi, ${o.clientName}, tudo bem? Passando para avisar que o seu pedido está com um pequeno atraso. ` +
      `Já estamos resolvendo e chegamos o mais rápido possível. Obrigado pela paciência! 🙏`,
  },
  {
    key: "payment",
    label: "Cobrança / pagamento",
    build: (o) =>
      `Olá, ${o.clientName}! Consta em aberto o pagamento do seu pedido no valor de ${brl(o.total)}. ` +
      `Pode nos confirmar por aqui quando efetuar? Qualquer dúvida estamos à disposição. 🙌`,
  },
  {
    key: "delivered",
    label: "Agradecimento pós-entrega",
    build: (o) =>
      `${o.clientName}, obrigado pela preferência! 💚 Esperamos que goste do seu pedido. ` +
      `Se puder, nos conte o que achou — sua opinião é muito importante pra gente.`,
  },
];

function QuickMessageMenu({ order }: { order: Order }) {
  const phone = waNumber(order.clientPhone);
  const disabled = !phone;

  const send = (tpl: MsgTemplate) => {
    const url = waLink(order.clientPhone, tpl.build(order));
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  };


  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          title={disabled ? "Cliente sem telefone" : "Enviar mensagem no WhatsApp"}
          className="h-6 gap-1 rounded-md border-border px-2 text-[10.5px] text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <MessageCircle className="h-3 w-3" /> WhatsApp
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 border-border bg-popover rounded-md p-1 shadow-2xl">
        <DropdownMenuLabel className="text-[11px] text-muted-foreground">Modelos rápidos</DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-border" />
        {MSG_TEMPLATES.map((tpl) => (
          <DropdownMenuItem key={tpl.key} onClick={() => send(tpl)} className="text-xs text-foreground focus:bg-accent focus:text-foreground rounded-md">
            {tpl.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// DelivererManager was removed in favor of Logistics Tab management

