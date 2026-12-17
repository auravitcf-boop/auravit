import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { errorMessage, normalizeSearch, plural, RowButton } from "@/components/admin/category-ui";

export function CategoriesTab() {
  const navigate = useNavigate();
  const { data: products = [] } = useProducts();
  const { data: cats = [] } = useCatalogCategories();
  const { data: brands = [] } = useBrands();
  const brandMut = useBrandMutations();
  const [newRequest, setNewRequest] = useState(0);

  const roots = cats.filter((c) => !c.parentId).length;
  const uncategorized = products.filter((p) => !p.categoryId);
  // Marcas cadastradas + marcas que só existem nos produtos: o mesmo conjunto que a coluna mostra.
  const brandCount = useMemo(
    () => new Set([...brands, ...products.map((p) => p.brand).filter(Boolean)]).size,
    [brands, products],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">Categorias</h1>
          <p className="num mt-1 hidden text-[13px] text-muted-foreground sm:block">
            {plural(roots, "categoria", "categorias")} · {plural(cats.length - roots, "subcategoria", "subcategorias")} ·{" "}
            {plural(brandCount, "marca", "marcas")} · {plural(products.length, "produto", "produtos")}
          </p>
        </div>
        <Button onClick={() => setNewRequest((n) => n + 1)} className="h-10 shrink-0 rounded-[10px] px-4 font-extrabold">
          <Plus className="mr-1.5 h-4 w-4" /> Nova categoria
        </Button>
      </div>

      {uncategorized.length > 0 && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-[#4a3d17] bg-[#221d10] px-3.5 py-3 text-[13px] text-[#f2c96b]"
        >
          <AlertTriangle className="h-[18px] w-[18px] shrink-0" />
          <p className="min-w-0 flex-1">
            <b className="font-bold">{plural(uncategorized.length, "produto sem categoria", "produtos sem categoria")}</b>
            <span className="hidden sm:inline">
              {" "}
              não {uncategorized.length === 1 ? "aparece" : "aparecem"} nos filtros da loja:{" "}
              <span className="text-[#f5e3b0]">
                {uncategorized
                  .slice(0, 3)
                  .map((p) => p.name)
                  .join(", ")}
                {uncategorized.length > 3 ? ` e mais ${uncategorized.length - 3}` : ""}
              </span>
            </span>
          </p>
          <Button
            variant="outline"
            onClick={() => navigate({ to: "/admin/produtos" })}
            className="h-9 shrink-0 rounded-lg border-[#5a4a1c] bg-transparent px-3 text-[12.5px] font-semibold text-foreground hover:bg-[#2c2614] sm:h-8"
          >
            Organizar
          </Button>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <CategoryTreePanel products={products} newRequest={newRequest} />
        <BrandsPanel
          brands={brands}
          products={products}
          onCreate={(n) => brandMut.create.mutateAsync(n)}
          onRename={(o, n) => brandMut.rename.mutateAsync({ oldName: o, newName: n })}
          onRemove={(n) => brandMut.remove.mutateAsync(n)}
        />
      </div>
    </div>
  );
}

function initials(name: string) {
  const parts = name.replace(/[^\p{L}\p{N}\s-]/gu, "").split(/[\s-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase();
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
  onCreate: (n: string) => Promise<unknown>;
  onRename: (o: string, n: string) => Promise<unknown>;
  onRemove: (n: string) => Promise<unknown>;
}) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) if (p.brand) counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
    const all = Array.from(new Set([...brands, ...counts.keys()])).sort((a, b) => a.localeCompare(b, "pt-BR"));
    return all.map((b) => ({ name: b, count: counts.get(b) ?? 0 }));
  }, [brands, products]);

  const q = normalizeSearch(query.trim());
  const visible = q ? rows.filter((r) => normalizeSearch(r.name).includes(q)) : rows;
  const exists = rows.some((r) => normalizeSearch(r.name) === q);
  const canCreate = q.length > 0 && !exists;

  const doCreate = async () => {
    const v = query.trim();
    if (!v || exists || busy) return;
    setBusy(true);
    try {
      await onCreate(v);
      toast.success(`Marca “${v}” criada`);
      setQuery("");
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível criar a marca"));
    } finally {
      setBusy(false);
    }
  };
  const doRename = async () => {
    if (!editing) return;
    const v = name.trim();
    if (!v) return toast.error("Informe o nome");
    if (v === editing) return setEditing(null);
    if (rows.some((r) => r.name !== editing && r.name.toLowerCase() === v.toLowerCase()))
      return toast.error("Já existe uma marca com esse nome");
    try {
      await onRename(editing, v);
      toast.success("Marca renomeada");
      setEditing(null);
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível renomear"));
    }
  };
  const doRemove = async () => {
    if (!toDelete) return;
    try {
      await onRemove(toDelete);
      toast.success("Marca excluída");
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível excluir"));
    }
    setToDelete(null);
  };
  const deleting = rows.find((r) => r.name === toDelete);

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 px-4 pt-4">
        <h2 className="text-[15px] font-bold text-foreground">Marcas</h2>
        <span className="num text-[13px] text-muted-foreground/70">{rows.length}</span>
      </div>
      <div className="px-4 py-3">
        <label className="flex h-10 items-center gap-2 rounded-[10px] border border-border bg-background/60 px-3 transition focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") doCreate();
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="Buscar ou criar marca…"
            aria-label="Buscar ou criar marca"
            className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] font-medium text-foreground outline-none placeholder:text-muted-foreground/70"
          />
        </label>
      </div>

      {canCreate && (
        <button
          type="button"
          onClick={doCreate}
          disabled={busy}
          className="flex min-h-12 w-full items-center gap-2.5 border-t border-border/60 bg-primary/[0.08] px-4 text-left text-[13px] font-semibold text-foreground transition hover:bg-primary/[0.14]"
        >
          <span className="grid h-6 w-6 place-items-center rounded-md bg-primary text-primary-foreground">
            <Plus className="h-3 w-3" />
          </span>
          Criar marca “{query.trim()}”
          <span className="ml-auto text-[11px] text-primary">Enter</span>
        </button>
      )}

      {rows.length === 0 ? (
        <p className="border-t border-border/60 px-4 py-6 text-center text-[13px] text-muted-foreground">
          Nenhuma marca ainda. Digite um nome acima e aperte Enter.
        </p>
      ) : visible.length === 0 && !canCreate ? null : (
        <ul>
          {visible.map((r) => (
            <li
              key={r.name}
              className="group flex min-h-[52px] items-center gap-2.5 border-t border-border/60 pl-4 pr-2 transition-colors hover:bg-muted/10"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-secondary text-[11px] font-extrabold text-foreground/80">
                {initials(r.name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-foreground">{r.name}</div>
                <div className="num text-[11.5px] text-muted-foreground">{plural(r.count, "produto", "produtos")}</div>
              </div>
              <div className="flex shrink-0 items-center md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                <RowButton
                  label={`Renomear ${r.name}`}
                  onClick={() => {
                    setEditing(r.name);
                    setName(r.name);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </RowButton>
                <RowButton label={`Excluir ${r.name}`} danger onClick={() => setToDelete(r.name)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </RowButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="admin-shell-content overflow-hidden rounded-lg border border-border bg-card p-0 shadow-2xl">
          <DialogHeader className="border-b border-border bg-card px-6 py-5">
            <DialogTitle className="font-display text-xl text-foreground">Renomear marca</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5 bg-card p-6">
            <Label htmlFor="brand-name" className="text-[13px] font-semibold text-muted-foreground">
              Novo nome
            </Label>
            <Input
              id="brand-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doRename()}
              className="rounded-md border-border bg-muted/20 text-foreground"
            />
            <p className="pt-1 text-xs text-muted-foreground">Os produtos dessa marca são atualizados junto.</p>
          </div>
          <DialogFooter className="border-t border-border bg-card px-6 py-4">
            <Button variant="ghost" onClick={() => setEditing(null)} className="rounded-md text-muted-foreground">
              Cancelar
            </Button>
            <Button onClick={doRename} className="rounded-md px-8 font-bold">
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a marca “{toDelete}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.count > 0
                ? `${plural(deleting.count, "produto ficará", "produtos ficarão")} sem marca.`
                : "Nenhum produto usa essa marca."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doRemove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
