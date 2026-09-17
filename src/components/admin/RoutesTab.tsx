import { useMemo, useState } from "react";
import { 
  Archive, ArchiveRestore, CalendarDays, Check, Copy, Eye, EyeOff, Loader2, Plus, RefreshCw, Shield, Trash2, Truck, UserCog, X, Play, Route as RouteIcon, CircleCheck,
  CreditCard, QrCode, Receipt, Banknote, Landmark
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";


import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl, digitsOnly } from "@/utils/format";
import { PAYMENT_LABELS, type Order, type PaymentMethod } from "@/types";
import { useDeliverers, useDelivererMutations, useOrders, useClients } from "@/hooks/useDb";
import { useRoutes, useRouteMutations } from "@/hooks/useRoutes";
import { useQuery } from "@tanstack/react-query";
import { listProfiles, type StopInput } from "@/services/routes";
import { StopCard } from "@/components/routes/StopCard";


const selectCls =
  "h-10 w-full rounded-lg border border-border/50 bg-muted/20 px-3 text-sm text-foreground outline-none focus:ring-1 focus:ring-primary/20 transition-all duration-200 hover:bg-muted/30 [&>option]:bg-popover [&>option]:text-foreground";


function extractAddress(notes?: string | null) {
  if (!notes) return "";
  const line = notes
    .split("\n")
    .find((l) => l.toLowerCase().replace(/ç/g, "c").startsWith("endereco:"));
  return line ? line.slice(line.indexOf(":") + 1).trim() : "";
}

