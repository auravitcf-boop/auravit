import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FolderPlus, Pencil, Plus, Search, Tag, Trash2, LayoutGrid, X, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
  useCategories, useCategoryMutations, useProducts,
  useSubcategories, useSubcategoryMutations,
  useBrands, useBrandMutations,
} from "@/hooks/useDb";

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#F1F3F5]">{title}</h3>
        {description && <p className="mt-1 text-xs text-[#8b9198]">{description}</p>}
        <div className="mt-4 h-px bg-[#282D33]" />
      </div>
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
}

const FALLBACK = "Sem categoria";

export function CategoriesTab() {
  const { data: products = [] } = useProducts();
  const { data: stored = [] } = useCategories();
  const { data: subs = [] } = useSubcategories();
  const { data: brands = [] } = useBrands();
  const { create, rename, remove } = useCategoryMutations();
  const subMut = useSubcategoryMutations();
  const brandMut = useBrandMutations();

  const [q, setQ] = useState("");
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
      .map((c) => ({ name: c, count: counts.get(c) ?? 0 }));
  }, [products, stored, q]);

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
      if (!list.some((x) => x.name === p.subcategory)) list.push({ id: `virt::${p.category}::${p.subcategory}`, name: p.subcategory });
      m.set(p.category, list);
    }
    for (const [k, v] of m) m.set(k, v.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")));
    return m;
  }, [subs, products]);

  const toggleExpand = (cat: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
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
    setCreating(false); setNewName("");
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
    setAddSubFor(null); setNewSubName("");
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
      await subMut.rename.mutateAsync({ id: `virt::${editingSub.categoryName}::${editingSub.name}`, newName: v, oldName: editingSub.name, categoryName: editingSub.categoryName })
        .catch(() => {/* ignore for virtual */});
    } else {
      await subMut.rename.mutateAsync({ id: editingSub.id, newName: v, oldName: editingSub.name, categoryName: editingSub.categoryName });
    }
    toast.success("Subcategoria renomeada");
    setEditingSub(null);
  };

  const doRemoveSub = async () => {
    if (!subToDelete) return;
    if (!subToDelete.id.startsWith("virt::")) {
      await subMut.remove.mutateAsync({ id: subToDelete.id, name: subToDelete.name, categoryName: subToDelete.categoryName });
    } else {
      // Only clear product subcategories
      await subMut.remove.mutateAsync({ id: "00000000-0000-0000-0000-000000000000", name: subToDelete.name, categoryName: subToDelete.categoryName })
        .catch(() => {/* products cleared inside service */});
    }
    toast.success("Subcategoria excluída");
    setSubToDelete(null);
  };

  return (
    <div className="space-y-6">
      {/* ---------- Marcas ---------- */}
      <BrandsPanel
        brands={brands}
        products={products}
        onCreate={(n) => brandMut.create.mutateAsync(n)}
        onRename={(o, n) => brandMut.rename.mutateAsync({ oldName: o, newName: n })}
        onRemove={(n) => brandMut.remove.mutateAsync(n)}
      />

      {/* ---------- Categorias ---------- */}
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar categorias..." className="h-9 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] focus:bg-[#121519] pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{rows.length} categorias</span>
          <Button onClick={() => { setCreating(true); setNewName(""); }} className="h-9 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-6 shadow-lg rounded-md transition-all">
            <FolderPlus className="mr-1.5 h-4 w-4" /> Nova categoria
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden !bg-[#1B1E22] !border-[#282D33] !rounded-lg">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Nenhuma categoria encontrada.</div>
        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((r) => {
              const isOpen = expanded.has(r.name);
              const subList = subsByCategory.get(r.name) ?? [];
              return (
                <li key={r.name}>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-5 py-3.5 transition hover:bg-[#22262B]">
                    <button onClick={() => toggleExpand(r.name)}
                      className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                      aria-label={isOpen ? "Recolher" : "Expandir"}>
                      {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{r.name}</div>
                      <div className="num mt-0.5 text-[11px] text-muted-foreground">
                        {r.count} {r.count === 1 ? "produto" : "produtos"} · {subList.length} subcategoria(s)
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button onClick={() => { setAddSubFor(r.name); setNewSubName(""); }}
                        className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]"
                        aria-label="Adicionar subcategoria"><Plus className="h-4 w-4" /></button>
                      <button onClick={() => { setEditing(r.name); setName(r.name); }}
                        className="rounded-lg p-2 text-[#8b9198] transition hover:bg-white/[0.08] hover:text-[#f1f3f5]"
                        aria-label="Renomear"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => setToDelete(r.name)}
                        className="rounded-lg p-2 text-[#8b9198] transition hover:bg-red-400/10 hover:text-red-400"
                        aria-label="Excluir"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="border-t border-[#282D33] bg-[#15171A] px-5 py-3">
                      {subList.length === 0 ? (
                        <div className="text-xs text-muted-foreground">Nenhuma subcategoria. Clique em <Plus className="inline h-3 w-3" /> para adicionar.</div>
                      ) : (
                        <ul className="space-y-1">
                          {subList.map((s) => {
                            const count = subCounts.get(`${r.name}::${s.name}`) ?? 0;
                            return (
                              <li key={s.id} className="flex items-center justify-between rounded-md bg-[#121519] px-3 py-2 text-sm border border-[#282D33]">
                                <div>
                                  <span className="font-medium text-foreground">{s.name}</span>
                                  <span className="ml-2 num text-[11px] text-muted-foreground">{count} produto(s)</span>
                                </div>
                                <div className="flex items-center gap-0.5">
                                  <button onClick={() => { setEditingSub({ id: s.id, name: s.name, categoryName: r.name }); setSubName(s.name); }}
                                    className="rounded-lg p-1.5 text-[#8b9198] hover:bg-white/10 hover:text-white" aria-label="Renomear">
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button onClick={() => setSubToDelete({ id: s.id, name: s.name, categoryName: r.name })}
                                    className="rounded-md p-1.5 text-[#8b9198] hover:bg-red-400/10 hover:text-red-400" aria-label="Excluir">
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="admin-shell-content bg-[#22262B] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-[#282D33] bg-[#22262B]"><DialogTitle className="font-display text-xl text-[#F1F3F5]">Nova categoria</DialogTitle></DialogHeader>
          <div className="p-6 bg-[#15171A] space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Nome</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Tirzepatida" className="bg-[#121519] border-[#282D33] text-[#F1F3F5] rounded-md" />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-[#282D33] bg-[#15171A]">
            <Button variant="ghost" onClick={() => setCreating(false)} className="text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#282D33] rounded-md">Cancelar</Button>
            <Button onClick={doCreate} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-md transition-all">Criar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="admin-shell-content bg-[#22262B] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-[#282D33] bg-[#22262B]"><DialogTitle className="font-display text-xl text-[#F1F3F5]">Renomear categoria</DialogTitle></DialogHeader>
          <div className="p-6 bg-[#15171A] space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Novo nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="bg-[#121519] border-[#282D33] text-[#F1F3F5] rounded-md" />
              <p className="mt-1 text-[10px] text-[#8B9198]">Todos os produtos e subcategorias serão atualizados.</p>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-[#282D33] bg-[#15171A]">
            <Button variant="ghost" onClick={() => setEditing(null)} className="text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#282D33] rounded-md">Cancelar</Button>
            <Button onClick={doRename} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-md transition-all">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!addSubFor} onOpenChange={(o) => !o && setAddSubFor(null)}>
        <DialogContent className="admin-shell-content bg-[#22262B] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-[#282D33] bg-[#22262B]"><DialogTitle className="font-display text-xl text-[#F1F3F5]">Nova subcategoria</DialogTitle></DialogHeader>
          <div className="p-6 bg-[#15171A] space-y-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Adicionando em: {addSubFor}</p>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Nome</Label>
              <Input value={newSubName} onChange={(e) => setNewSubName(e.target.value)} placeholder="Ex.: 5 mg" className="bg-[#121519] border-[#282D33] text-[#F1F3F5] rounded-md" />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-[#282D33] bg-[#15171A]">
            <Button variant="ghost" onClick={() => setAddSubFor(null)} className="text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#282D33]">Cancelar</Button>
            <Button onClick={doCreateSub} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-lg transition-all">Criar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Adicionando em: {addSubFor}</p>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Nome</Label>
              <Input value={newSubName} onChange={(e) => setNewSubName(e.target.value)} placeholder="Ex.: 5 mg" className="bg-[#1B1E22] border-white/10 text-[#F1F3F5]" />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-white/5 bg-[#1B1E22]">
            <Button variant="ghost" onClick={() => setAddSubFor(null)} className="text-[#8B9198] hover:text-[#F1F3F5] hover:bg-white/5">Cancelar</Button>
            <Button onClick={doCreateSub} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-lg transition-all">Criar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingSub} onOpenChange={(o) => !o && setEditingSub(null)}>
        <DialogContent className="admin-shell-content bg-[#22262B] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-[#282D33] bg-[#22262B]"><DialogTitle className="font-display text-xl text-[#F1F3F5]">Renomear subcategoria</DialogTitle></DialogHeader>
          <div className="p-6 bg-[#15171A] space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Novo nome</Label>
              <Input value={subName} onChange={(e) => setSubName(e.target.value)} className="bg-[#121519] border-[#282D33] text-[#F1F3F5] rounded-md" />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-[#282D33] bg-[#15171A]">
            <Button variant="ghost" onClick={() => setEditingSub(null)} className="text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#282D33]">Cancelar</Button>
            <Button onClick={doRenameSub} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-lg transition-all">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Novo nome</Label>
              <Input value={subName} onChange={(e) => setSubName(e.target.value)} className="bg-[#1B1E22] border-white/10 text-[#F1F3F5]" />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-white/5 bg-[#1B1E22]">
            <Button variant="ghost" onClick={() => setEditingSub(null)} className="text-[#8B9198] hover:text-[#F1F3F5] hover:bg-white/5">Cancelar</Button>
            <Button onClick={doRenameSub} className="bg-white/10 hover:bg-white/15 text-white border border-white/10 font-bold px-8 shadow-lg">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir categoria "{toDelete}"?</AlertDialogTitle>
            <AlertDialogDescription>Produtos vinculados serão movidos para "{FALLBACK}" e as subcategorias serão removidas.</AlertDialogDescription>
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
  brands, products, onCreate, onRename, onRemove,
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
    setCreating(false); setNewName("");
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
    <div className="surface overflow-hidden !bg-[#1B1E22] !border-[#282D33] !rounded-lg">
      <div className="flex items-center justify-between gap-3 border-b border-[#282D33] px-5 py-3 bg-[#22262B]">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-white/40" />
          <span className="text-sm font-semibold text-[#F1F3F5]">Marcas</span>
          <span className="chip text-[10px]">{rows.length}</span>
        </div>
        <Button onClick={() => { setCreating(true); setNewName(""); }} className="h-8 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-4 shadow-lg rounded-md transition-all">
          <Plus className="mr-1 h-3.5 w-3.5" /> Nova marca
        </Button>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-muted-foreground">Nenhuma marca cadastrada.</div>
      ) : (
        <ul className="flex flex-wrap gap-2 p-4">
          {rows.map((r) => (
            <li key={r.name} className="group flex items-center gap-1 rounded-md border border-[#282D33] bg-[#121519] px-3 py-1.5 text-xs transition-colors hover:bg-[#22262B]">
              <span className="font-medium text-foreground">{r.name}</span>
              <span className="num text-muted-foreground">· {r.count}</span>
              <button onClick={() => { setEditing(r.name); setName(r.name); }}
                className="ml-1 rounded p-0.5 text-[#8b9198] opacity-0 transition group-hover:opacity-100 hover:text-white">
                <Pencil className="h-3 w-3" />
              </button>
              <button onClick={() => setToDelete(r.name)}
                className="rounded p-0.5 text-[#8b9198] opacity-0 transition group-hover:opacity-100 hover:text-red-400">
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="admin-shell-content bg-[#22262B] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-[#282D33] bg-[#22262B]"><DialogTitle className="font-display text-xl text-[#F1F3F5]">Nova marca</DialogTitle></DialogHeader>
          <div className="p-6 bg-[#15171A] space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Nome</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Eli Lilly" className="bg-[#121519] border-[#282D33] text-[#F1F3F5] rounded-md" />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-[#282D33] bg-[#15171A]">
            <Button variant="ghost" onClick={() => setCreating(false)} className="text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#282D33] rounded-md">Cancelar</Button>
            <Button onClick={doCreate} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-md transition-all">Criar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="admin-shell-content bg-[#1B1E22] border border-white/10 rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-white/5 bg-[#1B1E22]"><DialogTitle className="font-display text-xl text-[#F1F3F5]">Renomear marca</DialogTitle></DialogHeader>
          <div className="p-6 bg-[#15171A] space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8B9198]">Novo nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="bg-[#1B1E22] border-white/10 text-[#F1F3F5]" />
              <p className="mt-1 text-[10px] text-[#8B9198]">Todos os produtos serão atualizados.</p>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-white/5 bg-[#1B1E22]">
            <Button variant="ghost" onClick={() => setEditing(null)} className="text-[#8B9198] hover:text-[#F1F3F5] hover:bg-white/5">Cancelar</Button>
            <Button onClick={doRename} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-8 shadow-lg rounded-lg transition-all">Salvar</Button>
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
