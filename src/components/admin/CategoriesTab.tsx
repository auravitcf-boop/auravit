import { useMemo, useState } from "react";
import { FolderPlus, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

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
import { allCategories, storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";

const FALLBACK = "Sem categoria";

export function CategoriesTab() {
  const products = useLocalValue("auravit:products", storage.getProducts);
  const stored = useLocalValue("auravit:categories", storage.getCategories);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    const all = Array.from(new Set([...stored, ...counts.keys()])).sort((a, b) =>
      a.localeCompare(b, "pt-BR"),
    );
    return all
      .filter((c) => (q.trim() ? c.toLowerCase().includes(q.toLowerCase()) : true))
      .map((c) => ({ name: c, count: counts.get(c) ?? 0 }));
  }, [products, stored, q]);

  const create = () => {
    const v = newName.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    const existing = allCategories();
    if (existing.some((c) => c.toLowerCase() === v.toLowerCase())) {
      return toast.error("Já existe uma categoria com esse nome");
    }
    storage.setCategories([...storage.getCategories(), v]);
    toast.success("Categoria criada");
    setCreating(false);
    setNewName("");
  };

  const rename = () => {
    if (!editing) return;
    const v = name.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    if (v === editing) return setEditing(null);
    const existing = allCategories();
    if (existing.some((c) => c.toLowerCase() === v.toLowerCase() && c !== editing)) {
      return toast.error("Já existe uma categoria com esse nome");
    }
    // Atualiza produtos
    storage.setProducts(
      storage.getProducts().map((p) =>
        p.category === editing ? { ...p, category: v } : p,
      ),
    );
    // Atualiza lista customizada
    const cats = storage.getCategories();
    const next = cats.includes(editing)
      ? cats.map((c) => (c === editing ? v : c))
      : [...cats, v];
    storage.setCategories(Array.from(new Set(next)));
    toast.success("Categoria renomeada");
    setEditing(null);
  };

  const remove = () => {
    if (!toDelete) return;
    storage.setProducts(
      storage.getProducts().map((p) =>
        p.category === toDelete ? { ...p, category: FALLBACK } : p,
      ),
    );
    storage.setCategories(storage.getCategories().filter((c) => c !== toDelete));
    toast.success("Categoria excluída");
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar categorias..."
            className="h-9 border-border/60 bg-white pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{rows.length} categorias</span>
          <Button onClick={() => { setCreating(true); setNewName(""); }} className="h-9 gradient-brand text-primary-foreground shadow-elegant">
            <FolderPlus className="mr-1.5 h-4 w-4" /> Nova categoria
          </Button>
        </div>
      </div>


      <div className="surface overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            Nenhuma categoria encontrada.
          </div>
        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((r) => (
              <li key={r.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-secondary/40">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">{r.name}</div>
                  <div className="num mt-0.5 text-[11px] text-muted-foreground">
                    {r.count} {r.count === 1 ? "produto" : "produtos"}
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <button
                    onClick={() => { setEditing(r.name); setName(r.name); }}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-primary"
                    aria-label="Renomear"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setToDelete(r.name)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-red-50 hover:text-destructive"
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


      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="glass-strong">
          <DialogHeader><DialogTitle className="font-display text-xl">Nova categoria</DialogTitle></DialogHeader>
          <div>
            <Label>Nome</Label>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Tirzepatida" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)}>Cancelar</Button>
            <Button onClick={create} className="gradient-brand text-primary-foreground">Criar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="glass-strong">
          <DialogHeader><DialogTitle className="font-display text-xl">Renomear categoria</DialogTitle></DialogHeader>
          <div>
            <Label>Novo nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
            <p className="mt-1 text-xs text-muted-foreground">Todos os produtos dessa categoria serão atualizados.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={rename} className="gradient-brand text-primary-foreground">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir categoria "{toDelete}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Produtos vinculados serão movidos para "{FALLBACK}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
