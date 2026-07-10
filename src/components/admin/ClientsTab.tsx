import { useMemo, useState } from "react";
import { History, Pencil, Plus, Search, Trash2, UserPlus } from "lucide-react";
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
import { storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";
import { digitsOnly, maskPhone } from "@/utils/format";
import type { Client } from "@/types";
import { ClientHistoryDialog } from "./ClientHistoryDialog";

const schema = z.object({
  name: z.string().trim().min(2, "Nome muito curto").max(80),
  whatsapp: z.string().refine((v) => digitsOnly(v).length >= 10, "WhatsApp inválido"),
});

export function ClientsTab() {
  const clients = useLocalValue("auravit:clients", storage.getClients);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [toDelete, setToDelete] = useState<Client | null>(null);
  const [historyOf, setHistoryOf] = useState<Client | null>(null);
  const [form, setForm] = useState({ name: "", whatsapp: "" });

  const filtered = useMemo(() => {
    if (!q.trim()) return clients;
    return clients.filter((c) =>
      `${c.name} ${c.whatsapp}`.toLowerCase().includes(q.toLowerCase()),
    );
  }, [clients, q]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: "", whatsapp: "" });
    setOpen(true);
  };
  const openEdit = (c: Client) => {
    setEditing(c);
    setForm({ name: c.name, whatsapp: c.whatsapp });
    setOpen(true);
  };

  const save = () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os dados");
      return;
    }
    const list = storage.getClients();
    if (editing) {
      storage.setClients(
        list.map((x) => (x.id === editing.id ? { ...editing, ...parsed.data } : x)),
      );
      toast.success("Cliente atualizado");
    } else {
      const c: Client = { id: crypto.randomUUID(), createdAt: Date.now(), ...parsed.data };
      storage.setClients([c, ...list]);
      toast.success("Cliente cadastrado");
    }
    setOpen(false);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    storage.setClients(storage.getClients().filter((x) => x.id !== toDelete.id));
    toast.success("Cliente excluído");
    setToDelete(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar clientes..."
            className="glass pl-9"
          />
        </div>
        <Button onClick={openNew} className="gradient-brand text-primary-foreground">
          <UserPlus className="mr-1.5 h-4 w-4" /> Novo cliente
        </Button>
      </div>

      <div className="glass overflow-hidden rounded-2xl">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            {clients.length === 0
              ? "Nenhum cliente cadastrado ainda."
              : "Nenhum cliente corresponde à busca."}
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {filtered.map((c) => (
              <li key={c.id} className="flex items-center gap-4 p-4">
                <div className="grid h-10 w-10 place-items-center rounded-full gradient-brand font-mono text-sm text-white shrink-0">
                  {c.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{c.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    WhatsApp {c.whatsapp}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setHistoryOf(c)}
                    className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-primary"
                    aria-label="Histórico"
                    title="Ver histórico"
                  >
                    <History className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => openEdit(c)}
                    className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-primary"
                    aria-label="Editar"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setToDelete(c)}
                    className="rounded-full p-2 text-muted-foreground hover:bg-red-50 hover:text-destructive"
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="glass-strong">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {editing ? "Editar cliente" : "Novo cliente"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nome</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label>WhatsApp</Label>
              <Input
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: maskPhone(e.target.value) })}
                inputMode="tel"
                placeholder="(11) 99999-9999"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="gradient-brand text-primary-foreground">
              <Plus className="mr-1 h-4 w-4" /> Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ClientHistoryDialog client={historyOf} onClose={() => setHistoryOf(null)} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita. O cliente será removido permanentemente.
            </AlertDialogDescription>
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
