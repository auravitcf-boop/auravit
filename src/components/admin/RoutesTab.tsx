import { isRouteCandidate } from "@/utils/delivery-kind";
import { orderDisplayName } from "@/utils/format";
import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  ChevronRight,
  Copy,
  Link2,
  MapPin,
  Package,
  Send,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Truck,
  UserCog,
  X,
  Bike,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl, digitsOnly } from "@/utils/format";
import { PAYMENT_LABELS, type Order, type PaymentMethod } from "@/types";
import { useDeliverers, useDelivererMutations, useOrders, useClients } from "@/hooks/useDb";
import { useRoutes, useRouteMutations } from "@/hooks/useRoutes";
import { type StopInput } from "@/services/routes";
import { StopCard } from "@/components/routes/StopCard";
import { buildRouteLink } from "@/lib/public-url";

const selectCls =
  "h-10 w-full rounded-lg border border-border/50 bg-muted/20 px-3 text-sm text-foreground outline-none focus:ring-1 focus:ring-primary/20 transition-all duration-200 hover:bg-muted/30 [&>option]:bg-popover [&>option]:text-foreground";

function extractAddress(notes?: string | null) {
  if (!notes) return "";
  const line = notes.split("\n").find((l) => l.toLowerCase().replace(/ç/g, "c").startsWith("endereco:"));
  return line ? line.slice(line.indexOf(":") + 1).trim() : "";
}

/** Monta o endereço a partir da ficha do cliente (fallback quando o pedido não tem nota). */
function clientAddress(
  c?: {
    street?: string;
    number?: string;
    complement?: string;
    reference?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    cep?: string;
  } | null,
) {
  if (!c) return "";
  const parts = [
    [c.street, c.number].filter(Boolean).join(", "),
    c.complement,
    c.neighborhood,
    [c.city, c.state].filter(Boolean).join("/"),
    c.cep ? `CEP ${c.cep}` : "",
    c.reference ? `Ref.: ${c.reference}` : "",
  ].filter((p) => p && String(p).trim().length > 0);
  return parts.join(" - ");
}

