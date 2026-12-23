import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { errorMessage, normalizeSearch, plural, RowButton } from "@/components/admin/category-ui";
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
import { useCatalogCategories, useCatalogCategoryMutations } from "@/hooks/useDb";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/catalog/category-icons";
import { MAX_CATEGORY_DEPTH, buildCategoryTree, subtreeIds, type CategoryNode } from "@/utils/category-tree";
import type { Product } from "@/types";

const LEVEL_NAME = ["categoria", "subcategoria", "sub da subcategoria"];
const LEVEL_PLURAL = ["categorias", "subcategorias", "subs da subcategoria"];

type Editor =
  | { mode: "create"; parent: CategoryNode | null }
  | { mode: "edit"; node: CategoryNode };

/**
 * Árvore de categorias da loja: buscar, criar pela busca (Enter), renomear, trocar ícone,
 * reordenar e excluir (até 3 níveis). `newRequest` muda quando o botão "Nova categoria" da página é usado.
 */
export function CategoryTreePanel({ products, newRequest = 0 }: { products: Product[]; newRequest?: number }) {
  const { data: list = [], isLoading } = useCatalogCategories();
  const mut = useCatalogCategoryMutations();
  const tree = useMemo(() => buildCategoryTree(list), [list]);

  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editor, setEditor] = useState<Editor | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("tag");
  const [toDelete, setToDelete] = useState<CategoryNode | null>(null);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // "Nova categoria" no topo da página: leva à busca; o que for digitado vira a categoria com Enter.
  useEffect(() => {
    if (newRequest > 0) searchRef.current?.focus();
  }, [newRequest]);

  const q = normalizeSearch(query.trim());
  const matches = (n: CategoryNode): boolean =>
    normalizeSearch(n.name).includes(q) || n.children.some(matches);
  const exactRoot = tree.some((n) => normalizeSearch(n.name) === q);
  const canCreate = q.length >= 2 && !exactRoot;

  const createFromSearch = async () => {
    const v = query.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    if (!canCreate || mut.create.isPending) return;
    try {
      await mut.create.mutateAsync({ name: v, icon: "tag", parentId: null, position: (tree.at(-1)?.position ?? 0) + 1 });
      toast.success(`Categoria “${v}” criada`, { description: "Use o lápis para trocar o ícone." });
      setQuery("");
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível criar"));
    }
  };

  const countOf = (n: CategoryNode) => {
    const ids = new Set(subtreeIds(n));
    return products.filter((p) => p.categoryId && ids.has(p.categoryId)).length;
  };

  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const startCreate = (parent: CategoryNode | null) => {
    setEditor({ mode: "create", parent });
    setName("");
    setIcon(parent?.icon ?? "tag");
  };
  const startEdit = (node: CategoryNode) => {
    setEditor({ mode: "edit", node });
    setName(node.name);
    setIcon(node.icon);
  };

  const siblingsOf = (node: CategoryNode | null): CategoryNode[] => {
    if (!node) return tree;
    const find = (ns: CategoryNode[]): CategoryNode | undefined =>
      ns.find((n) => n.id === node.id) ?? ns.map((n) => find(n.children)).find(Boolean);
    return find(tree)?.children ?? [];
  };
  const parentOf = (node: CategoryNode): CategoryNode | null => {
    const find = (ns: CategoryNode[]): CategoryNode | undefined =>
      ns.find((n) => n.id === node.parentId) ?? ns.map((n) => find(n.children)).find(Boolean);
    return node.parentId ? (find(tree) ?? null) : null;
  };

  const save = async () => {
    if (!editor) return;
    const v = name.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    const siblings = editor.mode === "create" ? siblingsOf(editor.parent) : siblingsOf(parentOf(editor.node));
    const dup = siblings.some(
      (s) => s.name.toLowerCase() === v.toLowerCase() && (editor.mode === "create" || s.id !== editor.node.id),
    );
    if (dup) return toast.error("Já existe uma categoria com esse nome aqui");
    try {
      if (editor.mode === "create") {
        await mut.create.mutateAsync({
          name: v,
          icon,
          parentId: editor.parent?.id ?? null,
          position: (siblings.at(-1)?.position ?? 0) + 1,
        });
        if (editor.parent) setOpen((s) => new Set(s).add(editor.parent!.id));
        toast.success(editor.parent ? "Subcategoria criada" : "Categoria criada");
      } else {
        await mut.update.mutateAsync({ id: editor.node.id, patch: { name: v, icon } });
        toast.success("Categoria salva");
      }
      setEditor(null);
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível salvar"));
    }
  };

  const move = (node: CategoryNode, dir: -1 | 1) => {
    const siblings = siblingsOf(parentOf(node));
    const i = siblings.findIndex((s) => s.id === node.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= siblings.length) return;
    const ids = siblings.map((s) => s.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    mut.reorder.mutate(ids, { onError: () => toast.error("Não foi possível mudar a ordem") });
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await mut.remove.mutateAsync(toDelete.id);
      toast.success("Categoria excluída");
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível excluir"));
    }
    setToDelete(null);
  };

  const renderNode = (n: CategoryNode, siblings: CategoryNode[]) => {
    // Posição entre os irmãos de verdade, mesmo quando a busca esconde alguns.
    const index = siblings.findIndex((s) => s.id === n.id);
    const isOpen = q ? n.children.some(matches) : open.has(n.id);
    const kids = q ? n.children.filter(matches) : n.children;
    const count = countOf(n);
    const sub = n.depth > 1;
    return (
      <li key={n.id}>
        <div
          className="group flex min-h-[52px] items-center gap-2.5 border-t border-border/60 pr-2 transition-colors hover:bg-muted/10"
          style={{ paddingLeft: 12 + (n.depth - 1) * 32 }}
        >
          {n.children.length ? (
            <button
              type="button"
              onClick={() => toggle(n.id)}
              aria-label={isOpen ? `Recolher ${n.name}` : `Expandir ${n.name}`}
              aria-expanded={isOpen}
              className="tap grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted/30 hover:text-foreground"
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", !isOpen && "-rotate-90")} />
            </button>
          ) : (
            <span className="w-8 shrink-0" />
          )}
          <span
            className={cn(
              "grid shrink-0 place-items-center rounded-[9px] bg-[#16283a] text-[#6db5f7]",
              sub ? "h-7 w-7" : "h-8 w-8",
            )}
          >
            <CategoryIcon name={n.icon} className={sub ? "h-3.5 w-3.5" : "h-4 w-4"} />
          </span>
          <button
            type="button"
            onClick={() => (n.children.length ? toggle(n.id) : startEdit(n))}
            className="min-w-0 flex-1 text-left"
          >
            <span className={cn("block truncate text-foreground", sub ? "text-[13.5px] font-semibold" : "text-sm font-bold")}>
              {n.name}
            </span>
            <span className="num block text-[11.5px] text-muted-foreground">
              {n.children.length
                ? plural(n.children.length, LEVEL_NAME[n.depth], LEVEL_PLURAL[n.depth])
                : sub
                  ? `em ${parentOf(n)?.name ?? ""}`
                  : "Categoria"}
            </span>
          </button>
          <span className="num min-w-6 text-right text-[13px] text-muted-foreground" title={plural(count, "produto", "produtos")}>
            {count}
          </span>
          <div className="flex shrink-0 items-center md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100 md:has-[[data-state=open]]:opacity-100">
            {n.depth < MAX_CATEGORY_DEPTH && (
              <span className="hidden md:block">
                <RowButton label={`Nova ${LEVEL_NAME[n.depth]} em ${n.name}`} onClick={() => startCreate(n)}>
                  <Plus className="h-4 w-4" />
                </RowButton>
              </span>
            )}
            <span className="hidden md:block">
              <RowButton label={`Editar ${n.name}`} onClick={() => startEdit(n)}>
                <Pencil className="h-3.5 w-3.5" />
              </RowButton>
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Mais ações para ${n.name}`}
                  title="Mais ações"
                  className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground md:h-8 md:w-8"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {n.depth < MAX_CATEGORY_DEPTH && (
                  <DropdownMenuItem onSelect={() => startCreate(n)}>
                    <Plus className="mr-2 h-4 w-4" /> Nova {LEVEL_NAME[n.depth]}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => startEdit(n)}>
                  <Pencil className="mr-2 h-4 w-4" /> Renomear e trocar ícone
                </DropdownMenuItem>
                <DropdownMenuItem disabled={index === 0} onSelect={() => move(n, -1)}>
                  <ArrowUp className="mr-2 h-4 w-4" /> Mover para cima
                </DropdownMenuItem>
                <DropdownMenuItem disabled={index === siblings.length - 1} onSelect={() => move(n, 1)}>
                  <ArrowDown className="mr-2 h-4 w-4" /> Mover para baixo
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => setToDelete(n)}
                  className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Excluir…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {isOpen && kids.length > 0 && <ul>{kids.map((c) => renderNode(c, n.children))}</ul>}
      </li>
    );
  };

  const level = editor ? (editor.mode === "create" ? (editor.parent?.depth ?? 0) : editor.node.depth - 1) : 0;
  const visibleRoots = q ? tree.filter(matches) : tree;

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 px-4 pt-4">
        <h2 className="text-[15px] font-bold text-foreground">Categorias</h2>
        <span className="num text-[13px] text-muted-foreground/70">{list.length}</span>
      </div>
      <div className="px-4 py-3">
        <label className="flex h-11 items-center gap-2.5 rounded-[10px] border border-border bg-background/60 px-3 transition focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") createFromSearch();
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="Buscar ou criar categoria…"
            aria-label="Buscar ou criar categoria"
            maxLength={60}
            className="h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <span className="hidden rounded border border-border px-1.5 text-[11px] text-muted-foreground/70 sm:inline">
            Enter cria
          </span>
        </label>
      </div>

      {canCreate && (
        <button
          type="button"
          onClick={createFromSearch}
          disabled={mut.create.isPending}
          className="flex min-h-[52px] w-full items-center gap-2.5 border-t border-border/60 bg-primary/[0.08] px-4 text-left text-[13.5px] font-semibold text-foreground transition hover:bg-primary/[0.14]"
        >
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Plus className="h-3.5 w-3.5" />
          </span>
          Criar categoria “{query.trim()}”
          <span className="ml-auto text-[11px] text-primary">Enter</span>
        </button>
      )}

      {isLoading ? (
        <div className="border-t border-border/60 p-8 text-center text-sm text-muted-foreground">Carregando…</div>
      ) : tree.length === 0 ? (
        <div className="border-t border-border/60 p-8 text-center text-sm text-muted-foreground">
          Nenhuma categoria ainda. Digite um nome acima e aperte Enter.
        </div>
      ) : (
        <ul>{visibleRoots.map((n) => renderNode(n, tree))}</ul>
      )}

      <p className="hidden border-t border-border/60 px-4 py-3 text-xs text-muted-foreground/80 md:block">
        Até 3 níveis: categoria, subcategoria e sub da sub. Use “Mover” no menu ⋯ para mudar a ordem na loja.
      </p>

      <Dialog open={!!editor} onOpenChange={(o) => !o && setEditor(null)}>
        <DialogContent className="admin-shell-content overflow-hidden rounded-lg border-border bg-card p-0 shadow-2xl">
          <DialogHeader className="border-b border-border bg-card px-6 py-5">
            <DialogTitle className="font-display text-xl text-foreground">
              {editor?.mode === "edit" ? `Editar ${LEVEL_NAME[level]}` : `Nova ${LEVEL_NAME[level]}`}
            </DialogTitle>
            {editor?.mode === "create" && editor.parent && (
              <p className="text-xs text-muted-foreground">Dentro de: {editor.parent.name}</p>
            )}
          </DialogHeader>
          <div className="space-y-5 bg-card p-6">
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-muted-foreground">Nome</Label>
              <Input
                autoFocus
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && save()}
                placeholder={level === 0 ? "Ex.: Medicamentos" : level === 1 ? "Ex.: Vitaminas" : "Ex.: Vitamina C"}
                className="rounded-md border-border bg-muted/30 text-foreground focus:border-primary"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[13px] font-semibold text-muted-foreground">Ícone no menu da loja</Label>
              <div className="grid grid-cols-8 gap-1.5">
                {CATEGORY_ICONS.map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={icon === key}
                    onClick={() => setIcon(key)}
                    className={cn(
                      "grid aspect-square place-items-center rounded-lg border transition",
                      icon === key
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="border-t border-border bg-card px-6 py-4">
            <Button variant="ghost" onClick={() => setEditor(null)} className="rounded-md text-muted-foreground">
              Cancelar
            </Button>
            <Button
              onClick={save}
              disabled={mut.create.isPending || mut.update.isPending}
              className="rounded-md px-8 font-bold"
            >
              {editor?.mode === "edit" ? "Salvar" : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.children.length ? "As subcategorias dentro dela também serão apagadas. " : ""}
              {toDelete && countOf(toDelete) > 0
                ? `${plural(countOf(toDelete), "produto ficará", "produtos ficarão")} “Sem categoria” até você escolher outra.`
                : "Nenhum produto está nela."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
