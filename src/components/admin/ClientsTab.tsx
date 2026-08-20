import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useMemo, useState } from "react";
import { History, Pencil, Plus, Search, Trash2, UserPlus, X, Check, MapPin, Building, Mail, Phone, User, MoreVertical, Contact } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { digitsOnly, maskPhone } from "@/utils/format";
import type { Client } from "@/types";
import { ClientHistoryDialog } from "./ClientHistoryDialog";
import { useClients, useClientMutations } from "@/hooks/useDb";
import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, Pencil as PencilIcon } from "lucide-react";
import { setClientGoogleContact } from "@/services/db";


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

  function buildGoogleContactUrl(client: Client) {
    if (client.googleContactId) {
      return `https://contacts.google.com/person/${encodeURIComponent(client.googleContactId)}`;
    }
    const address = [
      [client.street, client.number].filter(Boolean).join(", "),
      client.complement,
      client.neighborhood,
      [client.city, client.state].filter(Boolean).join("/"),
      client.cep,
    ]
      .filter(Boolean)
      .join(" - ");

    const params = new URLSearchParams();
    if (client.name) params.set("name", client.name);
    if (client.whatsapp) params.set("phone", client.whatsapp);
    if (client.email) params.set("email", client.email);
    if (address) params.set("address", address);
    return `https://contacts.google.com/new?${params.toString()}`;
  }

  async function handleGoogleContact(client: Client) {
    window.open(buildGoogleContactUrl(client), "_blank", "noopener,noreferrer");
    if (client.googleSyncedAt) return;
    try {
      await setClientGoogleContact(client.id, Date.now());
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Cliente marcado como salvo no Google Contatos");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao marcar contato");
    }
  }

  async function handleToggleGoogleContact(client: Client, mark: boolean) {
    try {
      await setClientGoogleContact(client.id, mark ? Date.now() : null);
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast.success(mark ? "Cliente marcado como salvo no Google Contatos" : "Marcação removida");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao alterar marcação");
    }
  }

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
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-6 border-b border-border/40 pb-5 sm:pb-6">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou WhatsApp..."
            className="h-10 border-border bg-card text-foreground placeholder:text-muted-foreground/40 focus:ring-2 focus:ring-primary/20 pl-10 text-sm rounded-xl transition-all" />
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-muted/50 border border-border px-3 py-1.5 text-[11px] font-bold text-muted-foreground shadow-inner">{filtered.length} de {clients.length}</span>
          <Button onClick={openNew} className="h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-6 shadow-lg shadow-primary/20 rounded-xl transition-all border-none">
            <Plus className="mr-2 h-4 w-4" /> Novo cliente
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border/40 bg-card shadow-sm transition-all hover:border-border">
        {filtered.length === 0 ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">
            {clients.length === 0 ? "Nenhum cliente cadastrado ainda." : "Nenhum cliente corresponde à busca."}
          </div>
        ) : (
          <ul className="divide-y divide-border/20">
            {filtered.map((c) => (
              <li key={c.id} className="flex items-center gap-4 px-5 py-3.5 transition-all hover:bg-accent/20">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted/20 border border-border/50 text-sm font-bold text-muted-foreground shadow-sm">
                  {c.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-foreground">{c.name}</div>
                  <div className="num mt-0.5 text-[10px] text-muted-foreground">
                    {maskPhone(c.whatsapp || "")}
                    {(c as any).city ? ` | ${(c as any).city}${(c as any).state ? `/${(c as any).state}` : ""}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <WhatsAppButton phone={c.whatsapp} className="hover:bg-accent" />
                  <button onClick={() => openEdit(c)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    aria-label="Editar"><Pencil className="h-4 w-4" /></button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                        aria-label="Mais ações"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem
                        onClick={() => handleGoogleContact(c)}
                        className="cursor-pointer"
                      >
                        <Contact className="mr-2 h-4 w-4" />
                        {c.googleSyncedAt ? "Salvo no Google Contatos" : "Salvar no Google Contatos"}
                      </DropdownMenuItem>
                      {c.googleSyncedAt && (
                        <DropdownMenuItem
                          onClick={() => handleToggleGoogleContact(c, false)}
                          className="cursor-pointer text-muted-foreground"
                        >
                          <X className="mr-2 h-4 w-4" />
                          Desmarcar Google Contatos
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setHistoryOf(c)} className="cursor-pointer">
                        <History className="mr-2 h-4 w-4" />
                        Histórico de pedidos
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setToDelete(c)}
                        className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Excluir cliente
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-shell-content bg-card border-border max-h-[92vh] max-w-2xl overflow-hidden p-0 rounded-lg shadow-2xl">
          <div className="flex max-h-[92vh] flex-col">
            <DialogHeader className="sticky top-0 z-10 border-b border-border bg-card px-6 py-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/20 border border-border/50">
                    <User className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <DialogTitle className="font-display text-xl text-foreground">{editing ? "Editar cliente" : "Novo cliente"}</DialogTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">Cadastre todas as informações de contato e endereço</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto bg-card px-6 py-8">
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

            <DialogFooter className="sticky bottom-0 z-10 border-t border-border bg-card px-6 py-5">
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
          </div>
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
