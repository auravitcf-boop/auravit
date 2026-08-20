import { useMemo, useState } from "react";
import { 
  CalendarDays, Check, Copy, Eye, EyeOff, Loader2, Plus, RefreshCw, Shield, Trash2, Truck, UserCog, X,
  CreditCard, QrCode, Receipt, Banknote, Landmark
} from "lucide-react";
import { toast } from "sonner";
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
  "h-10 w-full rounded-md border border-[#282D33] bg-[#121519] px-3 text-sm text-[#F1F3F5] outline-none focus:border-[#282D33]/50 transition-all duration-200 hover:bg-[#22262B] [&>option]:bg-[#22262B] [&>option]:text-white";

function extractAddress(notes?: string | null) {
  if (!notes) return "";
  const line = notes
    .split("\n")
    .find((l) => l.toLowerCase().replace(/ç/g, "c").startsWith("endereco:"));
  return line ? line.slice(line.indexOf(":") + 1).trim() : "";
}

/** Monta o endereço a partir da ficha do cliente (fallback quando o pedido não tem nota). */
function clientAddress(c?: { street?: string; number?: string; complement?: string; neighborhood?: string; city?: string; state?: string; cep?: string } | null) {
  if (!c) return "";
  const parts = [
    [c.street, c.number].filter(Boolean).join(", "),
    c.complement,
    c.neighborhood,
    [c.city, c.state].filter(Boolean).join("/"),
    c.cep ? `CEP ${c.cep}` : "",
  ].filter((p) => p && String(p).trim().length > 0);
  return parts.join(" - ");
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function RoutesTab() {
  const { data: routes = [], isLoading } = useRoutes();
  const { data: deliverers = [] } = useDeliverers();
  const { data: orders = [] } = useOrders();
  const { data: clients = [] } = useClients();
  const { save, remove, release, stopDone, updateSecurity } = useRouteMutations();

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


    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3 mb-1">
             <h2 className="font-display text-lg font-bold text-[#f1f3f5]">Logística & Entregas</h2>
             <DelivererManager deliverers={deliverers} />
          </div>
          <p className="text-sm text-muted-foreground">
            Gerencie e despache rotas de entrega para seus motoristas.
          </p>
        </div>
        <Button onClick={openNew} className="h-9 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-6 shadow-lg rounded-md transition-all">
          <Plus className="mr-1.5 h-4 w-4" /> Nova rota
        </Button>
      </div>

      {editing && (
        <div className="bg-[#1B1E22] border border-[#282D33] space-y-5 rounded-lg p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Entregador</Label>
              <select className={selectCls} value={delivererId} onChange={(e) => setDelivererId(e.target.value)}>
                <option value="">Selecione…</option>
                {activeDeliverers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <Label>Nome da rota</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rota Centro" />
            </div>
            <div>
              <Label>Data</Label>
              <Input type="date" value={routeDate} onChange={(e) => setRouteDate(e.target.value)} />
            </div>
          </div>

          <label className="flex w-fit cursor-pointer items-center gap-2 rounded-md border border-[#282D33] bg-[#121519] px-3 py-1.5 text-xs text-[#A7ADB5]">
            <input type="checkbox" checked={released} onChange={(e) => setReleased(e.target.checked)} />
            Liberar rota para o entregador
          </label>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold">Entregas da rota</h3>
              <Button size="sm" className="bg-[#121519] hover:bg-[#22262B] text-[#F1F3F5] border-[#282D33] rounded-md" variant="outline" onClick={addManualStop}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Entrega manual
              </Button>
            </div>

            <div className="space-y-3">
              {stops.map((s, i) => (
                <div key={i} className="rounded-md border border-[#282D33] bg-[#15171A] p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input value={s.clientName} onChange={(e) => patchStop(i, { clientName: e.target.value })} placeholder="Nome do cliente" />
                    <Input value={s.whatsapp} onChange={(e) => patchStop(i, { whatsapp: e.target.value })} placeholder="WhatsApp" />
                  </div>
                  <Input className="mt-2" value={s.address} onChange={(e) => patchStop(i, { address: e.target.value })} placeholder="Endereço completo" />
                  <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input type="number" step="0.01" value={s.amount}
                      onChange={(e) => patchStop(i, { amount: Number(e.target.value) })} placeholder="Valor a cobrar" />
                    <select className={selectCls} value={s.paymentMethod ?? ""}
                      onChange={(e) => patchStop(i, { paymentMethod: (e.target.value || null) as PaymentMethod | null })}>
                      <option value="">Forma de pagamento…</option>
                      <option value="pix">📱 Pix</option>
                      <option value="cartao">💳 Crédito</option>
                      <option value="débito">💳 Débito</option>
                      <option value="boleto">📄 Boleto</option>
                      <option value="transferencia">🏦 Transferência</option>
                    </select>
                    <Button variant="ghost" size="icon" onClick={() => removeStop(i)} aria-label="Remover entrega">
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
              {stops.length === 0 && (
                <p className="text-xs text-muted-foreground">Nenhuma entrega adicionada ainda.</p>
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-semibold">Adicionar a partir de pedidos</h3>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {candidateOrders.map((o) => (
                <button key={o.id} onClick={() => addOrderStop(o)}
                  className="flex w-full items-center justify-between gap-3 rounded-md border border-[#282D33] bg-[#121519] px-3 py-2 text-left text-xs transition hover:bg-[#22262B] text-[#A7ADB5]">
                  <span className="truncate">{o.clientName} · {new Date(o.createdAt).toLocaleDateString("pt-BR")}</span>
                  <span className="shrink-0 tabular-nums">{brl(o.total)}</span>
                </button>
              ))}
              {candidateOrders.length === 0 && <p className="text-xs text-muted-foreground">Nenhum pedido em aberto.</p>}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" className="rounded-md text-[#A7ADB5] hover:bg-[#282D33] hover:text-[#F1F3F5]" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={submit} disabled={save.isPending} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-md transition-all">
              {save.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
              Salvar rota
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid min-h-[30vh] place-items-center text-sm text-muted-foreground">Carregando rotas…</div>
      ) : routes.length === 0 ? (
        <div className="bg-[#1B1E22] border border-[#282D33] rounded-lg p-10 text-center">
          <Truck className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 font-display">Nenhuma rota criada</p>
          <p className="mt-1 text-sm text-muted-foreground">Crie a primeira rota e libere para o entregador.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {routes.map((r) => {
            const total = r.stops.reduce((s, x) => s + x.amount, 0);
            const open = expanded === r.id;
            return (
              <div key={r.id} className="bg-[#1B1E22] border border-[#282D33] rounded-lg p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-semibold">{r.name}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        r.released ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                        {r.released ? "Liberada" : "Bloqueada"}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5" /> {r.delivererName ?? "—"}</span>
                      <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}</span>
                      <span>{r.stops.length} entrega(s)</span>
                      <span className="tabular-nums">A cobrar: {brl(total)}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 rounded-md border border-[#282D33] bg-[#121519] p-1">
                      <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-[11px] text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5]" onClick={() => {
                        const url = `${window.location.origin}/rotas?id=${r.id}${r.secureToken ? `&token=${r.secureToken}` : ""}`;
                        navigator.clipboard.writeText(url);
                        toast.success("Link da rota copiado!");
                      }} title="Copiar link da rota">
                        <Copy className="mr-1.5 h-3.5 w-3.5" /> Link
                      </Button>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="ghost" className="h-8 w-8 rounded-md p-0 text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5]">
                            <Shield className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 rounded-md border border-[#282D33] bg-[#1B1E22] ">
                          <DropdownMenuLabel className="text-[11px] font-bold uppercase tracking-widest text-[#737A84] px-2 py-1.5">Segurança do Link</DropdownMenuLabel>
                          <DropdownMenuSeparator className="bg-[#282D33] mx-1" />
                          <DropdownMenuItem 
                            className="text-xs text-rose-400 focus:bg-[#22262B] focus:text-rose-300 rounded-md"
                            onClick={() => updateSecurity.mutate({ id: r.id, token: r.secureToken ?? crypto.randomUUID(), expiresAt: r.expiresAt ?? null })}
                          >
                            <RefreshCw className="mr-2 h-3.5 w-3.5" /> Atualizar Segurança
                          </DropdownMenuItem>
                          
                          <div className="px-2 py-2">
                            <Label className="mb-1.5 block text-[10px] font-bold uppercase text-[#737A84]">Expiração</Label>
                            <select 
                              className="h-8 w-full rounded-md border border-[#282D33] bg-[#121519]  px-2 text-[11px] outline-none transition-all hover:bg-[#22262B] text-[#F1F3F5]"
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
                    </div>

                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="rounded-md border border-[#282D33] bg-[#121519] text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5]"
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
                    <Button size="sm" variant="ghost" className="rounded-md border border-[#282D33] bg-[#121519] text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5]" onClick={() => openEdit(r.id)}>Editar</Button>
                    <Button size="sm" variant="ghost" className="rounded-md border border-[#282D33] bg-[#121519] text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5]" onClick={() => setExpanded(open ? null : r.id)}>
                      {open ? "Ocultar" : "Ver entregas"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => {
                      if (confirm("Excluir esta rota?")) remove.mutate(r.id);
                    }} aria-label="Excluir rota">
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
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 rounded-md border border-[#282D33] bg-[#121519] text-[11px] font-bold uppercase tracking-wider text-[#A7ADB5] hover:bg-[#22262B] hover:text-[#F1F3F5]">
          <UserCog className="h-3.5 w-3.5" /> Gestão de Entregadores
        </Button>
      </DialogTrigger>
      <DialogContent className="admin-shell-content max-w-md overflow-hidden border border-[#282D33] bg-[#15171A] p-0 shadow-2xl">
        <DialogHeader className="border-b border-[#282D33] bg-[#1B1E22]/50 p-6">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserCog className="h-5 w-5" />
            </div>
            Gestão de Entregadores
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 px-6 py-6">
          {/* Formulário de Cadastro */}
          <div className="space-y-4 rounded-xl border border-[#282D33] bg-[#1B1E22]/30 p-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-[#737A84]">Nome</Label>
                <Input 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  className="h-10 bg-[#121519] border-[#282D33] text-white focus:border-[#3B82F6] rounded-lg transition-all" 
                  placeholder="Ex: João" 
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-[#737A84]">Telefone</Label>
                <Input 
                  value={phone} 
                  onChange={(e) => setPhone(e.target.value)} 
                  className="h-10 bg-[#121519] border-[#282D33] text-white focus:border-[#3B82F6] rounded-lg transition-all" 
                  placeholder="22999..." 
                />
              </div>
            </div>
            <Button 
              onClick={submit} 
              className="w-full h-10 bg-primary hover:bg-primary/90 text-white font-bold rounded-lg shadow-lg shadow-primary/20 transition-all active:scale-[0.98]" 
              disabled={upsert.isPending}
            >
              {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Cadastrar Entregador
            </Button>
          </div>

          {/* Lista de Entregadores */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold uppercase tracking-wider text-[#737A84]">Entregadores Ativos</Label>
              <span className="text-[10px] font-bold text-[#A7ADB5] bg-[#1B1E22] px-2 py-0.5 rounded-full border border-[#282D33]">
                {deliverers.length} total
              </span>
            </div>
            
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#282D33]">
              {deliverers.map((d) => (
                <div 
                  key={d.id} 
                  className="group flex items-center justify-between rounded-xl border border-[#282D33] bg-[#1B1E22]/30 p-3 transition-all hover:bg-[#1B1E22]/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-bold text-white transition-colors group-hover:text-primary">{d.name}</div>
                      {!d.active && (
                        <span className="text-[8px] font-black uppercase tracking-tighter bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded border border-rose-500/30">Inativo</span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#A7ADB5] mt-0.5 font-medium">{d.phone}</div>
                  </div>
                  
                  <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="icon"
                      variant="ghost"
                      className={`h-8 w-8 rounded-lg transition-colors ${d.active ? 'text-emerald-400 hover:bg-emerald-500/10' : 'text-rose-400 hover:bg-rose-500/10'}`}
                      onClick={() => upsert.mutate({ ...d, active: !d.active })}
                      title={d.active ? "Desativar" : "Ativar"}
                    >
                      {d.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-500/10 hover:text-rose-400"
                      onClick={() => { if (confirm("Excluir entregador?")) remove.mutate(d.id); }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {deliverers.length === 0 && (
                <div className="py-10 text-center rounded-xl border border-dashed border-[#282D33] bg-[#1B1E22]/20">
                  <UserCog className="h-8 w-8 text-[#A7ADB5]/20 mx-auto mb-2" />
                  <p className="text-[11px] font-medium text-[#737A84]">Nenhum entregador cadastrado.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-[#282D33] bg-[#1B1E22]/50 p-6">
          <Button 
            variant="ghost" 
            onClick={() => setOpen(false)} 
            className="w-full h-11 text-[#A7ADB5] hover:bg-[#22262B] hover:text-white rounded-xl border border-[#282D33]"
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