function today() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function RoutesTab() {
  const { data: routes = [], isLoading } = useRoutes();
  const { data: deliverers = [] } = useDeliverers();
  const { data: orders = [] } = useOrders();
  const { data: clients = [] } = useClients();
  const { save, remove, release, stopDone, updateSecurity, archive } = useRouteMutations();

  const [showArchived, setShowArchived] = useState(false);
  const activeRoutes = useMemo(() => routes.filter((r) => r.status !== "archived"), [routes]);
  const archivedRoutes = useMemo(() => routes.filter((r) => r.status === "archived"), [routes]);

  const [editing, setEditing] = useState<null | { id?: string }>(null);
  const [delivererId, setDelivererId] = useState("");
  const [name, setName] = useState("");
  const [routeDate, setRouteDate] = useState(today());
  const [released, setReleased] = useState(false);
  const [stops, setStops] = useState<StopInput[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);

  const activeDeliverers = deliverers.filter((d) => d.active);

  const openNew = () => {
    setEditing({});
    setDelivererId(activeDeliverers[0]?.id ?? "");
    setName(`Rota ${new Date().toLocaleDateString("pt-BR")}`);
    setRouteDate(today());
    setReleased(false);
    setStops([]);
  };

  const openEdit = (id: string) => {
    const r = routes.find((x) => x.id === id);
    if (!r) return;
    setEditing({ id });
    setDelivererId(r.delivererId);
    setName(r.name);
    setRouteDate(r.routeDate);
    setReleased(r.released);
    setStops(
      r.stops.map((s) => ({
        orderId: s.orderId,
        clientName: s.clientName,
        whatsapp: s.whatsapp,
        address: s.address,
        amount: s.amount,
        paymentMethod: s.paymentMethod,
        installments: s.installments,
        position: s.position,
        done: s.done,
        notes: s.notes,
      })),
    );
  };

  const addOrderStop = (o: Order) => {
    if (stops.some((s) => s.orderId === o.id)) return;
    setStops((prev) => [
      ...prev,
      {
        orderId: o.id,
        clientName: o.clientName,
        whatsapp: o.clientPhone ?? "",
        address:
          extractAddress(o.notes) ||
          clientAddress(
            clients.find(
              (c) =>
                (o.clientId && c.id === o.clientId) ||
                (o.clientPhone && digitsOnly(c.whatsapp) === digitsOnly(o.clientPhone)),
            ),
          ),
        amount: o.total ?? 0,
        paymentMethod: o.paymentMethod ?? null,
        installments: o.installments ?? null,
        position: prev.length,
        done: false,
        notes: "",
      },
    ]);
  };

  const addManualStop = () => {
    setStops((prev) => [
      ...prev,
      {
        orderId: null,
        clientName: "",
        whatsapp: "",
        address: "",
        amount: 0,
        paymentMethod: null,
        position: prev.length,
        done: false,
        notes: "",
      },
    ]);
  };

  const patchStop = (i: number, patch: Partial<StopInput>) =>
    setStops((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  const removeStop = (i: number) => setStops((prev) => prev.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!delivererId) return toast.error("Selecione o entregador");
    if (stops.length === 0) return toast.error("Adicione ao menos uma entrega");
    try {
      await save.mutateAsync({
        route: { id: editing?.id, delivererId, name, routeDate, released },
        stops,
      });
      toast.success(editing?.id ? "Rota atualizada" : "Rota criada");
      setEditing(null);
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao salvar rota");
    }
  };

  const candidateOrders = useMemo(
    () => orders.filter(isRouteCandidate).slice(0, 60),
    [orders],
  );

  const routeActions = (r: (typeof routes)[number], open: boolean) => {
    const finished = r.status === "completed";
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="ghost"
          className="h-8 rounded-full border border-border/60 bg-secondary/50 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => {
            const url = buildRouteLink(r);
            navigator.clipboard.writeText(url);
            toast.success("Link da rota copiado!");
          }}
          title="Copiar link da rota"
        >
          <Copy className="mr-1.5 h-3.5 w-3.5" /> Link
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 rounded-full border border-border/60 bg-secondary/50 p-0 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Segurança do link"
            >
              <Shield className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-md border border-border bg-popover">
            <DropdownMenuLabel className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Segurança do Link
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="mx-1 bg-border" />
            <DropdownMenuItem
              className="rounded-md text-xs text-destructive focus:bg-accent"
              onClick={() =>
                updateSecurity.mutate({
                  id: r.id,
                  token: r.secureToken ?? crypto.randomUUID(),
                  expiresAt: r.expiresAt ?? null,
                })
              }
            >
              <RefreshCw className="mr-2 h-3.5 w-3.5" /> Atualizar Segurança
            </DropdownMenuItem>
            <div className="px-2 py-2">
              <Label className="mb-1.5 block text-[10px] font-bold uppercase text-muted-foreground">Expiração</Label>
              <select
                className="h-8 w-full rounded-md border border-border bg-muted/30 px-2 text-[11px] text-foreground outline-none transition-all hover:bg-muted/50"
                value={r.expiresAt ? new Date(r.expiresAt).toISOString().slice(0, 16) : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  updateSecurity.mutate({
                    id: r.id,
                    token: r.secureToken ?? crypto.randomUUID(),
                    expiresAt: val ? new Date(val).toISOString() : null,
                  });
                }}
              >
                <option value="">Sem expiração</option>
                {[1, 6, 12, 24, 48].map((hours) => {
                  const date = new Date();
                  date.setHours(date.getHours() + hours);
                  return (
                    <option key={hours} value={date.toISOString().slice(0, 16)}>
                      Em {hours}h
                    </option>
                  );
                })}
              </select>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          size="sm"
          variant="ghost"
          disabled={finished}
          title={finished ? "Rota finalizada" : undefined}
          className="h-8 rounded-full border border-border/60 bg-secondary/50 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
          onClick={() => release.mutate({ id: r.id, released: !r.released })}
        >
          {release.isPending ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : r.released ? (
            <>
              <EyeOff className="mr-1.5 h-3.5 w-3.5" /> Bloquear
            </>
          ) : (
            <>
              <Eye className="mr-1.5 h-3.5 w-3.5" /> Liberar
            </>
          )}
        </Button>
        {finished && (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 rounded-md border border-primary/40 bg-primary/10 px-2.5 text-[11px] text-primary hover:bg-primary/20"
            onClick={() => archive.mutate({ id: r.id, archived: true })}
          >
            <Archive className="mr-1.5 h-3.5 w-3.5" /> Arquivar
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-8 rounded-full border border-border/60 bg-secondary/50 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => openEdit(r.id)}
        >
          Editar
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 rounded-full border border-border/60 bg-secondary/50 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => setExpanded(open ? null : r.id)}
        >
          {open ? "Ocultar" : "Ver entregas"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 w-8 rounded-full border border-border/60 bg-secondary/50 p-0 text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => {
            if (confirm("Excluir esta rota?")) remove.mutate(r.id);
          }}
          aria-label="Excluir rota"
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>
    );
  };

  const todayIso = today();
  const allStops = activeRoutes.flatMap((r) => r.stops);
  const stats = [
    { label: "Rotas de hoje", value: activeRoutes.filter((r) => r.routeDate === todayIso).length, icon: CalendarDays },
    { label: "Entregas pendentes", value: allStops.filter((s) => !s.done).length, icon: Truck },
    {
      label: "Rotas liberadas",
      value: activeRoutes.filter((r) => r.released && r.status !== "completed").length,
      icon: Eye,
    },
    { label: "Concluídas", value: activeRoutes.filter((r) => r.status === "completed").length, icon: Check },
  ];
  const [orderQuery, setOrderQuery] = useState("");
  // Pedidos que já estão em outra rota ativa não aparecem, para não ir em duas rotas.
  const inOtherRoute = new Set(
    activeRoutes.filter((r) => r.id !== editing?.id).flatMap((r) => r.stops.map((s) => s.orderId).filter(Boolean)),
  );
  const visibleCandidates = candidateOrders.filter((o) => {
    if (stops.some((s) => s.orderId === o.id) || inOtherRoute.has(o.id)) return false;
    const q = orderQuery.trim().toLowerCase();
    return !q || o.clientName.toLowerCase().includes(q) || (o.deliveryNeighborhood ?? "").toLowerCase().includes(q);
  });
  const stopsTotal = stops.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const stopsDone = stops.filter((s) => s.done).length;
  const manualStops = stops.filter((s) => !s.orderId).length;
  const averageStop = stops.length ? stopsTotal / stops.length : 0;
  const initialsOf = (n?: string | null) =>
    (n ?? "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?";
  const fieldCls =
    "h-12 rounded-2xl border-border/60 bg-secondary/60 text-sm font-semibold text-foreground focus:ring-2 focus:ring-primary/20";
  const blockTitle = (n: number, title: string, hint: string) => (
    <div className="mb-4 flex items-center gap-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
        {n}
      </span>
      <div>
        <h4 className="text-sm font-bold text-foreground">{title}</h4>
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Rotas de Entrega
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Monte, libere e acompanhe as rotas dos entregadores.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <DelivererManager deliverers={deliverers} />
          <Button onClick={openNew} className="h-11 w-full rounded-full px-7 font-bold sm:w-auto">
            <Plus className="mr-2 h-4 w-4" /> Nova rota
          </Button>
        </div>
      </section>

      {(() => {
        const todays = activeRoutes.filter((r) => r.routeDate === todayIso);
        const base = todays.length ? todays : activeRoutes.filter((r) => r.status !== "completed");
        const st = base.flatMap((r) => r.stops);
        const doneN = st.filter((x) => x.done).length;
        const pct = st.length ? Math.round((doneN / st.length) * 100) : 0;
        const toReceive = st.filter((x) => !x.done).reduce((acc, x) => acc + x.amount, 0);
        return (
          <section className="relative overflow-hidden rounded-[24px] brand-gradient shadow-none p-6 text-primary-foreground sm:p-7">
            <div
              className="pointer-events-none absolute inset-y-0 right-0 w-1/3 opacity-40"
              style={{
                backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
                backgroundSize: "14px 14px",
                maskImage: "linear-gradient(to left, black, transparent)",
              }}
            />
            <div className="relative grid gap-6 sm:grid-cols-2 md:grid-cols-[1.2fr_1fr_1fr_1.4fr] md:items-center">
              <div>
                <div className="flex items-center gap-3">
                  <CalendarDays className="h-7 w-7" />
                  <span className="font-display text-3xl font-bold">Hoje</span>
                </div>
                <p className="mt-1 text-sm opacity-85">Resumo das rotas de entrega</p>
              </div>
              <div className="flex items-center gap-3">
                <Truck className="h-7 w-7 opacity-90" />
                <div>
                  <p className="num font-display text-3xl font-bold">{base.length}</p>
                  <p className="text-sm opacity-85">rotas</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Package className="h-7 w-7 opacity-90" />
                <div>
                  <p className="num font-display text-3xl font-bold">{st.length}</p>
                  <p className="text-sm opacity-85">entregas</p>
                </div>
              </div>
              <div>
                <p className="text-sm opacity-85">A receber</p>
                <p className="num font-display text-3xl font-bold">{brl(toReceive)}</p>
              </div>
            </div>
            <div className="relative mt-6 flex items-center gap-4">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-primary-foreground/20">
                <div
                  className="h-full rounded-full bg-primary-foreground/80 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="num text-sm font-semibold">{pct}% concluído</span>
            </div>
          </section>
        );
      })()}

      {editing && (
        <div className="glass-strong relative overflow-hidden rounded-[28px] animate-in fade-in zoom-in-95 duration-300">
          <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex items-center justify-between border-b border-border/50 px-5 py-4 sm:px-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl brand-gradient text-primary-foreground">
                <Truck className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold text-foreground">
                  {editing.id ? "Editar rota" : "Configuração da rota"}
                </h3>
                <p className="text-[11px] text-muted-foreground">Dados à esquerda, resumo e pedidos à direita.</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setEditing(null)}
              className="rounded-full"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          <div className="relative grid gap-5 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Coluna principal: dados da rota e entregas */}
            <div className="min-w-0 space-y-5">
              <section className="glass-surface rounded-[22px] p-5">
                {blockTitle(1, "Dados da rota", "Quem entrega, nome e data prevista")}
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Entregador</Label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                        {initialsOf(activeDeliverers.find((d) => d.id === delivererId)?.name)}
                      </span>
                      <select
                        className={cn(selectCls, fieldCls, "w-full pl-12")}
                        value={delivererId}
                        onChange={(e) => setDelivererId(e.target.value)}
                      >
                        <option value="">Selecione…</option>
                        {activeDeliverers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Nome da rota</Label>
                    <Input
                      className={fieldCls}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Rota Sul - Manhã"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Data prevista</Label>
                    <Input
                      className={fieldCls}
                      type="date"
                      value={routeDate}
                      onChange={(e) => setRouteDate(e.target.value)}
                    />
                  </div>
                </div>
                <label
                  className={cn(
                    "mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 transition",
                    released ? "border-primary/50 bg-primary/10" : "border-border/60 bg-secondary/40",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl",
                        released ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {released ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-foreground">{released ? "Rota liberada" : "Liberar rota"}</p>
                      <p className="text-[11px] text-muted-foreground">
                        O entregador só consegue abrir a rota pelo link quando estiver liberada.
                      </p>
                    </div>
                  </div>
                  <Switch checked={released} onCheckedChange={setReleased} />
                </label>
              </section>

              <section className="glass-surface rounded-[22px] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {blockTitle(2, `Entregas da rota (${stops.length})`, "Confira cliente, endereço, valor e pagamento")}
                  <Button size="sm" variant="outline" onClick={addManualStop} className="rounded-full">
                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Entrega manual
                  </Button>
                </div>
                <ol className="space-y-3">
                  {stops.map((s, i) => (
                    <li
                      key={i}
                      className="relative rounded-2xl border border-border/50 bg-secondary/30 p-4 pl-14 animate-in fade-in slide-in-from-right-4 duration-300"
                    >
                      <span className="absolute left-4 top-4 flex h-7 w-7 items-center justify-center rounded-full brand-gradient text-xs font-bold text-primary-foreground">
                        {i + 1}
                      </span>
                      <div className="grid gap-3 md:grid-cols-2">
                        <Input
                          className={fieldCls}
                          value={s.clientName}
                          onChange={(e) => patchStop(i, { clientName: e.target.value })}
                          placeholder="Nome do cliente"
                          aria-label="Cliente"
                        />
                        <Input
                          className={fieldCls}
                          value={s.whatsapp}
                          onChange={(e) => patchStop(i, { whatsapp: e.target.value })}
                          placeholder="WhatsApp"
                          aria-label="WhatsApp"
                        />
                      </div>
                      <Input
                        className={cn(fieldCls, "mt-3")}
                        value={s.address}
                        onChange={(e) => patchStop(i, { address: e.target.value })}
                        placeholder="Endereço completo"
                        aria-label="Endereço"
                      />
                      <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-3">
                        <Input
                          className={cn(fieldCls, "num")}
                          type="number"
                          step="0.01"
                          value={s.amount}
                          onChange={(e) => patchStop(i, { amount: Number(e.target.value) })}
                          placeholder="Valor"
                          aria-label="Valor"
                        />
                        <select
                          className={cn(selectCls, fieldCls)}
                          value={s.paymentMethod ?? ""}
                          aria-label="Pagamento"
                          onChange={(e) =>
                            patchStop(i, { paymentMethod: (e.target.value || null) as PaymentMethod | null })
                          }
                        >
                          <option value="">Pagamento…</option>
                          <option value="pix">Pix</option>
                          <option value="cartao">Crédito</option>
                        </select>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeStop(i)}
                          className="h-12 w-12 rounded-2xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Remover entrega"
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ol>
                {stops.length === 0 && (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 py-10 text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Truck className="h-7 w-7" />
                    </span>
                    <p className="mt-3 text-sm font-semibold text-foreground">Nenhuma entrega ainda</p>
                    <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                      Escolha pedidos em aberto ao lado ou adicione uma entrega manual.
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* Coluna lateral: resumo fixo + pedidos em aberto */}
            <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start">
              <div className="relative overflow-hidden rounded-[22px] brand-gradient shadow-none p-5 text-primary-foreground">
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary-foreground/20 blur-2xl" />
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-80">A receber</p>
                <p className="num mt-1 font-display text-3xl font-bold leading-none">{brl(stopsTotal)}</p>
                <dl className="mt-5 space-y-2.5 border-t border-primary-foreground/25 pt-4 text-[12px]">
                  <div className="flex items-center justify-between">
                    <dt className="opacity-80">Entregas</dt>
                    <dd className="num font-bold">{stops.length}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="opacity-80">Valor médio</dt>
                    <dd className="num font-bold">{brl(averageStop)}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="opacity-80">Manuais</dt>
                    <dd className="num font-bold">{manualStops}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="opacity-80">Já concluídas</dt>
                    <dd className="num font-bold">{stopsDone}</dd>
                  </div>
                </dl>
              </div>

              <section className="glass-surface rounded-[22px] p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h4 className="text-sm font-bold text-foreground">Pedidos em aberto</h4>
                  <span className="num rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                    {visibleCandidates.length}
                  </span>
                </div>
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={orderQuery}
                    onChange={(e) => setOrderQuery(e.target.value)}
                    placeholder="Buscar por cliente ou bairro…"
                    className="h-10 rounded-full border-border/60 bg-secondary/60 pl-10 text-sm"
                  />
                </div>
                <div className="custom-scrollbar max-h-[46vh] space-y-2 overflow-y-auto pr-1">
                  {visibleCandidates.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => addOrderStop(o)}
                      className="group flex w-full items-center gap-3 rounded-2xl border border-border/50 bg-secondary/40 p-3 text-left transition hover:border-primary/50 hover:bg-primary/10"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-foreground">
                        {initialsOf(o.clientName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-foreground">
                          {orderDisplayName(o)}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {o.deliveryNeighborhood || new Date(o.createdAt).toLocaleDateString("pt-BR")}
                          {o.paymentMethod ? ` · ${PAYMENT_LABELS[o.paymentMethod] ?? o.paymentMethod}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="num block text-[12px] font-bold text-foreground">{brl(o.total)}</span>
                        <Plus className="ml-auto mt-0.5 h-4 w-4 text-primary opacity-60 group-hover:opacity-100" />
                      </span>
                    </button>
                  ))}
                  {visibleCandidates.length === 0 && (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      Nenhum pedido em aberto disponível.
                    </p>
                  )}
                </div>
              </section>
            </aside>
          </div>

          <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-border/50 bg-popover/90 px-5 py-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div className="text-sm">
              <span className="font-bold text-foreground">{stops.length} entrega(s)</span>
              <span className="text-muted-foreground"> · a receber </span>
              <span className="num font-bold text-primary">{brl(stopsTotal)}</span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => setEditing(null)}
                className="h-11 flex-1 rounded-full px-6 sm:flex-none"
              >
                Descartar
              </Button>
              <Button
                onClick={submit}
                disabled={save.isPending}
                className="h-11 flex-1 rounded-full px-8 font-bold sm:flex-none"
              >
                {save.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Check className="mr-2 h-4 w-4" />
                )}
                {editing?.id ? "Salvar alterações" : "Finalizar rota"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid min-h-[30vh] place-items-center text-sm text-muted-foreground">Carregando rotas…</div>
      ) : activeRoutes.length === 0 && archivedRoutes.length === 0 ? (
        <div className="glass-surface rounded-[24px] p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Truck className="h-7 w-7" />
          </span>
          <p className="mt-3 font-display text-foreground">Nenhuma rota criada</p>
          <p className="mt-1 text-sm text-muted-foreground">Crie a primeira rota e libere para o entregador.</p>
        </div>
      ) : (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-foreground">
            Entregadores e rotas ({activeRoutes.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeRoutes.map((r) => {
              const total = r.stops.filter((x) => !x.done).reduce((acc, x) => acc + x.amount, 0);
              const doneN = r.stops.filter((x) => x.done).length;
              const pct = r.stops.length ? Math.round((doneN / r.stops.length) * 100) : 0;
              const open = expanded === r.id;
              const finished = r.status === "completed";
              const phone = deliverers.find((d) => d.id === (r as any).delivererId)?.phone;
              return (
                <div
                  key={r.id}
                  className={cn(
                    "glass-surface flex flex-col gap-4 rounded-[24px] p-5",
                    open && "md:col-span-2 xl:col-span-3",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-secondary font-display text-base font-bold text-foreground">
                        {initialsOf(r.delivererName)}
                        {r.released && !finished && (
                          <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-card bg-success" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-lg font-bold text-foreground">
                          {r.delivererName ?? "Sem entregador"}
                        </p>
                        <p className="num truncate text-sm text-muted-foreground">
                          {phone ?? new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/60 px-3 py-1 text-xs font-semibold text-foreground">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          finished ? "bg-primary" : r.released ? "bg-success" : "bg-warning",
                        )}
                      />
                      {finished ? "Concluída" : r.released ? "Em rota" : "Montando"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : r.id)}
                    className="flex items-center gap-3 rounded-2xl bg-secondary/40 p-3 text-left transition hover:bg-secondary/70"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary">
                      <MapPin className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-muted-foreground">
                        Rota atual · {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                      </span>
                      <span className="block truncate font-semibold text-foreground">{r.name}</span>
                    </span>
                    <ChevronRight className={cn("h-4 w-4 text-muted-foreground transition", open && "rotate-90")} />
                  </button>
                  <div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-foreground">
                        {doneN} de {r.stops.length} entregues
                      </span>
                      <span className="num text-muted-foreground">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="num mt-2 text-xs text-muted-foreground">A receber {brl(total)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      className="h-11 rounded-xl border-border"
                      onClick={() => {
                        navigator.clipboard.writeText(buildRouteLink(r));
                        toast.success("Link da rota copiado!");
                      }}
                    >
                      <Link2 className="mr-2 h-4 w-4" /> Copiar link
                    </Button>
                    <Button className="h-11 rounded-xl font-bold" onClick={() => setExpanded(open ? null : r.id)}>
                      <Send className="mr-2 h-4 w-4" /> {open ? "Fechar rota" : "Abrir rota"}
                    </Button>
                  </div>
                  <div className="border-t border-border/50 pt-3">{routeActions(r, open)}</div>
                  {open && (
                    <div className="space-y-3">
                      {r.stops.map((x, i) => (
                        <StopCard
                          key={x.id}
                          index={i}
                          clientName={x.clientName}
                          whatsapp={x.whatsapp}
                          address={x.address}
                          amount={x.amount}
                          paymentMethod={x.paymentMethod}
                          done={x.done}
                          onToggleDone={() => stopDone.mutate({ id: x.id, done: !x.done })}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={openNew}
              className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-[24px] border-2 border-dashed border-border/70 p-6 text-center transition hover:border-primary/60"
            >
              <Truck className="h-14 w-14 text-muted-foreground" />
              <p className="font-display text-lg font-bold text-foreground">
                {activeRoutes.length ? "Nova rota" : "Nenhuma rota hoje"}
              </p>
              <p className="max-w-xs text-sm text-muted-foreground">
                Crie uma nova rota para um entregador e comece a distribuir as entregas.
              </p>
              <span className="mt-2 inline-flex items-center gap-2 rounded-xl border border-dashed border-primary/60 px-6 py-2.5 text-sm font-semibold text-primary">
                <Plus className="h-4 w-4" /> Criar nova rota
              </span>
            </button>
          </div>
        </section>
      )}

      {archivedRoutes.length > 0 && (
        <div className="glass-surface overflow-hidden rounded-[24px]">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-accent/40"
          >
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              <Archive className="h-3.5 w-3.5" /> Arquivadas ({archivedRoutes.length})
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-secondary/50 px-3 py-1 text-[11px] text-muted-foreground">
              {showArchived ? "Ocultar" : "Mostrar"}
            </span>
          </button>
          {showArchived && (
            <div className="space-y-2 border-t border-border/50 p-4">
              {archivedRoutes.map((r) => {
                const total = r.stops.reduce((s, x) => s + x.amount, 0);
                return (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/40 bg-secondary/30 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">{r.name}</span>
                        <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                          Arquivada
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-3.5 w-3.5" /> {r.delivererName ?? "—"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />{" "}
                          {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                        </span>
                        <span>{r.stops.length} entrega(s)</span>
                        <span className="num">Total: {brl(total)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 rounded-full border border-primary/30 bg-primary/10 px-2.5 text-[11px] text-primary hover:bg-primary/20 hover:text-primary"

                        onClick={() => archive.mutate({ id: r.id, archived: false })}
                      >
                        <ArchiveRestore className="mr-1.5 h-3.5 w-3.5" /> Desarquivar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 rounded-full border border-border/60 bg-secondary/50 p-0 text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={() => {
                          if (confirm("Excluir esta rota?")) remove.mutate(r.id);
                        }}
                        aria-label="Excluir rota"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DelivererManager({
  deliverers,
}: {
  deliverers: { id: string; name: string; phone: string; active: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const { upsert, remove } = useDelivererMutations();

  const submit = async () => {
    if (!name || !phone) return toast.error("Preencha nome e telefone");
    try {
      await upsert.mutateAsync({ name, phone, active: true });
      setName("");
      setPhone("");
      toast.success("Entregador cadastrado");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao salvar");
    }
  };

  const [q, setQ] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!open) return;
    let cancel = false;
    void import("@/integrations/supabase/client").then(async ({ supabase }) => {
      const [{ data: routes }, { data: stops }] = await Promise.all([
        supabase.from("delivery_routes").select("id, deliverer_id"),
        supabase.from("delivery_route_stops").select("route_id").eq("done", true),
      ]);
      if (cancel || !routes || !stops) return;
      const owner = new Map(
        (routes as { id: string; deliverer_id: string | null }[]).map((r) => [r.id, r.deliverer_id]),
      );
      const m: Record<string, number> = {};
      for (const st of stops as { route_id: string }[]) {
        const id = owner.get(st.route_id);
        if (id) m[id] = (m[id] ?? 0) + 1;
      }
      setCounts(m);
    });
    return () => {
      cancel = true;
    };
  }, [open]);

  const term = q.trim().toLowerCase();
  const shown = deliverers.filter(
    (d) => !term || d.name.toLowerCase().includes(term) || d.phone.includes(term.replace(/\D/g, "") || term),
  );
  const ini = (n: string) =>
    n.trim().split(/\s+/).length > 1
      ? n
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0])
          .join("")
          .toUpperCase()
      : n.trim().slice(0, 2).toUpperCase();
  const fmt = (p: string) => {
    let d = p.replace(/\D/g, "");
    if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
    return d.length === 11
      ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
      : d.length === 10
        ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
        : p;
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 rounded-md border border-border bg-input text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <UserCog className="h-3.5 w-3.5" /> Gestão de Entregadores
        </Button>
      </DialogTrigger>
      <DialogContent className="admin-shell-content flex max-h-[92svh] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl">
        <DialogHeader className="space-y-0 p-6 pb-4 pr-14 text-left">
          <DialogTitle className="flex items-start gap-3">
            <Bike className="mt-0.5 h-8 w-8 shrink-0 text-primary" />
            <span>
              <span className="block text-xl font-bold tracking-tight text-foreground">Gestão de Entregadores</span>
              <span className="mt-1 block text-sm font-normal text-muted-foreground">
                Cadastre e gerencie os entregadores da sua empresa.
              </span>
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="border-b border-border px-6 pb-5">
          <p className="mb-2 text-sm font-semibold text-foreground">Novo entregador</p>
          <div className="flex gap-2">
            <label className="flex-1 rounded-xl border border-border bg-input px-3 py-2">
              <span className="block text-[11px] text-muted-foreground">Nome</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60"
              />
            </label>
            <label className="flex-1 rounded-xl border border-border bg-input px-3 py-2">
              <span className="block text-[11px] text-muted-foreground">Telefone</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60"
              />
            </label>
            <button
              onClick={submit}
              disabled={upsert.isPending}
              aria-label="Cadastrar entregador"
              className="grid w-14 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
            >
              {upsert.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-6 w-6" />}
            </button>
          </div>
        </div>

        <div className="custom-scrollbar flex-1 overflow-y-auto px-6 py-5">
          <label className="flex items-center gap-2 rounded-xl border border-border bg-input px-3">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar entregador por nome ou telefone..."
              className="h-11 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60"
            />
          </label>

          <ul className="mt-3 divide-y divide-border/60">
            {shown.map((d) => (
              <li key={d.id} className="flex items-center gap-3 py-3">
                <span
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-sm font-bold ${d.active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                >
                  {ini(d.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">{d.name}</span>
                  <span className="num block text-xs text-muted-foreground">{fmt(d.phone)}</span>
                </span>
                <span
                  className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${d.active ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${d.active ? "bg-success" : "bg-destructive"}`} />
                  {d.active ? "Ativo" : "Inativo"}
                </span>
                <span className="w-16 text-center">
                  <span className="num block text-sm font-semibold text-foreground">{counts[d.id] ?? 0}</span>
                  <span className="block text-[11px] text-muted-foreground">entregas</span>
                </span>
                <button
                  onClick={() => upsert.mutate({ ...d, active: !d.active })}
                  title={d.active ? "Desativar" : "Ativar"}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  {d.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => {
                    if (confirm("Excluir entregador?")) remove.mutate(d.id);
                  }}
                  title="Excluir"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-border text-destructive transition hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {deliverers.length === 0 ? "Nenhum entregador cadastrado" : "Nenhum entregador encontrado"}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <span className="text-sm text-muted-foreground">
            {deliverers.length} entregador{deliverers.length === 1 ? "" : "es"} cadastrado
            {deliverers.length === 1 ? "" : "s"}
          </span>
          <Button variant="outline" onClick={() => setOpen(false)} className="rounded-xl">
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
