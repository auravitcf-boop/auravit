import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  LayoutGrid,
  X,
  Check,
  BarChart3,
  ListFilter,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
import {
  useCategories,
  useCategoryMutations,
  useProducts,
  useSubcategories,
  useSubcategoryMutations,
  useBrands,
  useBrandMutations,
} from "@/hooks/useDb";

function StatCard({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: number }) {
  return (
    <div className="surface flex items-center gap-3 !rounded-xl !border-border !bg-card px-4 py-3 shadow-sm">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground shadow-md">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="break-words text-[10px] font-bold uppercase leading-tight tracking-normal text-muted-foreground sm:truncate sm:tracking-wider">
          {label}
        </div>
        <div className="num text-lg font-bold leading-tight text-foreground">{value}</div>
      </div>
    </div>
  );
}

const FALLBACK = "Sem categoria";

type FilterKey = "todas" | "com" | "sem";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "todas", label: "Todas" },
  { key: "com", label: "Com produtos" },
  { key: "sem", label: "Sem produtos" },
];

export function CategoriesTab() {
  const { data: products = [] } = useProducts();
  const { data: stored = [] } = useCategories();
  const { data: subs = [] } = useSubcategories();
  const { data: brands = [] } = useBrands();
  const { create, rename, remove } = useCategoryMutations();
  const subMut = useSubcategoryMutations();
  const brandMut = useBrandMutations();

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<FilterKey>("todas");
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // Subcategory dialogs
  const [addSubFor, setAddSubFor] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState("");
  const [editingSub, setEditingSub] = useState<{ id: string; name: string; categoryName: string } | null>(null);
  const [subName, setSubName] = useState("");
  const [subToDelete, setSubToDelete] = useState<{ id: string; name: string; categoryName: string } | null>(null);

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    const all = Array.from(new Set([...stored, ...counts.keys()])).sort((a, b) => a.localeCompare(b, "pt-BR"));
    return all
      .filter((c) => (q.trim() ? c.toLowerCase().includes(q.toLowerCase()) : true))
      .filter((c) =>
        filter === "com" ? (counts.get(c) ?? 0) > 0 : filter === "sem" ? (counts.get(c) ?? 0) === 0 : true,
      )
      .map((c) => ({ name: c, count: counts.get(c) ?? 0 }));
  }, [products, stored, q, filter]);

  const subCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) {
      if (!p.subcategory) continue;
      const k = `${p.category}::${p.subcategory}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [products]);

  const subsByCategory = useMemo(() => {
    const m = new Map<string, { id: string; name: string }[]>();
    for (const s of subs) {
      if (!m.has(s.categoryName)) m.set(s.categoryName, []);
      m.get(s.categoryName)!.push({ id: s.id, name: s.name });
    }
    // Include product-only subcategories
    for (const p of products) {
      if (!p.subcategory) continue;
      const list = m.get(p.category) ?? [];
      if (!list.some((x) => x.name === p.subcategory))
        list.push({ id: `virt::${p.category}::${p.subcategory}`, name: p.subcategory });
      m.set(p.category, list);
    }
    for (const [k, v] of m)
      m.set(
        k,
        v.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      );
    return m;
  }, [subs, products]);

  const toggleExpand = (cat: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const doCreate = async () => {
    const v = newName.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    const existing = [...stored, ...products.map((p) => p.category)];
    if (existing.some((c) => c.toLowerCase() === v.toLowerCase())) return toast.error("Já existe");
    await create.mutateAsync(v);
    toast.success("Categoria criada");
    setCreating(false);
    setNewName("");
  };

  const doRename = async () => {
    if (!editing) return;
    const v = name.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    if (v === editing) return setEditing(null);
    await rename.mutateAsync({ oldName: editing, newName: v });
    toast.success("Categoria renomeada");
    setEditing(null);
  };

  const doRemove = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete);
    toast.success("Categoria excluída");
    setToDelete(null);
  };

  const doCreateSub = async () => {
    if (!addSubFor) return;
    const v = newSubName.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    const list = subsByCategory.get(addSubFor) ?? [];
    if (list.some((s) => s.name.toLowerCase() === v.toLowerCase())) return toast.error("Já existe");
    await subMut.create.mutateAsync({ name: v, categoryName: addSubFor });
    toast.success("Subcategoria criada");
    setAddSubFor(null);
    setNewSubName("");
  };

  const doRenameSub = async () => {
    if (!editingSub) return;
    const v = subName.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    if (v === editingSub.name) return setEditingSub(null);
    if (editingSub.id.startsWith("virt::")) {
      // Virtual subcategory (only exists via product data): create then rename products
      await subMut.create.mutateAsync({ name: v, categoryName: editingSub.categoryName });
      // Move products from old name to new name via a synthetic rename op
      await subMut.rename
        .mutateAsync({
          id: `virt::${editingSub.categoryName}::${editingSub.name}`,
          newName: v,
          oldName: editingSub.name,
          categoryName: editingSub.categoryName,
        })
        .catch(() => {
          /* ignore for virtual */
        });
    } else {
      await subMut.rename.mutateAsync({
        id: editingSub.id,
        newName: v,
        oldName: editingSub.name,
        categoryName: editingSub.categoryName,
      });
    }
    toast.success("Subcategoria renomeada");
    setEditingSub(null);
  };

  const doRemoveSub = async () => {
    if (!subToDelete) return;
    if (!subToDelete.id.startsWith("virt::")) {
      await subMut.remove.mutateAsync({
        id: subToDelete.id,
        name: subToDelete.name,
        categoryName: subToDelete.categoryName,
      });
    } else {
      // Only clear product subcategories
      await subMut.remove
        .mutateAsync({
          id: "00000000-0000-0000-0000-000000000000",
          name: subToDelete.name,
          categoryName: subToDelete.categoryName,
        })
        .catch(() => {
          /* products cleared inside service */
        });
    }
    toast.success("Subcategoria excluída");
    setSubToDelete(null);
  };

  const totalSubs = useMemo(() => {
    let n = 0;
    for (const [, v] of subsByCategory) n += v.length;
    return n;
  }, [subsByCategory]);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        {/* ---------- Árvore de categorias ---------- */}
        <div className="surface overflow-hidden !bg-card !border-border !rounded-xl shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="text-sm font-semibold text-foreground">Categorias</span>
              <span className="chip shrink-0 text-[10px]">{rows.length}</span>
            </div>
            <Button
              onClick={() => {
                setCreating(true);
                setNewName("");
              }}
              className="h-9 shrink-0 rounded-md border-none bg-primary px-4 font-bold text-primary-foreground shadow-lg transition-all hover:bg-primary/90"
            >
              <FolderPlus className="mr-1.5 h-4 w-4" /> Nova categoria
            </Button>
          </div>

          <div className="flex flex-col gap-3 border-b border-border/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                    filter === f.key
                      ? "bg-primary text-primary-foreground shadow-md"
                      : "bg-muted/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar categorias..."
                className="h-9 rounded-md border-border bg-muted/30 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:bg-muted/50"
              />
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground sm:p-12">Nenhuma categoria encontrada.</div>
          ) : (
            <ul className="divide-y divide-border/20">
              {rows.map((r) => {
                const isOpen = expanded.has(r.name);
                const subList = subsByCategory.get(r.name) ?? [];
                return (
                  <li key={r.name}>
                    {/* Nó pai */}
                    <div className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 transition-all hover:bg-muted/10 sm:px-5">
                      <button
                        onClick={() => toggleExpand(r.name)}
                        className="shrink-0 rounded-full p-1.5 text-muted-foreground transition hover:bg-muted/30 hover:text-foreground"
                        aria-label={isOpen ? "Recolher" : "Expandir"}
                      >
                        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground shadow-md">
                        <Folder className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 cursor-pointer" onClick={() => toggleExpand(r.name)}>
                        <div className="truncate text-sm font-semibold text-foreground">{r.name}</div>
                        <div className="num mt-0.5 text-[11px] text-muted-foreground">
                          {r.count} {r.count === 1 ? "produto" : "produtos"}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          onClick={() => {
                            setAddSubFor(r.name);
                            setNewSubName("");
                          }}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                          aria-label="Adicionar subcategoria"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditing(r.name);
                            setName(r.name);
                          }}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                          aria-label="Renomear"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setToDelete(r.name)}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Excluir"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    {/* Filhos: subcategorias com linha de conexão */}
                    {isOpen && (
                      <div className="pb-2 pl-8 pr-3 sm:pl-[52px] sm:pr-5">
                        <div className="relative ml-3 border-l-2 border-border/60 py-1">
                          {subList.length === 0 ? (
                            <div className="px-3 py-2 text-xs text-muted-foreground">
                              Nenhuma subcategoria. Clique em <Plus className="inline h-3 w-3" /> para adicionar.
                            </div>
                          ) : (
                            <ul className="space-y-1.5">
                              {subList.map((s) => {
                                const count = subCounts.get(`${r.name}::${s.name}`) ?? 0;
                                return (
                                  <li
                                    key={s.id}
                                    className="relative flex items-center justify-between gap-2 rounded-lg bg-muted/20 px-3 py-2 text-sm transition-all hover:bg-muted/40"
                                  >
                                    <span
                                      className="absolute -left-[13px] top-1/2 h-0 w-3.5 border-t-2 border-border/60"
                                      aria-hidden
                                    />
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <div className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
                                        <Folder className="h-3 w-3" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="truncate font-medium text-foreground">{s.name}</div>
                                        <div className="num text-[11px] text-muted-foreground">{count} produto(s)</div>
                                      </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-0.5">
                                      <button
                                        onClick={() => {
                                          setEditingSub({ id: s.id, name: s.name, categoryName: r.name });
                                          setSubName(s.name);
                                        }}
                                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                                        aria-label="Renomear"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        onClick={() => setSubToDelete({ id: s.id, name: s.name, categoryName: r.name })}
                                        className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                        aria-label="Excluir"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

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
                <dt className="text-xs text-muted-foreground">Total de categorias</dt>
                <dd className="num text-sm font-bold text-foreground">{rows.length}</dd>
              </div>
              <div className="h-px bg-border/30" />
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Subcategorias</dt>
                <dd className="num text-sm font-bold text-foreground">{totalSubs}</dd>
              </div>
              <div className="h-px bg-border/30" />
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Produtos</dt>
                <dd className="num text-sm font-bold text-foreground">{products.length}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-border bg-card">
            <DialogTitle className="font-display text-xl text-foreground">Nova categoria</DialogTitle>
          </DialogHeader>
          <div className="p-6 bg-card space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Nome</Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex.: Tirzepatida"
                className="bg-muted/30 border-border text-foreground rounded-md focus:border-primary"
              />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-card">
            <Button
              variant="ghost"
              onClick={() => setCreating(false)}
              className="text-muted-foreground hover:text-foreground hover:bg-accent rounded-md"
            >
              Cancelar
            </Button>
            <Button
              onClick={doCreate}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 shadow-lg rounded-md transition-all border-none"
            >
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-border bg-card">
            <DialogTitle className="font-display text-xl text-foreground">Renomear categoria</DialogTitle>
          </DialogHeader>
          <div className="p-6 bg-card space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Novo nome</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-muted/30 border-border text-foreground rounded-md focus:border-primary"
              />
              <p className="mt-1 text-[10px] text-muted-foreground">
                Todos os produtos e subcategorias serão atualizados.
              </p>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-card">
            <Button
              variant="ghost"
              onClick={() => setEditing(null)}
              className="text-muted-foreground hover:text-foreground hover:bg-accent rounded-md"
            >
              Cancelar
            </Button>
            <Button
              onClick={doRename}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 shadow-lg rounded-md transition-all border-none"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!addSubFor} onOpenChange={(o) => !o && setAddSubFor(null)}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-border bg-card">
            <DialogTitle className="font-display text-xl text-foreground">Nova subcategoria</DialogTitle>
          </DialogHeader>
          <div className="p-6 bg-card space-y-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Adicionando em: {addSubFor}
            </p>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Nome</Label>
              <Input
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                placeholder="Ex.: 5 mg"
                className="bg-muted/30 border-border text-foreground rounded-md focus:border-primary"
              />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-card">
            <Button
              variant="ghost"
              onClick={() => setAddSubFor(null)}
              className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-md"
            >
              Cancelar
            </Button>
            <Button
              onClick={doCreateSub}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 shadow-lg rounded-md transition-all border-none"
            >
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingSub} onOpenChange={(o) => !o && setEditingSub(null)}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-border bg-card">
            <DialogTitle className="font-display text-xl text-foreground">Renomear subcategoria</DialogTitle>
          </DialogHeader>
          <div className="p-6 bg-card space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Novo nome</Label>
              <Input
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                className="bg-muted/30 border-border text-foreground rounded-md focus:border-primary"
              />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-card">
            <Button
              variant="ghost"
              onClick={() => setEditingSub(null)}
              className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-md"
            >
              Cancelar
            </Button>
            <Button
              onClick={doRenameSub}
              className="bg-primary hover:bg-primary/90 text-white font-bold px-8 shadow-lg rounded-md transition-all border-none"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir categoria "{toDelete}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Produtos vinculados serão movidos para "{FALLBACK}" e as subcategorias serão removidas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doRemove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!subToDelete} onOpenChange={(o) => !o && setSubToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir subcategoria "{subToDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>Produtos ficarão sem subcategoria.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doRemoveSub}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
          className="h-8 bg-primary hover:bg-primary/90 text-white font-bold px-4 shadow-lg rounded-md transition-all border-none"
        >
          <Plus className="mr-1 h-3.5 w-3.5" /> Nova marca
        </Button>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-muted-foreground">Nenhuma marca cadastrada.</div>
      ) : (
        <ul className="max-h-[420px] divide-y divide-border/20 overflow-y-auto">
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
              className="bg-primary hover:bg-primary/90 text-white font-bold px-8 shadow-lg rounded-md transition-all border-none"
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
              className="bg-primary hover:bg-primary/90 text-white font-bold px-8 shadow-lg rounded-lg transition-all border-none"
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