/** Monta o endereço a partir da ficha do cliente (fallback quando o pedido não tem nota). */
function clientAddress(c?: { street?: string; number?: string; complement?: string; reference?: string; neighborhood?: string; city?: string; state?: string; cep?: string } | null) {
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
  const todayRoutes = useMemo(() => routes.filter((r) => r.routeDate === today() && r.status !== "archived"), [routes]);
  const todaySummary = useMemo(() => ({
    waiting: todayRoutes.filter((r) => !r.startedAt && r.status !== "completed").length,
    active: todayRoutes.filter((r) => !!r.startedAt && r.status !== "completed").length,
    completed: todayRoutes.filter((r) => r.status === "completed").length,
  }), [todayRoutes]);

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
    setStops(r.stops.map((s) => ({
      orderId: s.orderId, clientName: s.clientName, whatsapp: s.whatsapp, address: s.address,
      amount: s.amount, paymentMethod: s.paymentMethod, position: s.position, done: s.done, notes: s.notes,
    })));
  };

  const addOrderStop = (o: Order) => {
    if (stops.some((s) => s.orderId === o.id)) return;
    setStops((prev) => [...prev, {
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
      position: prev.length,
      done: false,
      notes: "",
    }]);
  };

  const addManualStop = () => {
    setStops((prev) => [...prev, {
      orderId: null, clientName: "", whatsapp: "", address: "", amount: 0,
      paymentMethod: null, position: prev.length, done: false, notes: "",
    }]);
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
    () => orders.filter((o) => o.status !== "cancelled" && o.status !== "delivered").slice(0, 60),
    [orders],
  );

  return (


    <div className="space-y-8">
      <section className="space-y-4" aria-labelledby="today-operation-title">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Operação do dia</p>
          <h2 id="today-operation-title" className="mt-1 font-display text-xl font-bold text-foreground">Rotas de hoje</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Aguardando início", value: todaySummary.waiting, icon: Play, tone: "text-amber-400 bg-amber-500/10" },
            { label: "Em andamento", value: todaySummary.active, icon: RouteIcon, tone: "text-primary bg-primary/10" },
            { label: "Concluídas", value: todaySummary.completed, icon: CircleCheck, tone: "text-emerald-400 bg-emerald-500/10" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-4 rounded-lg border border-border/50 bg-card p-4">
              <div className={cn("grid h-10 w-10 place-items-center rounded-lg", item.tone)}><item.icon className="h-5 w-5" /></div>
              <div><div className="num text-2xl font-bold text-foreground">{item.value}</div><div className="text-xs text-muted-foreground">{item.label}</div></div>
            </div>
          ))}
        </div>
        {todayRoutes.length > 0 ? (
          <div className="divide-y divide-border/40 overflow-hidden rounded-lg border border-border/50 bg-card">
            {todayRoutes.map((route) => {
              const done = route.stops.filter((stop) => stop.done).length;
              const total = route.stops.reduce((sum, stop) => sum + stop.amount, 0);
              const state = route.status === "completed" ? "Concluída" : route.startedAt ? "Em andamento" : "Aguardando início";
              return (
                <div key={route.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><span className="truncate font-semibold text-foreground">{route.name}</span><span className="rounded-md bg-muted/40 px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">{state}</span></div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>{route.delivererName ?? "Sem entregador"}</span><span>{done}/{route.stops.length} entregas</span><span>{brl(total)}</span></div>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={() => setExpanded(expanded === route.id ? null : route.id)} className="w-full sm:w-auto">{expanded === route.id ? "Ocultar entregas" : "Ver entregas"}</Button>
                  {expanded === route.id && <div className="space-y-3 border-t border-border/40 pt-4 sm:col-span-2">{route.stops.map((stop, index) => <StopCard key={stop.id} index={index} clientName={stop.clientName} whatsapp={stop.whatsapp} address={stop.address} amount={stop.amount} paymentMethod={stop.paymentMethod} installments={stop.installments ?? undefined} done={stop.done} onToggleDone={() => stopDone.mutate({ id: stop.id, done: !stop.done })} />)}</div>}
                </div>
              );
            })}
          </div>
        ) : <div className="rounded-lg border border-dashed border-border/60 bg-card/40 px-5 py-8 text-center text-sm text-muted-foreground">Nenhuma rota programada para hoje.</div>}
      </section>

      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
             <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Logística & Entregas</h2>
             <DelivererManager deliverers={deliverers} />
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Gerencie e despache rotas de entrega para seus motoristas.
          </p>
        </div>
        <Button onClick={openNew} className="h-11 w-full sm:h-10 sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 shadow-lg shadow-primary/20 rounded-xl transition-all border-none">
          <Plus className="mr-2 h-4 w-4" /> Nova rota
        </Button>
      </div>

      {editing && (
        <div className="bg-card/50 backdrop-blur-xl border border-border/40 space-y-8 rounded-2xl p-5 sm:p-8 shadow-2xl animate-in fade-in zoom-in-95 duration-300">
          <div className="flex items-center justify-between border-b border-border/40 pb-6">
            <h3 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Truck className="h-5 w-5" />
              </div>
              Configuração da Rota
            </h3>
            <Button variant="ghost" size="icon" onClick={() => setEditing(null)} className="rounded-xl hover:bg-muted/50">
              <X className="h-5 w-5" />
            </Button>
          </div>

          <div className="grid gap-5 sm:gap-8 md:grid-cols-3">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Entregador Responsável</Label>
              <select className={cn(selectCls, "h-12 bg-card border-border/60 rounded-xl font-bold shadow-sm transition-all focus:ring-2 focus:ring-primary/20")} value={delivererId} onChange={(e) => setDelivererId(e.target.value)}>
                <option value="">Selecione…</option>
                {activeDeliverers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Nome da Rota</Label>
              <Input className="h-12 bg-card border-border/60 rounded-xl font-bold shadow-sm transition-all focus:ring-2 focus:ring-primary/20" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Rota Sul - Manhã" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Data Prevista</Label>
              <Input className="h-12 bg-card border-border/60 rounded-xl font-bold shadow-sm transition-all focus:ring-2 focus:ring-primary/20" type="date" value={routeDate} onChange={(e) => setRouteDate(e.target.value)} />
            </div>
          </div>

          <div className="group relative overflow-hidden rounded-xl border border-border/40 bg-card p-5 flex items-center justify-between transition-all hover:border-primary/20">
            <div className="flex items-center gap-4">
              <div className={cn(
                "h-10 w-10 rounded-xl flex items-center justify-center transition-all",
                released ? "bg-emerald-500/10 text-emerald-500" : "bg-muted/30 text-muted-foreground/40"
              )}>
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <span className="text-sm font-bold text-foreground block">Liberar Rota</span>
                <p className="text-[10px] font-medium text-muted-foreground/60">Disponibilizar acesso imediato para o entregador</p>
              </div>
            </div>
            <Switch checked={released} onCheckedChange={setReleased} />
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-border/40 pb-4">
              <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Entregas da Rota</h3>
              <Button size="sm" className="h-9 px-4 bg-primary/10 hover:bg-primary/20 text-primary border-primary/20 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all" variant="outline" onClick={addManualStop}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Entrega Manual
              </Button>
            </div>

            <div className="space-y-4">
              {stops.map((s, i) => (
                <div key={i} className="group relative overflow-hidden rounded-2xl border border-border/40 bg-muted/5 p-6 transition-all hover:border-border hover:shadow-md animate-in fade-in slide-in-from-right-4 duration-300">
                  <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">Cliente</Label>
                      <Input className="h-11 bg-card border-border/60 rounded-xl text-sm font-bold transition-all focus:ring-2 focus:ring-primary/20" value={s.clientName} onChange={(e) => patchStop(i, { clientName: e.target.value })} placeholder="Nome do cliente" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">WhatsApp</Label>
                      <Input className="h-11 bg-card border-border/60 rounded-xl text-sm font-bold transition-all focus:ring-2 focus:ring-primary/20" value={s.whatsapp} onChange={(e) => patchStop(i, { whatsapp: e.target.value })} placeholder="WhatsApp" />
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    <Label className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">Endereço de Entrega</Label>
                    <Input className="h-11 bg-card border-border/60 rounded-xl text-sm font-bold transition-all focus:ring-2 focus:ring-primary/20" value={s.address} onChange={(e) => patchStop(i, { address: e.target.value })} placeholder="Endereço completo" />
                  </div>
                  <div className="mt-4 grid gap-4 sm:gap-6 md:grid-cols-3 items-end">
                    <div className="space-y-2">
                      <Label className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">Valor (R$)</Label>
                      <Input className="h-11 bg-card border-border/60 rounded-xl text-sm font-bold transition-all focus:ring-2 focus:ring-primary/20 num" type="number" step="0.01" value={s.amount}
                        onChange={(e) => patchStop(i, { amount: Number(e.target.value) })} placeholder="0,00" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">Pagamento</Label>
                      <select className={cn(selectCls, "h-11 bg-card border-border/60 rounded-xl font-bold transition-all focus:ring-2 focus:ring-primary/20")} value={s.paymentMethod ?? ""}
                        onChange={(e) => patchStop(i, { paymentMethod: (e.target.value || null) as PaymentMethod | null })}>
                        <option value="">Forma de pagamento…</option>
                        <option value="pix">📱 Pix</option>
                        <option value="cartao">💳 Crédito</option>
                      </select>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => removeStop(i)} className="h-11 w-full md:w-11 rounded-xl text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-all border border-transparent hover:border-destructive/20">
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              ))}
              {stops.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 rounded-2xl border border-dashed border-border/40 bg-muted/5">
                  <Truck className="h-10 w-10 text-muted-foreground/20 mb-3" />
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40">Nenhuma entrega adicionada</p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6 pt-4 border-t border-border/20">
            <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              Importar Pedidos em Aberto
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
              {candidateOrders.map((o) => (
                <button key={o.id} onClick={() => addOrderStop(o)}
                  className="group flex flex-col items-start gap-2 rounded-xl border border-border/40 bg-card p-4 text-left transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-md">
                  <div className="w-full flex justify-between items-start">
                    <span className="text-[11px] font-bold text-foreground tracking-tight truncate max-w-[120px]">{o.clientName}</span>
                    <span className="num text-[11px] font-bold text-primary">{brl(o.total)}</span>
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40 group-hover:text-muted-foreground/60 transition-colors">
                    {new Date(o.createdAt).toLocaleDateString("pt-BR")}
                  </div>
                </button>
              ))}
              {candidateOrders.length === 0 && (
                <div className="col-span-full py-6 text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40">
                  Nenhum pedido disponível
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-6 border-t border-border/40 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-6 sm:pt-8">
            <Button variant="ghost" onClick={() => setEditing(null)} className="h-11 px-8 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:bg-muted/50 rounded-xl transition-all">
              Descartar
            </Button>
            <Button onClick={submit} disabled={save.isPending} className="h-11 px-12 bg-primary hover:bg-primary/90 text-white font-bold text-[10px] uppercase tracking-[0.2em] rounded-xl shadow-xl shadow-primary/20 transition-all active:scale-95 border-none">
              {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
              {editing?.id ? "Salvar Alterações" : "Finalizar Rota"}
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid min-h-[30vh] place-items-center text-sm text-muted-foreground">Carregando rotas…</div>
      ) : activeRoutes.length === 0 && archivedRoutes.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-10 text-center">
          <Truck className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 font-display text-foreground">Nenhuma rota criada</p>
          <p className="mt-1 text-sm text-muted-foreground">Crie a primeira rota e libere para o entregador.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeRoutes.map((r) => {
            const total = r.stops.reduce((s, x) => s + x.amount, 0);
            const open = expanded === r.id;
            const finished = r.status === "completed";
            return (
              <div key={r.id} className="bg-card border border-border/50 rounded-lg p-5 shadow-sm transition-all hover:border-primary/20">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-semibold text-foreground">{r.name}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        finished
                          ? "bg-emerald-500/15 text-emerald-400"
                          : r.released
                            ? "bg-primary/10 text-primary"
                            : "bg-amber-500/10 text-amber-400"}`}>
                        {finished ? "Finalizada" : r.released ? "Liberada" : "Bloqueada"}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5" /> {r.delivererName ?? "—"}</span>
                      <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}</span>
                      <span>{r.stops.length} entrega(s)</span>
                      <span className="tabular-nums">A cobrar: {brl(total)}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 rounded-md border border-border/60 bg-muted/10 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                      onClick={() => {
                        const url = `${window.location.origin}/rotas?id=${r.id}${r.secureToken ? `&token=${r.secureToken}` : ""}`;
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
                          className="h-8 w-8 rounded-md border border-border/60 bg-muted/10 p-0 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <Shield className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56 rounded-md border border-border bg-popover">
                        <DropdownMenuLabel className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Segurança do Link</DropdownMenuLabel>
                        <DropdownMenuSeparator className="mx-1 bg-border" />
                        <DropdownMenuItem
                          className="rounded-md text-xs text-rose-400 focus:bg-accent focus:text-rose-300"
                          onClick={() => updateSecurity.mutate({ id: r.id, token: r.secureToken ?? crypto.randomUUID(), expiresAt: r.expiresAt ?? null })}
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
                              updateSecurity.mutate({ id: r.id, token: r.secureToken ?? crypto.randomUUID(), expiresAt: val ? new Date(val).toISOString() : null });
                            }}
                          >
                            <option value="">Sem expiração</option>
                            {[1, 6, 12, 24, 48].map(h => {
                              const d = new Date();
                              d.setHours(d.getHours() + h);
                              return <option key={h} value={d.toISOString().slice(0, 16)}>Em {h}h</option>;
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
                      className="h-8 rounded-md border border-border/60 bg-muted/10 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                      onClick={() => {
                        release.mutate({ id: r.id, released: !r.released });
                      }}
                    >
                      {release.isPending ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : r.released ? (
                        <><EyeOff className="mr-1.5 h-3.5 w-3.5" /> Bloquear</>
                      ) : (
                        <><Eye className="mr-1.5 h-3.5 w-3.5" /> Liberar</>
                      )}
                    </Button>
                    {finished && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-[11px] text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300"
                        onClick={() => archive.mutate({ id: r.id, archived: true })}
                      >
                        <Archive className="mr-1.5 h-3.5 w-3.5" /> Arquivar
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="h-8 rounded-md border border-border/60 bg-muted/10 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => openEdit(r.id)}>Editar</Button>
                    <Button size="sm" variant="ghost" className="h-8 rounded-md border border-border/60 bg-muted/10 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => setExpanded(open ? null : r.id)}>
                      {open ? "Ocultar" : "Ver entregas"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 rounded-md border border-border/60 bg-muted/10 p-0 text-muted-foreground hover:bg-accent hover:text-foreground"
                      onClick={() => {
                        if (confirm("Excluir esta rota?")) remove.mutate(r.id);
                      }}
                      aria-label="Excluir rota"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                {open && (
                  <div className="mt-4 space-y-3">
                    {r.stops.map((s, i) => (
                      <StopCard key={s.id} index={i} clientName={s.clientName} whatsapp={s.whatsapp}
                        address={s.address} amount={s.amount} paymentMethod={s.paymentMethod} done={s.done}
                        onToggleDone={() => stopDone.mutate({ id: s.id, done: !s.done })} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {archivedRoutes.length > 0 && (
        <div className="rounded-lg border border-border/50 bg-card/60">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left"
          >
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              <Archive className="h-3.5 w-3.5" /> Arquivadas ({archivedRoutes.length})
            </span>
            <span className="text-[11px] text-muted-foreground">{showArchived ? "Ocultar" : "Mostrar"}</span>
          </button>
          {showArchived && (
            <div className="space-y-2 border-t border-border/50 p-4">
              {archivedRoutes.map((r) => {
                const total = r.stops.reduce((s, x) => s + x.amount, 0);
                return (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border/40 bg-muted/10 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">{r.name}</span>
                        <span className="rounded-md bg-muted/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Arquivada</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5" /> {r.delivererName ?? "—"}</span>
                        <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}</span>
                        <span>{r.stops.length} entrega(s)</span>
                        <span className="tabular-nums">Total: {brl(total)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 rounded-md border border-border/60 bg-muted/10 px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={() => archive.mutate({ id: r.id, archived: false })}
                      >
                        <ArchiveRestore className="mr-1.5 h-3.5 w-3.5" /> Desarquivar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 rounded-md border border-border/60 bg-muted/10 p-0 text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={() => { if (confirm("Excluir esta rota?")) remove.mutate(r.id); }}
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


function DelivererManager({ deliverers }: { deliverers: { id: string; name: string; phone: string; active: boolean }[] }) {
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

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 rounded-md border border-border bg-input text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-accent hover:text-foreground">
          <UserCog className="h-3.5 w-3.5" /> Gestão de Entregadores
        </Button>
      </DialogTrigger>
      <DialogContent className="admin-shell-content max-w-md overflow-hidden border border-border bg-card p-0 shadow-2xl rounded-2xl">
        <DialogHeader className="border-b border-border/40 bg-card/50 backdrop-blur-xl p-6">
          <DialogTitle className="flex items-center gap-3 text-xl font-bold tracking-tight text-foreground">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UserCog className="h-5 w-5" />
            </div>
            Gestão de Entregadores
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-8 px-6 py-6">
          {/* Formulário de Cadastro */}
          <div className="space-y-5 rounded-2xl border border-border/40 bg-muted/5 p-6 shadow-inner">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Nome</Label>
                <Input 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  className="h-11 bg-card border-border/60 text-sm font-bold rounded-xl focus:ring-2 focus:ring-primary/20 transition-all shadow-sm" 
                  placeholder="Ex: João" 
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Telefone</Label>
                <Input 
                  value={phone} 
                  onChange={(e) => setPhone(e.target.value)} 
                  className="h-11 bg-card border-border/60 text-sm font-bold rounded-xl focus:ring-2 focus:ring-primary/20 transition-all shadow-sm" 
                  placeholder="22999..." 
                />
              </div>
            </div>
            <Button 
              onClick={submit} 
              className="w-full h-11 bg-primary hover:bg-primary/90 text-white font-bold text-[10px] uppercase tracking-[0.2em] rounded-xl shadow-xl shadow-primary/20 transition-all active:scale-95 border-none" 
              disabled={upsert.isPending}
            >
              {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Cadastrar Entregador
            </Button>
          </div>

          {/* Lista de Entregadores */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border/40 pb-2">
              <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Entregadores Ativos</Label>
              <span className="text-[10px] font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/20">
                {deliverers.length} total
              </span>
            </div>
            
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1 custom-scrollbar">
              {deliverers.map((d) => (
                <div 
                  key={d.id} 
                  className="group flex items-center justify-between rounded-xl border border-border/40 bg-muted/5 p-4 transition-all hover:bg-card hover:shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-bold text-foreground transition-colors group-hover:text-primary">{d.name}</div>
                      {!d.active && (
                        <span className="text-[8px] font-black uppercase tracking-tighter bg-rose-500/10 text-rose-500 px-1.5 py-0.5 rounded border border-rose-500/20">Inativo</span>
                      )}
                    </div>
                    <div className="text-[10px] font-bold text-muted-foreground/40 mt-0.5 tracking-tight">{d.phone}</div>
                  </div>
                  
                  <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="icon"
                      variant="ghost"
                      className={`h-9 w-9 rounded-xl transition-all ${d.active ? 'text-emerald-500 hover:bg-emerald-500/10' : 'text-rose-500 hover:bg-rose-500/10'}`}
                      onClick={() => upsert.mutate({ ...d, active: !d.active })}
                      title={d.active ? "Desativar" : "Ativar"}
                    >
                      {d.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9 rounded-xl text-muted-foreground/40 hover:text-rose-500 hover:bg-rose-500/10 transition-all"
                      onClick={() => { if (confirm("Excluir entregador?")) remove.mutate(d.id); }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {deliverers.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 rounded-2xl border border-dashed border-border/40 bg-muted/5">
                  <UserCog className="h-8 w-8 text-muted-foreground/20 mb-2" />
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40">Nenhum entregador cadastrado</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-border/40 bg-muted/5 p-6">
          <Button 
            variant="ghost" 
            onClick={() => setOpen(false)} 
            className="w-full h-11 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:bg-muted/50 rounded-xl transition-all"
          >
            Fechar Painel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

