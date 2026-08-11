import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useMemo, useState } from "react";
import { History, Pencil, Plus, Search, Trash2, UserPlus, X, Check, MapPin, Building, Mail, Phone, User } from "lucide-react";
import { cn } from "@/lib/utils";

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#f1f3f5]">{title}</h3>
        {description && <p className="mt-1 text-xs text-[#8b9198]">{description}</p>}
        <div className="mt-4 h-px bg-white/10" />
      </div>
      <div className="space-y-4">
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
import { digitsOnly, maskPhone } from "@/utils/format";
import type { Client } from "@/types";
import { ClientHistoryDialog } from "./ClientHistoryDialog";
import { useClients, useClientMutations } from "@/hooks/useDb";

const schema = z.object({
  name: z.string().trim().min(2, "Nome muito curto").max(80),
  whatsapp: z.string().refine((v) => digitsOnly(v).length >= 10, "WhatsApp inválido"),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  cpf: z.string().optional().or(z.literal("")),
  cep: z.string().optional().or(z.literal("")),
  street: z.string().optional().or(z.literal("")),
  number: z.string().optional().or(z.literal("")),
  complement: z.string().optional().or(z.literal("")),
  neighborhood: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  state: z.string().optional().or(z.literal("")),
});


export function ClientsTab() {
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
    neighborhood: "",
    city: "",
    state: ""
  });


  const filtered = useMemo(() => {
    if (!q.trim()) return clients;
    return clients.filter((c) => `${c.name} ${c.whatsapp}`.toLowerCase().includes(q.toLowerCase()));
  }, [clients, q]);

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
      await upsert.mutateAsync({ id: editing?.id, ...parsed.data });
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
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou WhatsApp..."
            className="h-9 border-border/60 bg-white pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{filtered.length} de {clients.length}</span>
          <Button onClick={openNew} className="h-9 gradient-brand text-primary-foreground shadow-elegant">
            <UserPlus className="mr-1.5 h-4 w-4" /> Novo cliente
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            {clients.length === 0 ? "Nenhum cliente cadastrado ainda." : "Nenhum cliente corresponde à busca."}
          </div>
        ) : (
          <ul className="divide-y divide-border/50">
            {filtered.map((c) => (
              <li key={c.id} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-secondary/40">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {c.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-foreground">{c.name}</div>
                  <div className="num mt-0.5 text-[11px] text-muted-foreground">{c.whatsapp}</div>
                </div>
                <div className="flex items-center gap-0.5">
                  <WhatsAppButton phone={c.whatsapp} className="mr-1" />
                  <button onClick={() => setHistoryOf(c)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-primary"
                    aria-label="Histórico" title="Ver histórico"><History className="h-4 w-4" /></button>
                  <button onClick={() => openEdit(c)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-primary"
                    aria-label="Editar"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setToDelete(c)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-red-50 hover:text-destructive"
                    aria-label="Excluir"><Trash2 className="h-4 w-4" /></button>
                </div>

              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="glass-strong sm:max-w-md">
          <DialogHeader className="border-b border-border/60 pb-4">
            <DialogTitle className="font-display text-xl">{editing ? "Editar cliente" : "Novo cliente"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Nome Completo</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex: João Silva" />
            </div>
            <div className="space-y-2">
              <Label>WhatsApp</Label>
              <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: maskPhone(e.target.value) })}
                inputMode="tel" placeholder="(11) 99999-9999" />
            </div>
          </div>
          <DialogFooter className="pt-4 border-t border-border/60">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="gradient-brand text-primary-foreground min-w-[100px]">
              {editing ? "Atualizar" : "Cadastrar"}
            </Button>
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
