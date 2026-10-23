import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useMemo, useState } from "react";
import { History, Pencil, Plus, Search, Trash2, UserPlus, Check, MapPin, Building, Mail, Phone, User, MoreVertical, Users, ShoppingCart, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="border-b border-border/40 pb-4">
        <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted-foreground/60">{description}</p>}
      </div>
      <div className="space-y-5">
        {children}
      </div>
    </div>
  );
}

import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { brl, digitsOnly, maskPhone } from "@/utils/format";
import type { Client } from "@/types";
import { ClientHistoryDialog } from "./ClientHistoryDialog";
import { useClients, useClientMutations, useDuplicateIgnores, useOrders } from "@/hooks/useDb";
import { DuplicateClientsDialog, findDuplicateGroups } from "./DuplicateClientsDialog";
import { AlertTriangle } from "lucide-react";
import { GoogleContactButton } from "./GoogleContactButton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, Pencil as PencilIcon } from "lucide-react";


const schema = z.object({
  name: z.string().trim().min(2, "Nome muito curto").max(80),
  whatsapp: z.string().refine((v) => digitsOnly(v).length >= 10, "WhatsApp inválido"),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  cpf: z.string().optional().or(z.literal("")),
  cep: z.string().optional().or(z.literal("")),
  street: z.string().optional().or(z.literal("")),
  number: z.string().optional().or(z.literal("")),
  complement: z.string().optional().or(z.literal("")),
  reference: z.string().optional().or(z.literal("")),
  neighborhood: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  state: z.string().optional().or(z.literal("")),
});


