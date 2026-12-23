import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  useBrandMutations,
  useBrandRows,
  useBrands,
  useCatalogCategories,
  useProducts,
} from "@/hooks/useDb";
import type { CatalogCategory } from "@/services/db";
import { CategoryTreePanel } from "@/components/admin/CategoryTreePanel";
import { CategoryIcon } from "@/components/catalog/category-icons";
import { errorMessage, normalizeSearch, plural } from "@/components/admin/category-ui";
import { buildCategoryTree } from "@/utils/category-tree";
import { cn } from "@/lib/utils";

export function CategoriesTab() {
  const navigate = useNavigate();
  const { data: products = [] } = useProducts();
  const { data: cats = [] } = useCatalogCategories();
  const { data: brands = [] } = useBrands();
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
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
            Categorias
          </h1>
          <p className="num mt-1 hidden text-[13px] text-muted-foreground sm:block">
            {plural(roots, "categoria", "categorias")} ·{" "}
            {plural(cats.length - roots, "subcategoria", "subcategorias")} ·{" "}
            {plural(brandCount, "marca", "marcas")} ·{" "}
            {plural(products.length, "produto", "produtos")}
          </p>
        </div>
        <Button
          onClick={() => setNewRequest((n) => n + 1)}
          className="tap h-10 shrink-0 rounded-[10px] px-4 font-extrabold"
        >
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
            <b className="font-bold">
              {plural(uncategorized.length, "produto sem categoria", "produtos sem categoria")}
            </b>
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
            className="tap h-9 shrink-0 rounded-lg border-[#5a4a1c] bg-transparent px-3 text-[12.5px] font-semibold text-foreground hover:bg-[#2c2614] sm:h-8"
          >
            Organizar
          </Button>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <CategoryTreePanel products={products} newRequest={newRequest} />
        <BrandsPanel products={products} cats={cats} />
      </div>
    </div>
  );
}

