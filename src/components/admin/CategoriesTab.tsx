import { useMemo, useState } from "react";
import { BarChart3, Check, LayoutGrid, ListFilter, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useBrandMutations, useBrands, useCatalogCategories, useProducts } from "@/hooks/useDb";
import { CategoryTreePanel } from "@/components/admin/CategoryTreePanel";

function StatCard({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#15304a] text-[#6db5f7]">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="truncate text-[13px] text-muted-foreground">{label}</div>
        <div className="num text-2xl font-extrabold leading-tight text-foreground">{value}</div>
      </div>
    </div>
  );
}

export function CategoriesTab() {
  const { data: products = [] } = useProducts();
  const { data: cats = [] } = useCatalogCategories();
  const { data: brands = [] } = useBrands();
  const brandMut = useBrandMutations();
  const roots = cats.filter((c) => !c.parentId).length;

  return (
    <div className="space-y-6">
      {/* ---------- Resumo ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={LayoutGrid} label="Categorias" value={roots} />
        <StatCard icon={ListFilter} label="Subcategorias" value={cats.length - roots} />
        <StatCard icon={Tag} label="Marcas" value={brands.length} />
        <StatCard icon={Check} label="Produtos" value={products.length} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        {/* ---------- Árvore de categorias ---------- */}
        <CategoryTreePanel products={products} />

        {/* ---------- Marcas + Resumo ---------- */}
        <div className="space-y-6">
          <BrandsPanel
            brands={brands}
            products={products}
            onCreate={(n) => brandMut.create.mutateAsync(n)}
            onRename={(o, n) => brandMut.rename.mutateAsync({ oldName: o, newName: n })}
            onRemove={(n) => brandMut.remove.mutateAsync(n)}
          />
          <div className="surface !rounded-xl !border-border !bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Resumo</span>
            </div>
            <dl className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Categorias e subcategorias</dt>
                <dd className="num text-sm font-bold text-foreground">{cats.length}</dd>
              </div>
              <div className="h-px bg-border/30" />
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Produtos sem categoria</dt>
                <dd className="num text-sm font-bold text-foreground">{products.filter((p) => !p.categoryId).length}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

function BrandsPanel({
  brands,
  products,
  onCreate,
  onRename,
  onRemove,
}: {
  brands: string[];
  products: { brand: string }[];
  onCreate: (n: string) => Promise<any>;
  onRename: (o: string, n: string) => Promise<any>;
  onRemove: (n: string) => Promise<any>;
}) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) if (p.brand) counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
    const all = Array.from(new Set([...brands, ...counts.keys()])).sort((a, b) => a.localeCompare(b, "pt-BR"));
    return all.map((b) => ({ name: b, count: counts.get(b) ?? 0 }));
  }, [brands, products]);

  const doCreate = async () => {
    const v = newName.trim();
    if (v.length < 1) return toast.error("Informe o nome");
    if (rows.some((r) => r.name.toLowerCase() === v.toLowerCase())) return toast.error("Já existe");
    await onCreate(v);
    toast.success("Marca criada");
    setCreating(false);
    setNewName("");
  };
  const doRename = async () => {
    if (!editing) return;
    const v = name.trim();
    if (v.length < 1) return toast.error("Nome inválido");
    if (v === editing) return setEditing(null);
    await onRename(editing, v);
    toast.success("Marca renomeada");
    setEditing(null);
  };
  const doRemove = async () => {
    if (!toDelete) return;
    await onRemove(toDelete);
    toast.success("Marca excluída");
    setToDelete(null);
  };

  return (
    <div className="surface overflow-hidden !rounded-xl !border-border !bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 bg-card">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Marcas</span>
          <span className="chip text-[10px]">{rows.length}</span>
        </div>
        <Button
          onClick={() => {
            setCreating(true);
            setNewName("");
          }}
          className="h-8 bg-primary hover:bg-primary/90 text-white font-bold px-4  rounded-md transition-all border-none"
        >
          <Plus className="mr-1 h-3.5 w-3.5" /> Nova marca
        </Button>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-muted-foreground">Nenhuma marca cadastrada.</div>
      ) : (
        <ul className="max-h-[420px] divide-y divide-[#222931] overflow-y-auto">
          {rows.map((r) => (
            <li
              key={r.name}
              className="group flex items-center justify-between gap-2 px-4 py-3 text-sm transition-colors hover:bg-muted/10"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
                  <Tag className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground">{r.name}</div>
                  <div className="num text-[11px] text-muted-foreground">{r.count} produto(s)</div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  onClick={() => {
                    setEditing(r.name);
                    setName(r.name);
                  }}
                  aria-label="Renomear"
                  className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setToDelete(r.name)}
                  aria-label="Excluir"
                  className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-border bg-card">
            <DialogTitle className="font-display text-xl text-foreground">Nova marca</DialogTitle>
          </DialogHeader>
          <div className="p-6 bg-card space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Nome</Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex.: Eli Lilly"
                className="bg-muted/20 border-border text-foreground rounded-lg"
              />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-card">
            <Button
              variant="ghost"
              onClick={() => setCreating(false)}
              className="text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg"
            >
              Cancelar
            </Button>
            <Button
              onClick={doCreate}
              className="bg-primary hover:bg-primary/90 text-white font-bold px-8  rounded-md transition-all border-none"
            >
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="admin-shell-content bg-card border border-border rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-border bg-card">
            <DialogTitle className="font-display text-xl text-foreground">Renomear marca</DialogTitle>
          </DialogHeader>
          <div className="p-6 bg-card space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Novo nome</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-muted/20 border-border text-foreground rounded-lg"
              />
              <p className="mt-1 text-[10px] text-muted-foreground">Todos os produtos serão atualizados.</p>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-card">
            <Button
              variant="ghost"
              onClick={() => setEditing(null)}
              className="text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg"
            >
              Cancelar
            </Button>
            <Button
              onClick={doRename}
              className="bg-primary hover:bg-primary/90 text-white font-bold px-8  rounded-lg transition-all border-none"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir marca "{toDelete}"?</AlertDialogTitle>
            <AlertDialogDescription>Produtos vinculados ficarão sem marca.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doRemove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
