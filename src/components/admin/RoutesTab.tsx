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
import { brl } from "@/utils/format";
import { PAYMENT_LABELS, type Order, type PaymentMethod } from "@/types";
import { useDeliverers, useDelivererMutations, useOrders } from "@/hooks/useDb";
import { useRoutes, useRouteMutations } from "@/hooks/useRoutes";
import { useQuery } from "@tanstack/react-query";
import { listProfiles, type StopInput } from "@/services/routes";
import { StopCard } from "@/components/routes/StopCard";
import { MockRoutesTab } from "./MockRoutesTab";

const selectCls =
  "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] backdrop-blur-md px-3 text-sm text-foreground outline-none focus:border-white/25 transition-all duration-200 hover:bg-white/[0.05] [&>option]:bg-[#1B1E22] [&>option]:text-white";

function extractAddress(notes?: string | null) {
  if (!notes) return "";
  const line = notes.split("\n").find((l) => l.toLowerCase().startsWith("endereço:"));
  return line ? line.slice(line.indexOf(":") + 1).trim() : "";
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function RoutesTab() {
  const { data: routes = [], isLoading } = useRoutes();
  const { data: deliverers = [] } = useDeliverers();
  const { data: orders = [] } = useOrders();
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
      address: extractAddress(o.notes),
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

  const isDemo = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "true";

  if (isDemo) {
    return (
      <div className="space-y-6">
        <div className="flex justify-end">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete("demo");
              window.history.pushState(null, "", url.toString());
              window.location.reload();
            }}
          >
            Sair da Rota de Demonstração
          </Button>
        </div>
        <MockRoutesTab />
      </div>
    );
  }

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
          <button 
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set("demo", "true");
              window.history.pushState(null, "", url.toString());
              window.location.reload();
            }}
            className="w-fit rounded-lg bg-primary/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-primary border border-primary/20 hover:bg-primary/20 transition-all flex items-center gap-2"
          >
            <Truck className="h-3 w-3" />
            Ativar Rota de Demonstração (DEMO)
          </button>
        </div>
        <Button onClick={openNew} className="gradient-brand text-primary-foreground">
          <Plus className="mr-1.5 h-4 w-4" /> Nova rota
        </Button>
      </div>

      {editing && (
        <div className="glass-panel space-y-5 rounded-3xl p-5">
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

          <label className="flex w-fit cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs">
            <input type="checkbox" checked={released} onChange={(e) => setReleased(e.target.checked)} />
            Liberar rota para o entregador
          </label>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold">Entregas da rota</h3>
              <Button size="sm" variant="outline" onClick={addManualStop}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Entrega manual
              </Button>
            </div>

            <div className="space-y-3">
              {stops.map((s, i) => (
                <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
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
                      <option value="dinheiro">💵 Dinheiro</option>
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
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs transition hover:bg-white/[0.07]">
                  <span className="truncate">{o.clientName} · {new Date(o.createdAt).toLocaleDateString("pt-BR")}</span>
                  <span className="shrink-0 tabular-nums">{brl(o.total)}</span>
                </button>
              ))}
              {candidateOrders.length === 0 && <p className="text-xs text-muted-foreground">Nenhum pedido em aberto.</p>}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={submit} disabled={save.isPending} className="gradient-brand text-primary-foreground">
              {save.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
              Salvar rota
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid min-h-[30vh] place-items-center text-sm text-muted-foreground">Carregando rotas…</div>
      ) : routes.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center">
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
              <div key={r.id} className="glass-panel rounded-3xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-semibold">{r.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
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
                    <div className="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-1">
                      <Button size="sm" variant="ghost" className="h-8 rounded-xl px-2.5 text-[11px]" onClick={() => {
                        const url = `${window.location.origin}/rotas?id=${r.id}${r.secureToken ? `&token=${r.secureToken}` : ""}`;
                        navigator.clipboard.writeText(url);
                        toast.success("Link da rota copiado!");
                      }} title="Copiar link da rota">
                        <Copy className="mr-1.5 h-3.5 w-3.5" /> Link
                      </Button>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="ghost" className="h-8 w-8 rounded-xl p-0">
                            <Shield className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 rounded-2xl border-white/10 bg-[#1B1E22] backdrop-blur-xl">
                          <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Segurança do Link</DropdownMenuLabel>
                          <DropdownMenuSeparator className="bg-white/10" />
                          <DropdownMenuItem 
                            className="text-xs text-rose-400 focus:bg-rose-500/10 focus:text-rose-300"
                            onClick={() => updateSecurity.mutate({ id: r.id, token: r.secureToken ?? crypto.randomUUID(), expiresAt: r.expiresAt ?? null })}
                          >
                            <RefreshCw className="mr-2 h-3.5 w-3.5" /> Atualizar Segurança
                          </DropdownMenuItem>
                          
                          <div className="px-2 py-2">
                            <Label className="mb-1.5 block text-[10px] uppercase text-white/40">Expiração</Label>
                            <select 
                              className="h-8 w-full rounded-lg border border-white/10 bg-white/5 backdrop-blur-md px-2 text-[11px] outline-none transition-all hover:bg-white/10"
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
                      variant="outline" 
                      disabled={release.isPending}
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
                    <Button size="sm" variant="outline" onClick={() => openEdit(r.id)}>Editar</Button>
                    <Button size="sm" variant="outline" onClick={() => setExpanded(open ? null : r.id)}>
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

      <DelivererAccounts />
    </div>
  );
}

function DelivererAccounts() {
  const { data: deliverers = [] } = useDeliverers();
  const { upsert } = useDelivererMutations();
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: listProfiles, staleTime: 60_000 });

  return (
    <div className="glass-panel rounded-3xl p-5">
      <div className="flex items-center gap-2">
        <UserCog className="h-4 w-4 text-primary" />
        <h3 className="font-display text-sm font-semibold">Acesso dos entregadores</h3>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Vincule cada entregador a uma conta de login. Ele verá apenas as rotas liberadas para ele em <code>/rotas</code>.
      </p>
      <div className="mt-4 space-y-2">
        {deliverers.map((d) => (
          <div key={d.id} className="grid items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3 sm:grid-cols-[1fr_1fr]">
            <span className="truncate text-sm font-medium">{d.name}</span>
            <select className={selectCls} value={d.userId ?? ""}
              onChange={(e) => upsert.mutate({ id: d.id, name: d.name, phone: d.phone, active: d.active, userId: e.target.value || null })}>
              <option value="">Sem conta vinculada</option>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.email || p.name || p.id}</option>)}
            </select>
          </div>
        ))}
        {deliverers.length === 0 && <p className="text-xs text-muted-foreground">Cadastre entregadores em Operação do Dia.</p>}
      </div>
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
        <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-full border-white/10 bg-white/5 text-[11px] font-bold uppercase tracking-wider text-[#A1A7AE] hover:bg-white/10 hover:text-white">
          <UserCog className="h-3.5 w-3.5" /> Acesso dos Entregadores
        </Button>
      </DialogTrigger>
      <DialogContent className="border-white/10 bg-[#1B1E22] text-[#F1F3F5] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Gestão de Entregadores</DialogTitle>
        </DialogHeader>
        <div className="space-y-6 py-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="bg-[#15171A] border-white/10" placeholder="Ex: João" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Telefone/WhatsApp</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="bg-[#15171A] border-white/10" placeholder="22999..." />
            </div>
          </div>
          <Button onClick={submit} className="w-full gradient-brand text-white font-bold" disabled={upsert.isPending}>
            {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            Cadastrar Entregador
          </Button>

          <div className="space-y-3">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Entregadores Ativos</Label>
            <div className="max-h-48 space-y-2 overflow-y-auto pr-1 custom-scrollbar">
              {deliverers.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] p-3 transition-colors hover:bg-white/[0.04]">
                  <div>
                    <div className="text-sm font-bold">{d.name}</div>
                    <div className="text-[10px] text-[#8b9198]">{d.phone}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-[#8b9198] hover:text-white"
                      onClick={() => upsert.mutate({ ...d, active: !d.active })}
                    >
                      {d.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-rose-400 hover:bg-rose-500/10 hover:text-rose-400"
                      onClick={() => { if (confirm("Excluir entregador?")) remove.mutate(d.id); }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {deliverers.length === 0 && (
                <div className="py-8 text-center text-xs text-[#737980] border border-dashed border-white/10 rounded-xl">
                  Nenhum entregador cadastrado.
                </div>
              )}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} className="text-[#A1A7AE]">Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