function initials(name: string) {
  const parts = name
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .split(/[\s-]+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase();
}

type BrandItem = { name: string; categoryId: string | null; count: number; stored: boolean };
type Editing = { orig: string | null; name: string; categoryId: string | null };

/**
 * Marcas separadas pela categoria principal escolhida para cada uma (só organiza o painel; a loja não usa).
 * Um cartão por categoria, com as marcas em etiquetas; tocar numa marca abre nome e categoria.
 */
function BrandsPanel({
  products,
  cats,
}: {
  products: { brand: string }[];
  cats: CatalogCategory[];
}) {
  const { data } = useBrandRows();
  const mut = useBrandMutations();
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const hasCategory = data?.hasCategory ?? true;
  const roots = useMemo(() => buildCategoryTree(cats), [cats]);

  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const brands = useMemo<BrandItem[]>(() => {
    const counts = new Map<string, number>();
    for (const p of products) if (p.brand) counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
    const cat = new Map(rows.map((r) => [r.name, r.categoryId]));
    const names = Array.from(new Set([...rows.map((r) => r.name), ...counts.keys()]));
    return names
      .map((name) => {
        const id = cat.get(name) ?? null;
        return {
          name,
          categoryId: id && roots.some((n) => n.id === id) ? id : null,
          count: counts.get(name) ?? 0,
          stored: cat.has(name),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [rows, products, roots]);

  const q = normalizeSearch(query.trim());
  const visible = q ? brands.filter((b) => normalizeSearch(b.name).includes(q)) : brands;
  const exists = brands.some((b) => normalizeSearch(b.name) === q);
  const grouped = hasCategory && roots.length > 0;
  const loose = grouped ? visible.filter((b) => !b.categoryId) : visible;

  const openNew = (categoryId: string | null, name = "") =>
    setEditing({ orig: null, name, categoryId });
  const openEdit = (b: BrandItem) =>
    setEditing({ orig: b.name, name: b.name, categoryId: b.categoryId });

  const needsCategory = grouped;
  const canSave =
    !!editing &&
    editing.name.trim().length > 0 &&
    (!needsCategory || !!editing.categoryId) &&
    !busy;

  const save = async () => {
    if (!editing || !canSave) return;
    const name = editing.name.trim();
    if (
      brands.some(
        (b) => b.name !== editing.orig && normalizeSearch(b.name) === normalizeSearch(name),
      )
    )
      return toast.error("Já existe uma marca com esse nome");
    const categoryId = grouped ? editing.categoryId : null;
    setBusy(true);
    try {
      if (editing.orig === null) {
        await mut.create.mutateAsync({ name, categoryId });
        toast.success(`Marca “${name}” criada`);
      } else {
        const current = brands.find((b) => b.name === editing.orig);
        if (name !== editing.orig)
          await mut.rename.mutateAsync({ oldName: editing.orig, newName: name });
        if (grouped && current && categoryId !== current.categoryId) {
          // Marca que só existia nos produtos ganha uma linha própria para guardar a categoria.
          if (current.stored) await mut.setCategory.mutateAsync({ name, categoryId });
          else await mut.create.mutateAsync({ name, categoryId });
        }
        toast.success("Marca salva");
      }
      setEditing(null);
      setQuery("");
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível salvar a marca"));
    } finally {
      setBusy(false);
    }
  };

  const doRemove = async () => {
    if (!toDelete) return;
    try {
      await mut.remove.mutateAsync(toDelete);
      toast.success("Marca excluída");
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível excluir"));
    }
    setToDelete(null);
  };
  const deleting = brands.find((b) => b.name === toDelete);

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-border bg-card">
        <div className="flex items-center gap-2 px-4 pt-4">
          <h2 className="text-[15px] font-bold text-foreground">Marcas</h2>
          {!grouped && (
            <Button
              variant="outline"
              onClick={() => openNew(null)}
              className="ml-auto h-11 rounded-[10px] border-border bg-transparent px-3 text-[13px] font-bold sm:h-9"
            >
              <Plus className="mr-1 h-4 w-4 text-primary" /> Nova marca
            </Button>
          )}
        </div>
        <div className="px-4 py-3">
          <label className="flex h-10 items-center gap-2 rounded-[10px] border border-border bg-background/60 px-3 transition focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && q && !exists) openNew(null, query.trim());
                if (e.key === "Escape") setQuery("");
              }}
              placeholder="Buscar marca…"
              aria-label="Buscar marca"
              className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] font-medium text-foreground outline-none placeholder:text-muted-foreground/70"
            />
          </label>
          {q && !exists && (
            <button
              type="button"
              onClick={() => openNew(null, query.trim())}
              className="mt-2 flex min-h-11 w-full items-center gap-2.5 rounded-[10px] bg-primary/[0.08] px-3 text-left text-[13px] font-semibold text-foreground transition hover:bg-primary/[0.14]"
            >
              <span className="grid h-6 w-6 place-items-center rounded-md bg-primary text-primary-foreground">
                <Plus className="h-3 w-3" />
              </span>
              Criar marca “{query.trim()}”
            </button>
          )}
        </div>

        {!hasCategory && (
          <p className="mx-4 mb-3 rounded-[10px] border border-border bg-background/40 px-3 py-2.5 text-[12.5px] text-muted-foreground">
            Para separar as marcas por categoria, o banco ainda precisa do campo de categoria da
            marca.
          </p>
        )}

        {/* Marcas ainda sem categoria ficam aqui em cima; tocar abre a escolha da categoria. */}
        {loose.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 px-4 pb-4">
            {loose.map((b) => (
              <BrandChip key={b.name} brand={b} onClick={() => openEdit(b)} />
            ))}
          </div>
        ) : (
          !grouped && (
            <p className="px-4 pb-4 text-center text-[13px] text-muted-foreground">
              {brands.length ? "Nenhuma marca encontrada." : "Nenhuma marca ainda."}
            </p>
          )
        )}
      </section>

      {grouped &&
        roots.map((n) => {
          const list = visible.filter((b) => b.categoryId === n.id);
          if (q && list.length === 0) return null;
          return (
            <section key={n.id} className="rounded-xl border border-border bg-card pb-4">
              <div className="flex min-h-12 items-center gap-2.5 px-4 pt-1">
                <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-primary/15 text-[#6db5f7]">
                  <CategoryIcon name={n.icon} className="h-[18px] w-[18px]" />
                </span>
                <h3 className="min-w-0 truncate text-[13.5px] font-extrabold text-foreground">
                  {n.name}
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5 px-4">
                {list.map((b) => (
                  <BrandChip key={b.name} brand={b} onClick={() => openEdit(b)} />
                ))}
                <button
                  type="button"
                  onClick={() => openNew(n.id)}
                  aria-label={`Nova marca em ${n.name}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-border px-3 text-[12.5px] font-bold text-[#6db5f7] transition hover:bg-primary/10 sm:min-h-9"
                >
                  <Plus className="h-3.5 w-3.5" /> Marca
                </button>
              </div>
            </section>
          );
        })}

      <Dialog open={!!editing} onOpenChange={(o) => !o && !busy && setEditing(null)}>
        <DialogContent className="admin-shell-content max-w-[440px] overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl">
          <DialogHeader className="px-5 pb-1 pt-5">
            <DialogTitle className="text-[17px] font-extrabold text-foreground">
              {editing?.orig === null ? "Nova marca" : "Editar marca"}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              className="space-y-4 px-5 pb-2"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <div className="space-y-1.5">
                <Label
                  htmlFor="brand-name"
                  className="text-[12.5px] font-bold text-muted-foreground"
                >
                  Nome
                </Label>
                <Input
                  id="brand-name"
                  autoFocus
                  value={editing.name}
                  placeholder="Ex.: Lattafa"
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="h-11 rounded-[10px] border-border bg-background/60 text-[14px] font-semibold text-foreground"
                />
              </div>
              {grouped && (
                <div className="space-y-1.5">
                  <p className="text-[12.5px] font-bold text-muted-foreground">Categoria</p>
                  <div role="radiogroup" aria-label="Categoria" className="grid grid-cols-2 gap-2">
                    {roots.map((n) => {
                      const on = editing.categoryId === n.id;
                      return (
                        <button
                          key={n.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setEditing({ ...editing, categoryId: n.id })}
                          className={cn(
                            "flex min-h-[56px] min-w-0 items-center gap-2.5 rounded-xl border-[1.5px] px-3 text-left text-[13.5px] font-bold text-foreground transition",
                            on
                              ? "border-primary bg-primary/[0.07]"
                              : "border-border bg-[#12161b] hover:border-[#3a4552]",
                          )}
                        >
                          <span
                            className={cn(
                              "grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px]",
                              on
                                ? "bg-primary/15 text-[#6db5f7]"
                                : "bg-[#1c232b] text-muted-foreground",
                            )}
                          >
                            <CategoryIcon name={n.icon} className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 truncate">{n.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <button type="submit" hidden aria-hidden tabIndex={-1} />
            </form>
          )}
          <DialogFooter className="flex-row items-center gap-2 px-5 pb-5 pt-2 sm:justify-start">
            {editing?.orig ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setToDelete(editing.orig);
                  setEditing(null);
                }}
                className="h-11 rounded-[10px] px-2.5 font-bold text-[#f87171] hover:bg-[#f87171]/10 hover:text-[#f87171]"
              >
                <Trash2 className="mr-1.5 h-4 w-4" /> Excluir
              </Button>
            ) : null}
            <span className="flex-1" />
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
              className="h-11 rounded-[10px] border-border bg-transparent px-4 font-bold"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={save}
              disabled={!canSave}
              className="h-11 rounded-[10px] px-6 font-extrabold"
            >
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
    </div>
  );
}

function BrandChip({ brand, onClick }: { brand: BrandItem; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-border bg-[#12171c] py-1 pl-1 pr-3 text-[12.5px] font-bold text-foreground transition hover:border-[#3a4552] hover:bg-[#1a2027] sm:min-h-9"
    >
      <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-secondary text-[9.5px] font-extrabold text-foreground/80">
        {initials(brand.name)}
      </span>
      <span className="truncate">{brand.name}</span>
    </button>
  );
}
