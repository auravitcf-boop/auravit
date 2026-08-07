import type { Order } from "@/types";
import { useMemo, useState } from "react";
import {
  Activity, Bike, Boxes, CheckCircle2, Clock, DollarSign,
  MessageCircle, Package as PackageIcon, Phone, Plus, Radio, Trash2, Truck, UserCog,
  Map, Calendar, LayoutDashboard, Route as RouteIcon,
  CreditCard, QrCode, Receipt, Banknote, Landmark
} from "lucide-react";
import { toast } from "sonner";
import { useRoutes } from "@/hooks/useRoutes";
import { RoutesTab } from "./RoutesTab";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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
import type { OrderStatus, PaymentMethod } from "@/types";
import { ORDER_STATUS_LABEL, PAYMENT_LABELS } from "@/types";

const METHODS: PaymentMethod[] = ["pix", "cartao", "boleto", "dinheiro", "transferencia"];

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
  const { data: orders = [] } = useOrders();
  const { data: deliverers = [] } = useDeliverers();
  const { data: routes = [] } = useRoutes();
  const [showRoutesFull, setShowRoutesFull] = useState(false);

  // Agrupar pedidos por ID para evitar duplicidades visuais caso o banco retorne linhas repetidas

  const uniqueOrders = useMemo(() => {
    const m = new Map<string, Order>();
    orders.forEach((o) => m.set(o.id, o));
    return Array.from(m.values());
  }, [orders]);



  const todayOrders = useMemo(() => uniqueOrders.filter((o: Order) => isToday(o.createdAt)), [uniqueOrders]);
  const active = useMemo(
    () => uniqueOrders.filter((o: Order) => o.status !== "delivered" && o.status !== "completed" && o.status !== "cancelled"),
    [uniqueOrders],
  );


  const pending = active.filter((o: Order) => o.status === "pending" || o.status === "received" || o.status === "confirmed");
  const separating = active.filter((o: Order) => o.status === "separating");
  const delivering = active.filter((o: Order) => o.status === "delivering");
  const deliveredToday = todayOrders.filter((o: Order) => o.status === "delivered" || o.status === "completed");
  const aReceber = active.filter((o: Order) => !o.paymentReceived).reduce((s, o) => s + o.total, 0);
  const aguardandoContato = active.filter((o: Order) => Date.now() - o.createdAt > 30 * 60000 && (o.status === "pending" || o.status === "received"));

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <DelivererManager deliverers={deliverers} />
      </div>
      <Tabs defaultValue="overview" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-2">
          <TabsList className="bg-white/5 p-1 h-9 rounded-xl">
            <TabsTrigger value="overview" className="rounded-lg text-[11px] uppercase tracking-wider px-4 data-[state=active]:bg-brand data-[state=active]:text-white">
              <LayoutDashboard className="mr-2 h-3.5 w-3.5" /> Visão Geral
            </TabsTrigger>
            <TabsTrigger value="routes" className="rounded-lg text-[11px] uppercase tracking-wider px-4 data-[state=active]:bg-brand data-[state=active]:text-white">
              <RouteIcon className="mr-2 h-3.5 w-3.5" /> Gestão de Rotas
            </TabsTrigger>
          </TabsList>
          
          <div className="flex items-center gap-2 text-[11.5px] font-medium text-muted-foreground">
            <Radio className="h-3.5 w-3.5 animate-pulse text-leaf" />
            Painel em tempo real
          </div>
        </div>

        <TabsContent value="overview" className="mt-0 space-y-8 animate-in fade-in duration-300">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Kpi icon={<Clock className="h-4 w-4" />} label="Pendentes"     value={pending.length}     tone="amber" />
            <Kpi icon={<Boxes className="h-4 w-4" />} label="Em separação"  value={separating.length}  tone="blue" />
            <Kpi icon={<Truck className="h-4 w-4" />} label="Saíram"        value={delivering.length}  tone="violet" />
            <Kpi icon={<CheckCircle2 className="h-4 w-4" />} label="Entregues hoje" value={deliveredToday.length} tone="leaf" />
            <Kpi icon={<DollarSign className="h-4 w-4" />} label="A receber" value={brl(aReceber)}     tone="rose" />
            <Kpi icon={<MessageCircle className="h-4 w-4" />} label="Aguardando contato" value={aguardandoContato.length} tone="orange" />
          </div>

          {/* Colunas por status */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Column title="Pendentes / Aceitos" icon={<Clock className="h-4 w-4" />} orders={pending} deliverers={deliverers} nextStatus="separating" nextLabel="Iniciar separação" />
            <Column title="Em separação" icon={<Boxes className="h-4 w-4" />} orders={separating} deliverers={deliverers} nextStatus="delivering" nextLabel="Enviar p/ entrega" />
            <Column title="Saíram para entrega" icon={<Truck className="h-4 w-4" />} orders={delivering} deliverers={deliverers} nextStatus="delivered" nextLabel="Marcar entregue" />
          </div>

          {aguardandoContato.length > 0 && (
            <section className="glass rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-orange-500" />
                <h3 className="font-display text-base">Clientes aguardando contato</h3>
                <span className="text-xs text-muted-foreground">(pedido parado há mais de 30 min)</span>
              </div>
              <ul className="divide-y divide-border/60">
                {aguardandoContato.map((o: Order) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{o.clientName}</div>
                      <div className="text-xs text-muted-foreground">Pedido há {timeAgo(o.createdAt)} · {brl(o.total)}</div>
                    </div>
                    {(() => {
                      const url = waLink(o.clientPhone);
                      return url ? (
                        <a
                          href={url}
                          target="_blank" rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-leaf/10 px-3 py-1 text-xs font-medium text-leaf hover:bg-leaf/20"
                        >
                          <Phone className="h-3 w-3" /> WhatsApp
                        </a>
                      ) : null;
                    })()}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Resumo de Rotas */}
          <section className="glass rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-brand" />
                <h3 className="font-display text-base">Rotas de Entrega do Dia</h3>
              </div>
              <span className="num text-xs text-muted-foreground">{routes.filter(r => r.routeDate === new Date().toISOString().slice(0, 10)).length} rotas hoje</span>
            </div>
            
            {routes.filter(r => r.routeDate === new Date().toISOString().slice(0, 10)).length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">Nenhuma rota montada para hoje.</div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {routes
                  .filter(r => r.routeDate === new Date().toISOString().slice(0, 10))
                  .map(r => (
                    <div key={r.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">{r.name}</span>
                        <Badge variant="outline" className={`text-[9px] uppercase ${r.released ? "border-emerald-500/30 text-emerald-400" : "border-amber-500/30 text-amber-400"}`}>
                          {r.released ? "Liberada" : "Bloqueada"}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{r.delivererName ?? "Sem entregador"}</span>
                        <span>{r.stops.filter(s => s.done).length}/{r.stops.length} entregas</span>
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/5">
                        <div 
                          className="h-full bg-brand transition-all" 
                          style={{ width: `${(r.stops.filter(s => s.done).length / (r.stops.length || 1)) * 100}%` }} 
                        />
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </TabsContent>

        <TabsContent value="routes" className="mt-0 animate-in fade-in duration-300">
          <RoutesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ----------------- KPI card -----------------
const KPI_TONE: Record<string, string> = {
  amber: "warn",
  blue: "brand",
  violet: "violet",
  leaf: "success",
  rose: "danger",
  orange: "gold",
};

function Kpi({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string | number; tone: string }) {
  return (
    <div className="glass-panel p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
        <span className="icon-tile" data-tone={KPI_TONE[tone] ?? "brand"} style={{ height: "1.75rem", width: "1.75rem", borderRadius: "9999px" }}>{icon}</span>
      </div>
      <div className="num mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</div>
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
    <section className="glass rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-primary">{icon}</span>
          <h3 className="font-display text-sm">{title}</h3>
        </div>
        <span className="num text-xs text-muted-foreground">{orders.length}</span>
      </div>
      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 py-8 text-center text-xs text-muted-foreground">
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
    <li className="rounded-xl border border-border/60 bg-white/60 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{order.clientName}</div>
          <div className="text-[11px] text-muted-foreground">
            {timeAgo(order.createdAt)} · <span className="num">{brl(order.total)}</span> · {order.items.length} it.
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge variant="outline" className="text-[10px]">{ORDER_STATUS_LABEL[order.status]}</Badge>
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
            <SelectTrigger className="h-8 border-white/10 bg-white/[0.03] text-xs backdrop-blur-md transition-all hover:bg-white/[0.06] focus:ring-1 focus:ring-white/20">
              <SelectValue placeholder="Entregador" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#0b1220]/95 backdrop-blur-xl">
              <SelectItem value="none" className="text-xs focus:bg-white/10 focus:text-white">Sem entregador</SelectItem>
              {activeDeliverers.map((d) => (
                <SelectItem key={d.id} value={d.id} className="text-xs focus:bg-white/10 focus:text-white">
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {order.delivererName && nextStatus !== "delivering" && (
        <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Bike className="h-3 w-3" /> {order.delivererName}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Select
            value={order.paymentMethod ?? "none"}
            onValueChange={(v) => markPayment.mutate({ id: order.id, received: !!order.paymentReceived, method: v === "none" ? null : (v as PaymentMethod) })}
          >
            <SelectTrigger className="h-7 w-[110px] border-white/10 bg-white/[0.03] text-[11px] backdrop-blur-md transition-all hover:bg-white/[0.06] focus:ring-1 focus:ring-white/20">
              <SelectValue placeholder="Pagamento" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#0b1220]/95 backdrop-blur-xl rounded-2xl p-1">
              <SelectItem value="none" className="text-[11px] focus:bg-white/10 focus:text-white rounded-xl">---</SelectItem>
              <SelectItem value="pix" className="text-[11px] focus:bg-white/10 focus:text-white rounded-xl">
                <div className="flex items-center gap-2"><QrCode className="h-3 w-3 text-brand" /> {PAYMENT_LABELS.pix}</div>
              </SelectItem>
              <SelectItem value="cartao" className="text-[11px] focus:bg-white/10 focus:text-white rounded-xl">
                <div className="flex items-center gap-2"><CreditCard className="h-3 w-3 text-brand" /> {PAYMENT_LABELS.cartao}</div>
              </SelectItem>
              <SelectItem value="débito" className="text-[11px] focus:bg-white/10 focus:text-white rounded-xl">
                <div className="flex items-center gap-2"><CreditCard className="h-3 w-3 text-sky-400" /> Cartão de Débito</div>
              </SelectItem>
              <SelectItem value="boleto" className="text-[11px] focus:bg-white/10 focus:text-white rounded-xl">
                <div className="flex items-center gap-2"><Receipt className="h-3 w-3 text-brand" /> {PAYMENT_LABELS.boleto}</div>
              </SelectItem>
              <SelectItem value="dinheiro" className="text-[11px] focus:bg-white/10 focus:text-white rounded-xl">
                <div className="flex items-center gap-2"><Banknote className="h-3 w-3 text-brand" /> {PAYMENT_LABELS.dinheiro}</div>
              </SelectItem>
              <SelectItem value="transferencia" className="text-[11px] focus:bg-white/10 focus:text-white rounded-xl">
                <div className="flex items-center gap-2"><Landmark className="h-3 w-3 text-brand" /> {PAYMENT_LABELS.transferencia}</div>
              </SelectItem>
            </SelectContent>
          </Select>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Switch
              checked={!!order.paymentReceived}
              onCheckedChange={(v) => markPayment.mutate({ id: order.id, received: v })}
            /> Pago
          </label>
        </div>
        <Button
          size="sm" className="h-7 text-[11px]"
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
          className="h-6 gap-1 rounded-full border-leaf/30 px-2 text-[10.5px] text-leaf hover:bg-leaf/10"
        >
          <MessageCircle className="h-3 w-3" /> WhatsApp
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-[11px]">Modelos rápidos</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {MSG_TEMPLATES.map((tpl) => (
          <DropdownMenuItem key={tpl.key} onClick={() => send(tpl)} className="text-xs">
            {tpl.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ----------------- Deliverer manager dialog -----------------
function DelivererManager({ deliverers }: { deliverers: { id: string; name: string; phone: string; active: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const { upsert, remove } = useDelivererMutations();

  const submit = () => {
    if (!name.trim()) { toast.error("Informe o nome"); return; }
    upsert.mutate({ name: name.trim(), phone: phone.trim(), active: true }, {
      onSuccess: () => { setName(""); setPhone(""); toast.success("Entregador cadastrado"); },
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 text-xs">
          <UserCog className="mr-1.5 h-3.5 w-3.5" /> Entregadores
          <span className="num ml-1.5 text-muted-foreground">({deliverers.length})</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Entregadores</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: João" />
            </div>
            <div>
              <Label className="text-xs">Telefone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(00) 00000-0000" />
            </div>
          </div>
          <Button onClick={submit} className="w-full" size="sm">
            <Plus className="mr-1.5 h-4 w-4" /> Adicionar
          </Button>

          <div className="max-h-64 overflow-y-auto rounded-lg border border-border/60">
            {deliverers.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">Nenhum entregador cadastrado.</div>
            ) : (
              <ul className="divide-y divide-border/60">
                {deliverers.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{d.name}</div>
                      <div className="text-[11px] text-muted-foreground">{d.phone || "sem telefone"}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={d.active}
                        onCheckedChange={(v) => upsert.mutate({ id: d.id, name: d.name, phone: d.phone, active: v })}
                      />
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => remove.mutate(d.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