export function ClientsTab() {
  const qc = useQueryClient();
  const { data: clients = [] } = useClients();
  const { upsert, remove } = useClientMutations();
  const { data: ignoredDups = [] } = useDuplicateIgnores();
  const dupGroups = useMemo(() => findDuplicateGroups(clients, ignoredDups), [clients, ignoredDups]);
  const [dupOpen, setDupOpen] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [toDelete, setToDelete] = useState<Client | null>(null);
  const [historyOf, setHistoryOf] = useState<Client | null>(null);
  const [form, setForm] = useState({ 
    name: "", 
    whatsapp: "",
    email: "",
    cpf: "",
    cep: "",
    street: "",
    number: "",
    complement: "",
    reference: "",
    neighborhood: "",
    city: "",
    state: ""
  });


  const filtered = useMemo(() => {
    if (!q.trim()) return clients;
    const term = q.trim().toLowerCase();
    const termDigits = digitsOnly(term);
    return clients.filter((c) => {
      const hay = `${c.name} ${c.whatsapp} ${(c as any).city || ""}`.toLowerCase();
      const phoneDigits = digitsOnly(c.whatsapp || "");
      return hay.includes(term) || (termDigits.length > 0 && phoneDigits.includes(termDigits));
    });
  }, [clients, q]);

  const { data: orders = [] } = useOrders();
  const [filter, setFilter] = useState<"all" | "with" | "without">("all");
  const stats = useMemo(() => {
    const byPhone = new Map(clients.map((c) => [digitsOnly(c.whatsapp || "").slice(-9), c.id]));
    const m = new Map<string, { count: number; total: number; last: number }>();
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      const id = o.clientId ?? byPhone.get(digitsOnly(o.clientPhone || "").slice(-9));
      if (!id) continue;
      const s = m.get(id) ?? { count: 0, total: 0, last: 0 };
      s.count++; s.total += o.total; s.last = Math.max(s.last, o.createdAt);
      m.set(id, s);
    }
    return m;
  }, [orders, clients]);
  const kpis = useMemo(() => {
    const now = new Date(); const ms = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const cutoff = Date.now() - 90 * 86400000;
    let withCount = 0, boughtMonth = 0, inactive = 0;
    for (const c of clients) { const s = stats.get(c.id); if (s) { withCount++; if (s.last >= ms) boughtMonth++; if (s.last < cutoff) inactive++; } }
    const newMonth = clients.filter((c) => (c as any).createdAt >= ms).length;
    return { withCount, boughtMonth, inactive, newMonth };
  }, [clients, stats]);
  const shown = filtered.filter((c) => filter === "all" || (filter === "with" ? stats.has(c.id) : !stats.has(c.id)));

  const openNew = () => { 
    setEditing(null); 
    setForm({ 
      name: "", 
      whatsapp: "",
      email: "",
      cpf: "",
      cep: "",
      street: "",
      number: "",
      complement: "",
    reference: "",
      neighborhood: "",
      city: "",
      state: ""
    }); 
    setOpen(true); 
  };
  
  const openEdit = (c: Client) => { 
    setEditing(c); 
    setForm({ 
      name: c.name || "", 
      whatsapp: c.whatsapp || "",
      email: (c as any).email || "",
      cpf: (c as any).cpf || "",
      cep: (c as any).cep || "",
      street: (c as any).street || "",
      number: (c as any).number || "",
      complement: (c as any).complement || "",
      reference: (c as any).reference || "",
      neighborhood: (c as any).neighborhood || "",
      city: (c as any).city || "",
      state: (c as any).state || ""
    }); 
    setOpen(true); 
  };


  const save = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Verifique os dados");
    try {
      const saved: any = await upsert.mutateAsync({ id: editing?.id, ...parsed.data });
      if (!editing && saved?.existed) {
        toast.warning(`Já existe um cliente cadastrado com este WhatsApp: ${saved.name}. Usamos o cadastro existente.`);
        setEditing(saved as Client);
        setForm({
          name: saved.name || "",
          whatsapp: saved.whatsapp || "",
          email: saved.email || "",
          cpf: saved.cpf || "",
          cep: saved.cep || "",
          street: saved.street || "",
          number: saved.number || "",
          complement: saved.complement || "",
          reference: saved.reference || "",
          neighborhood: saved.neighborhood || "",
          city: saved.city || "",
          state: saved.state || "",
        });
        return;
      }
      toast.success(editing ? "Cliente atualizado" : "Cliente cadastrado");
      setOpen(false);
    } catch (e: any) { toast.error(e?.message ?? "Falha ao salvar"); }
  };


  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Cliente excluído");
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <DuplicateClientsDialog open={dupOpen} onClose={() => setDupOpen(false)} groups={dupGroups} />
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-6 border-b border-border/40 pb-5 sm:pb-6">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou WhatsApp..."
            className="h-10 border-border bg-card text-foreground placeholder:text-muted-foreground/40 focus:ring-2 focus:ring-primary/20 pl-10 text-sm rounded-xl transition-all" />
        </div>
        <div className="flex items-center gap-3">
          {dupGroups.length > 0 && (
            <button onClick={() => setDupOpen(true)} title="Clientes duplicados" aria-label="Ver clientes duplicados"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20">
              <AlertTriangle className="h-5 w-5" />
              <span className="absolute -right-1.5 -top-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-black">{dupGroups.length}</span>
            </button>
          )}
          <span className="rounded-lg bg-muted/50 border border-border px-3 py-1.5 text-[11px] font-bold text-muted-foreground shadow-inner">{filtered.length} de {clients.length}</span>
          <Button onClick={openNew} className="h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-6 shadow-lg shadow-primary/20 rounded-xl transition-all border-none">
            <Plus className="mr-2 h-4 w-4" /> Novo cliente
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClientKpi icon={Users} tone="bg-primary" label="Total de clientes" value={clients.length} />
        <ClientKpi icon={UserPlus} tone="bg-success" label="Novos no mês" value={kpis.newMonth} />
        <ClientKpi icon={ShoppingCart} tone="bg-primary/70" label="Compraram este mês" value={kpis.boughtMonth} />
        <ClientKpi icon={Clock} tone="bg-warning" label="Sem pedido há 90 dias" value={kpis.inactive} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {([["all", `Todos (${clients.length})`], ["with", `Com pedidos (${kpis.withCount})`], ["without", `Sem pedidos (${clients.length - kpis.withCount})`]] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setFilter(id)}
            className={cn("h-10 rounded-xl border px-4 text-sm font-medium transition", filter === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}>{label}</button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {shown.length === 0 ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">
            {clients.length === 0 ? "Nenhum cliente cadastrado ainda." : "Nenhum cliente corresponde à busca."}
          </div>
        ) : (
          <>
          <div className="hidden grid-cols-[minmax(0,2fr)_1.3fr_1.2fr_0.6fr_1fr_1fr_auto] gap-4 border-b border-border px-5 py-3 text-xs font-medium text-muted-foreground lg:grid">
            <span>Cliente</span><span>WhatsApp</span><span>Cidade</span><span>Pedidos</span><span>Total gasto</span><span>Último pedido</span><span className="w-[84px] text-right">Ações</span>
          </div>
          <ul className="divide-y divide-border/60">
            {shown.map((c) => { const st = stats.get(c.id) ?? { count: 0, total: 0, last: 0 }; const city = (c as any).city ? `${(c as any).city}${(c as any).state ? ` - ${(c as any).state}` : ""}` : "—"; return (
              <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 transition hover:bg-secondary/30 lg:grid-cols-[minmax(0,2fr)_1.3fr_1.2fr_0.6fr_1fr_1fr_auto] lg:gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">{c.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("")}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">{c.name}</span>
                    <span className="num block truncate text-xs text-muted-foreground lg:hidden">{maskPhone(c.whatsapp || "")} · {city}</span>
                  </span>
                </div>
                <span className="num hidden text-sm text-foreground lg:block">{maskPhone(c.whatsapp || "") || "—"}</span>
                <span className="hidden truncate text-sm text-foreground lg:block">{city}</span>
                <span className="num hidden text-sm text-foreground lg:block">{st.count}</span>
                <span className="num hidden text-sm text-foreground lg:block">{brl(st.total)}</span>
                <span className={cn("num hidden text-sm lg:block", st.last ? "text-foreground" : "text-destructive")}>{st.last ? new Date(st.last).toLocaleDateString("pt-BR") : "Nunca"}</span>
                <div className="flex w-[84px] items-center justify-end gap-1">
                  <WhatsAppButton phone={c.whatsapp} className="hover:bg-accent" />
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        aria-label="Mais ações"
                        className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" side="left" className="w-auto rounded-xl border-border bg-popover p-1.5">
                      <div className="flex items-center gap-0.5">
                        <GoogleContactButton client={c} onChanged={() => qc.invalidateQueries({ queryKey: ["clients"] })} />
                        <button onClick={() => setHistoryOf(c)}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                          aria-label="Histórico" title="Ver histórico"><History className="h-4 w-4" /></button>
                        <button onClick={() => openEdit(c)}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                          aria-label="Editar" title="Editar"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setToDelete(c)}
                          className="rounded-lg p-2 text-destructive/80 transition hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Excluir" title="Excluir"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </li>
            ); })}
          </ul>
          </>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-shell-content grid max-h-[92svh] max-w-2xl grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden border-border bg-card p-0 rounded-lg shadow-2xl">
            <DialogHeader className="shrink-0 border-b border-border bg-card px-6 py-5 pr-14">
              <div className="flex items-center">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/20 border border-border/50">
                    <User className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <DialogTitle className="font-display text-xl text-foreground">{editing ? "Editar cliente" : "Novo cliente"}</DialogTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">Cadastre todas as informações de contato e endereço</p>
                  </div>
                </div>
              </div>
            </DialogHeader>

            <div className="min-h-0 overflow-y-auto bg-card px-6 py-8 pb-12 custom-scrollbar">
              <div className="mx-auto max-w-xl space-y-12">
                {/* DADOS PESSOAIS */}
                <Section title="Dados Pessoais" description="Informações de identificação básica">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Nome Completo</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex: João Silva" className="h-11 pl-9 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">WhatsApp</Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: maskPhone(e.target.value) })} inputMode="tel" placeholder="(11) 99999-9999" className="h-11 pl-9 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">CPF</Label>
                        <div className="relative">
                          <CreditCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} placeholder="000.000.000-00" className="h-11 pl-9 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">E-mail</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="joao@exemplo.com" className="h-11 pl-9 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                      </div>
                    </div>
                  </div>
                </Section>

                {/* ENDEREÇO */}
                <Section title="Endereço de Entrega">
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">CEP</Label>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input 
                            value={form.cep} 
                            onChange={(e) => setForm({ ...form, cep: e.target.value })} 
                            placeholder="00000-000" 
                            className="h-11 pl-9 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md"
                            onBlur={async () => {
                              const cep = form.cep.replace(/\D/g, "");
                              if (cep.length === 8) {
                                try {
                                  const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
                                  const data = await res.json();
                                  if (!data.erro) {
                                    setForm(f => ({
                                      ...f,
                                      street: data.logradouro,
                                      neighborhood: data.bairro,
                                      city: data.localidade,
                                      state: data.uf
                                    }));
                                  }
                                } catch (e) {}
                              }
                            }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Cidade / UF</Label>
                        <div className="relative">
                          <Building className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input value={`${form.city}${form.state ? ` / ${form.state}` : ""}`} readOnly placeholder="Cidade / UF" className="h-11 pl-9 border-border bg-muted/30 text-muted-foreground focus:outline-none rounded-md" />
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Rua / Logradouro</Label>
                        <Input value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} placeholder="Av. Principal" className="h-11 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Número</Label>
                        <Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} placeholder="123" className="h-11 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Bairro</Label>
                        <Input value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} placeholder="Centro" className="h-11 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Complemento</Label>
                        <Input value={form.complement} onChange={(e) => setForm({ ...form, complement: e.target.value })} placeholder="Apt 101 (opcional)" className="h-11 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Ponto de referência (opcional)</Label>
                      <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Próximo à praça, portão azul..." className="h-11 border-border bg-muted/30 text-foreground focus:bg-muted/50 transition-all rounded-md" />
                    </div>
                  </div>
                </Section>
              </div>
            </div>

            <DialogFooter className="shrink-0 border-t border-border bg-card px-6 py-5">
              <div className="flex w-full items-center justify-between">
                <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
                  Cancelar
                </Button>
                <Button 
                  onClick={save} 
                  className="h-11 w-full sm:w-auto sm:min-w-[180px] rounded-md bg-primary hover:bg-primary/90 font-bold text-primary-foreground transition-all shadow-lg border-none"
                >
                  {editing ? <><Check className="mr-2 h-4 w-4" /> Salvar alterações</> : <><Check className="mr-2 h-4 w-4" /> Cadastrar cliente</>}
                </Button>
              </div>
            </DialogFooter>
        </DialogContent>
      </Dialog>


      <ClientHistoryDialog client={historyOf} onClose={() => setHistoryOf(null)} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ClientKpi({ icon: Icon, tone, label, value }: { icon: typeof Users; tone: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
      <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-primary-foreground", tone)}><Icon className="h-6 w-6" /></span>
      <div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="num text-3xl font-bold leading-tight text-foreground">{value}</div>
      </div>
    </div>
  );
}
