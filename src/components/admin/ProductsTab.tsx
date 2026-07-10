import { useMemo, useState } from "react";
import { Pencil, PackagePlus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";
import { brl } from "@/utils/format";
import type { Product } from "@/types";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(400),
  category: z.string().trim().min(2).max(40),
  price: z.number().nonnegative(),
  image: z.string().trim().url("URL inválida"),
});

type Form = {
  name: string; description: string; category: string;
  price: string; image: string; available: boolean;
  featured: boolean; publicVisible: boolean;
};

const empty: Form = {
  name: "", description: "", category: "", price: "",
  image: "", available: true, featured: false, publicVisible: true,
};

export function ProductsTab() {
  const products = useLocalValue("auravit:products", storage.getProducts);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(empty);

  const filtered = useMemo(() => {
    if (!q.trim()) return products;
    return products.filter((p) =>
      `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(q.toLowerCase()),
    );
  }, [products, q]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name, description: p.description, category: p.category,
      price: String(p.price), image: p.image,
      available: p.available, featured: p.featured, publicVisible: p.publicVisible,
    });
    setOpen(true);
  };

  const save = () => {
    const price = Number(form.price.replace(",", "."));
    const parsed = schema.safeParse({ ...form, price });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os dados");
      return;
    }
    const list = storage.getProducts();
    if (editing) {
      storage.setProducts(
        list.map((x) =>
          x.id === editing.id
            ? {
                ...editing, ...parsed.data,
                available: form.available, featured: form.featured,
                publicVisible: form.publicVisible,
              }
            : x,
        ),
      );
      toast.success("Produto atualizado");
    } else {
      const p: Product = {
        id: crypto.randomUUID(), createdAt: Date.now(),
        ...parsed.data,
        available: form.available, featured: form.featured, publicVisible: form.publicVisible,
      };
      storage.setProducts([p, ...list]);
      toast.success("Produto cadastrado");
    }
    setOpen(false);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    storage.setProducts(storage.getProducts().filter((x) => x.id !== toDelete.id));
    toast.success("Produto excluído");
    setToDelete(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos..." className="glass pl-9" />
        </div>
        <Button onClick={openNew} className="gradient-brand text-primary-foreground">
          <PackagePlus className="mr-1.5 h-4 w-4" /> Novo produto
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
          Nenhum produto encontrado.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div key={p.id} className="glass overflow-hidden rounded-2xl animate-fade-in">
              <div className="aspect-[4/3] overflow-hidden bg-secondary">
                <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
              </div>
              <div className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.category}</div>
                  </div>
                  <span className="font-mono text-sm">{brl(p.price)}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {p.available ? (
                    <span className="rounded-full bg-leaf-soft px-2 py-0.5 text-[10px] font-medium text-leaf">
                      Disponível
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                      Indisponível
                    </span>
                  )}
                  {p.featured && (
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-primary">
                      Destaque
                    </span>
                  )}
                  {!p.publicVisible && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Oculto
                    </span>
                  )}
                </div>
                <div className="flex justify-end gap-1 pt-1">
                  <button onClick={() => openEdit(p)}
                    className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-primary">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => setToDelete(p)}
                    className="rounded-full p-2 text-muted-foreground hover:bg-red-50 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="glass-strong max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {editing ? "Editar produto" : "Novo produto"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nome</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea rows={3} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Categoria</Label>
                <Input value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div>
                <Label>Valor (R$)</Label>
                <Input inputMode="decimal" value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>URL da imagem</Label>
              <Input value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                placeholder="https://..." />
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Toggle label="Disponível" checked={form.available}
                onChange={(v) => setForm({ ...form, available: v })} />
              <Toggle label="Em destaque" checked={form.featured}
                onChange={(v) => setForm({ ...form, featured: v })} />
              <Toggle label="Exibir no catálogo" checked={form.publicVisible}
                onChange={(v) => setForm({ ...form, publicVisible: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="gradient-brand text-primary-foreground">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita.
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

function Toggle({
  label, checked, onChange,
}: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="glass flex cursor-pointer items-center justify-between rounded-xl px-3 py-2">
      <span className="text-xs font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
