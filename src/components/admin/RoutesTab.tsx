import { isRouteCandidate, orderAddress } from "@/utils/delivery-kind";
import { orderDisplayName } from "@/utils/format";
import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  MoreHorizontal,
  Pencil,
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
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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

export function RoutesTab({ onBack }: { onBack?: () => void } = {}) {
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
  const [day, setDay] = useState(today());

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
        address: orderAddress(
          o,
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

  const candidateOrders = useMemo(() => orders.filter(isRouteCandidate).slice(0, 60), [orders]);

  const routeMenu = (r: (typeof routes)[number], open: boolean) => {
    const finished = r.status === "completed";
    const setExpiry = (hours: number | null) => {
      const d = new Date();
      if (hours) d.setHours(d.getHours() + hours);
      updateSecurity.mutate(
        { id: r.id, token: r.secureToken ?? crypto.randomUUID(), expiresAt: hours ? d.toISOString() : null },
        { onSuccess: () => toast.success(hours ? `Link vale por ${hours}h` : "Link sem validade") },
      );
    };
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Mais ações da rota"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60 rounded-[10px] p-1.5">
          <DropdownMenuItem onClick={() => setExpanded(open ? null : r.id)} className="gap-2.5 py-2 font-semibold">
            <MapPin className="h-4 w-4" /> {open ? "Ocultar entregas" : "Ver entregas"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openEdit(r.id)} className="gap-2.5 py-2 font-semibold">
            <Pencil className="h-4 w-4" /> Editar rota
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={finished}
            onClick={() => release.mutate({ id: r.id, released: !r.released })}
            className="gap-2.5 py-2 font-semibold"
          >
            {r.released ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {r.released ? "Bloquear link do entregador" : "Liberar link do entregador"}
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="gap-2.5 py-2 font-semibold">
              <Shield className="h-4 w-4" /> Segurança do link
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-52 rounded-[10px] p-1.5">
              <DropdownMenuItem
                onClick={() =>
                  updateSecurity.mutate({
                    id: r.id,
                    token: r.secureToken ?? crypto.randomUUID(),
                    expiresAt: r.expiresAt ?? null,
                  })
                }
                className="gap-2.5 py-2 font-semibold"
              >
                <RefreshCw className="h-4 w-4" /> Atualizar segurança
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="px-2 py-1 text-xs font-semibold text-muted-foreground">
                {r.expiresAt
                  ? `Vale até ${new Date(r.expiresAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
                  : "Sem validade"}
              </DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setExpiry(null)} className="py-2">
                Sem validade
              </DropdownMenuItem>
              {[1, 6, 12, 24, 48].map((h) => (
                <DropdownMenuItem key={h} onClick={() => setExpiry(h)} className="py-2">
                  Vale por {h}h
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          {finished && (
            <DropdownMenuItem
              onClick={() => archive.mutate({ id: r.id, archived: true })}
              className="gap-2.5 py-2 font-semibold"
            >
              <Archive className="h-4 w-4" /> Arquivar rota
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              if (confirm("Excluir esta rota?")) remove.mutate(r.id);
            }}
            className="gap-2.5 py-2 font-semibold text-destructive focus:bg-destructive/10 focus:text-destructive"
          >
            <Trash2 className="h-4 w-4" /> Excluir rota
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const todayIso = today();
  const dayRoutes = activeRoutes.filter(
    (r) => r.routeDate === day || (day === todayIso && r.routeDate < todayIso && r.status !== "completed"),
  );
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
      {(() => {
        const d = new Date(`${day}T12:00:00`);
        const shift = (n: number) => {
          const x = new Date(`${day}T12:00:00`);
          x.setDate(x.getDate() + n);
          setDay(
            `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`,
          );
          setExpanded(null);
        };
        const label =
          (day === todayIso ? "Hoje, " : d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "") + ", ") +
          d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
        return (
          <section className="flex flex-wrap items-center gap-2.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Voltar para a Expedição"
                className="grid h-10 w-10 place-items-center rounded-[10px] border border-border bg-card text-foreground hover:bg-accent"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h1 className="mr-auto font-display text-2xl font-extrabold tracking-tight text-foreground">Rotas</h1>
            <div className="order-last flex h-11 w-full items-center justify-between gap-1 rounded-[10px] border border-border bg-card px-1.5 sm:order-none sm:w-auto">
              <button
                type="button"
                onClick={() => shift(-1)}
                aria-label="Dia anterior"
                className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDay(todayIso)}
                title="Voltar para hoje"
                className="min-w-[96px] px-1 text-center text-sm font-bold capitalize text-foreground"
              >
                {label}
              </button>
              <button
                type="button"
                onClick={() => shift(1)}
                aria-label="Próximo dia"
                className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <DelivererManager deliverers={deliverers} />
            <Button onClick={openNew} className="h-11 rounded-[10px] px-4 font-bold">
              <Plus className="mr-1.5 h-4 w-4" /> Nova rota
            </Button>
          </section>
        );
      })()}

      {(() => {
        const st = dayRoutes.flatMap((r) => r.stops);
        const doneN = st.filter((x) => x.done).length;
        const pct = st.length ? Math.round((doneN / st.length) * 100) : 0;
        const toReceive = st.filter((x) => !x.done).reduce((acc, x) => acc + x.amount, 0);
        const cells = [
          { label: "Rotas", value: String(dayRoutes.length) },
          { label: "Entregas", value: `${doneN} de ${st.length}` },
          { label: "A receber", value: brl(toReceive) },
        ];
        return (
          <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card md:grid-cols-4">
            {cells.map((x, i) => (
              <div
                key={x.label}
                className={cn(
                  "px-4 py-3.5 sm:px-[18px]",
                  i % 2 === 1 && "border-l border-border",
                  i >= 2 && "border-t border-border md:border-t-0",
                  i === 2 && "md:border-l",
                )}
              >
                <p className="mb-1 text-xs font-semibold text-muted-foreground">{x.label}</p>
                <p className="num truncate text-lg font-extrabold text-foreground sm:text-xl">{x.value}</p>
              </div>
            ))}
            <div className="border-l border-t border-border px-4 py-3.5 sm:px-[18px] md:border-t-0">
              <p className="mb-1 text-xs font-semibold text-muted-foreground">Concluído</p>
              <p className="num text-lg font-extrabold text-foreground sm:text-xl">{pct}%</p>
              <div className="mt-2 h-[5px] overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-success transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </section>
        );
      })()}

      {editing && (
        <div className="glass-strong relative overflow-hidden rounded-[28px] animate-in fade-in zoom-in-95 duration-300">
          <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex items-center justify-between border-b border-border/50 px-5 py-4 sm:px-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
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
                      <span className="absolute left-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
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
              <div className="relative overflow-hidden rounded-xl bg-primary p-5 text-primary-foreground">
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
      ) : dayRoutes.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">Nenhuma rota neste dia.</p>
          <button type="button" onClick={openNew} className="mt-2 text-[13px] font-bold text-[#6db5f7]">
            Criar uma rota
          </button>
        </div>
      ) : (
        <section className="space-y-3">
          {dayRoutes.map((r) => {
            const toReceive = r.stops.filter((x) => !x.done).reduce((acc, x) => acc + x.amount, 0);
            const doneN = r.stops.filter((x) => x.done).length;
            const pct = r.stops.length ? Math.round((doneN / r.stops.length) * 100) : 0;
            const open = expanded === r.id;
            const finished = r.status === "completed";
            const status = finished
              ? { label: "Concluída", color: "#6db5f7" }
              : r.released
                ? { label: "Em rota", color: "#bda8ff" }
                : { label: "Montando", color: "#f7bd5a" };
            const late = r.routeDate !== day;
            return (
              <div key={r.id} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3.5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_120px_auto] md:gap-4">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : r.id)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#15304a] text-xs font-extrabold text-[#6db5f7]">
                      {initialsOf(r.delivererName)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-foreground">{r.name}</span>
                      <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="truncate">{r.delivererName ?? "Sem entregador"}</span>·
                        <span
                          className="inline-flex shrink-0 items-center gap-1.5 font-bold"
                          style={{ color: status.color }}
                        >
                          <span className="h-[7px] w-[7px] rounded-full" style={{ backgroundColor: status.color }} />
                          {status.label}
                        </span>
                        {late && (
                          <span className="shrink-0">
                            ·{" "}
                            {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                            })}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                  <div className="col-span-2 row-start-2 flex flex-col gap-1.5 md:col-span-1 md:row-start-auto">
                    <span className="text-xs font-semibold text-muted-foreground">
                      {doneN} de {r.stops.length} entregues
                    </span>
                    <div className="h-[5px] overflow-hidden rounded-full bg-white/[0.07]">
                      <div className="h-full rounded-full bg-success transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="hidden text-right md:block">
                    <span className="block text-xs text-muted-foreground">A receber</span>
                    <b className="num block text-[15px] text-foreground">{brl(toReceive)}</b>
                  </div>
                  <div className="col-start-2 row-start-1 flex items-center gap-1.5 md:col-start-auto md:row-start-auto">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(buildRouteLink(r));
                        toast.success("Link da rota copiado!");
                      }}
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-border bg-transparent px-2.5 text-[13px] font-semibold text-foreground transition hover:bg-accent"
                    >
                      <Link2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Copiar link</span>
                      <span className="sm:hidden">Link</span>
                    </button>
                    {routeMenu(r, open)}
                  </div>
                </div>
                {open ? (
                  <ul className="border-t border-border/60">
                    {r.stops.map((x, i) => (
                      <li
                        key={x.id}
                        className="flex items-center gap-3 border-t border-border/60 py-2.5 pl-4 pr-4 first:border-t-0 sm:pl-5"
                      >
                        <button
                          type="button"
                          onClick={() => stopDone.mutate({ id: x.id, done: !x.done })}
                          aria-label={x.done ? "Marcar como não entregue" : "Marcar como entregue"}
                          className={cn(
                            "grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2 transition",
                            x.done
                              ? "border-success bg-success text-[#06210f]"
                              : "border-white/20 hover:border-success",
                          )}
                        >
                          {x.done && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "truncate text-sm font-bold",
                              x.done ? "text-muted-foreground line-through" : "text-foreground",
                            )}
                          >
                            <span className="mr-1.5 text-xs font-bold text-muted-foreground/70">{i + 1}</span>
                            {x.clientName || "Sem nome"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{x.address || "Sem endereço"}</p>
                        </div>
                        {x.paymentMethod && (
                          <span className="hidden shrink-0 whitespace-nowrap rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold text-muted-foreground sm:inline">
                            {PAYMENT_LABELS[x.paymentMethod as PaymentMethod] ?? x.paymentMethod}
                          </span>
                        )}
                        <span className="num shrink-0 whitespace-nowrap text-sm font-bold text-foreground">
                          {x.amount ? brl(x.amount) : "—"}
                        </span>
                      </li>
                    ))}
                    <li className="border-t border-border/60">
                      <button
                        type="button"
                        onClick={() => setExpanded(null)}
                        className="w-full py-2.5 text-[13px] font-bold text-[#6db5f7]"
                      >
                        Ocultar entregas
                      </button>
                    </li>
                  </ul>
                ) : (
                  <button
                    type="button"
                    onClick={() => setExpanded(r.id)}
                    className="w-full border-t border-border/60 py-2.5 text-[13px] font-bold text-[#6db5f7]"
                  >
                    Ver as {r.stops.length} entregas
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      {archivedRoutes.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-accent/40"
          >
            <span className="inline-flex items-center gap-2 text-[13px] font-bold text-muted-foreground">
              <Archive className="h-3.5 w-3.5" /> Arquivadas ({archivedRoutes.length})
            </span>
            <ChevronRight className={cn("h-4 w-4 text-muted-foreground transition", showArchived && "rotate-90")} />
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

  // Edição do cadastro (nome e telefone) direto na lista.
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const startEdit = (d: { id: string; name: string; phone: string }) => {
    setEditId(d.id);
    setEditName(d.name);
    setEditPhone(d.phone);
  };
  const saveEdit = async (d: { id: string; name: string; phone: string; active: boolean }) => {
    const n = editName.trim();
    const ph = editPhone.trim();
    if (!n || !ph) return toast.error("Preencha nome e telefone");
    const digits = ph.replace(/\D/g, "");
    if (digits.length < 10) return toast.error("Telefone incompleto");
    const twin = deliverers.find((x) => x.id !== d.id && x.phone.replace(/\D/g, "").endsWith(digits.slice(-10)));
    if (twin) return toast.error(`Esse telefone já é de ${twin.name}`);
    const phoneChanged = digits !== d.phone.replace(/\D/g, "");
    try {
      await upsert.mutateAsync({ id: d.id, name: n, phone: ph, active: d.active });
      setEditId(null);
      toast.success(
        phoneChanged ? "Salvo. O entregador agora entra nas rotas com o telefone novo." : "Entregador salvo",
      );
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
          variant="outline"
          className="h-11 gap-1.5 rounded-[10px] border-border bg-transparent px-3 font-bold text-foreground hover:bg-accent sm:px-3.5"
          aria-label="Entregadores"
        >
          <UserCog className="h-4 w-4" /> <span className="hidden sm:inline">Entregadores</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        onEscapeKeyDown={(e) => {
          // Esc durante a edição cancela só a edição, sem fechar a janela.
          if (editId) {
            e.preventDefault();
            setEditId(null);
          }
        }}
        className="admin-shell-content flex max-h-[92svh] max-w-xl flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl"
      >
        <DialogHeader className="space-y-0 p-6 pb-4 pr-14 text-left">
          <DialogTitle className="flex items-start gap-3">
            <Bike className="mt-0.5 h-8 w-8 shrink-0 text-primary" />
            <span>
              <span className="block text-xl font-bold tracking-tight text-foreground">Gestão de Entregadores</span>
              <span className="mt-1 block text-sm font-normal text-muted-foreground">
                Cadastre, edite e gerencie os entregadores da sua empresa.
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
            {shown.map((d) =>
              editId === d.id ? (
                <li key={d.id} className="py-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <label className="flex-1 rounded-xl border border-primary/60 bg-input px-3 py-2">
                      <span className="block text-[11px] text-muted-foreground">Nome</span>
                      <input
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void saveEdit(d);
                        }}
                        className="w-full bg-transparent text-sm text-foreground outline-none"
                      />
                    </label>
                    <label className="flex-1 rounded-xl border border-primary/60 bg-input px-3 py-2">
                      <span className="block text-[11px] text-muted-foreground">Telefone</span>
                      <input
                        value={editPhone}
                        inputMode="tel"
                        onChange={(e) => setEditPhone(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void saveEdit(d);
                        }}
                        className="num w-full bg-transparent text-sm text-foreground outline-none"
                      />
                    </label>
                  </div>
                  {editPhone.replace(/\D/g, "") !== d.phone.replace(/\D/g, "") && (
                    <p className="mt-2 text-xs text-[#f7bd5a]">
                      O entregador vai abrir as rotas com o telefone novo. O antigo deixa de funcionar.
                    </p>
                  )}
                  <div className="mt-2 flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setEditId(null)} className="h-10 rounded-xl">
                      Cancelar
                    </Button>
                    <Button
                      onClick={() => void saveEdit(d)}
                      disabled={upsert.isPending}
                      className="h-10 rounded-xl font-bold"
                    >
                      {upsert.isPending ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="mr-1.5 h-4 w-4" />
                      )}
                      Salvar
                    </Button>
                  </div>
                </li>
              ) : (
                <li key={d.id} className="flex items-center gap-2 py-3 sm:gap-3">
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
                  <span className="w-14 shrink-0 text-center sm:w-16">
                    <span className="num block text-sm font-semibold text-foreground">{counts[d.id] ?? 0}</span>
                    <span className="block text-[11px] text-muted-foreground">entregas</span>
                  </span>
                  <button
                    onClick={() => startEdit(d)}
                    title="Editar nome e telefone"
                    aria-label={`Editar ${d.name}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => upsert.mutate({ ...d, active: !d.active })}
                    title={d.active ? "Desativar" : "Ativar"}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    {d.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Excluir entregador?")) remove.mutate(d.id);
                    }}
                    title="Excluir"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-destructive transition hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ),
            )}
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
