import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FolderPlus, LayoutGrid, Pencil, Plus, Trash2 } from "lucide-react";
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
import { useCatalogCategories, useCatalogCategoryMutations } from "@/hooks/useDb";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/catalog/category-icons";
import { MAX_CATEGORY_DEPTH, buildCategoryTree, subtreeIds, type CategoryNode } from "@/utils/category-tree";
import type { Product } from "@/types";

const LEVEL_NAME = ["categoria", "subcategoria", "sub da subcategoria"];

type Editor =
  | { mode: "create"; parent: CategoryNode | null }
  | { mode: "edit"; node: CategoryNode };

/** Árvore de categorias da loja: criar, renomear, trocar ícone, reordenar e excluir (até 3 níveis). */
export function CategoryTreePanel({ products }: { products: Product[] }) {
  const { data: list = [], isLoading } = useCatalogCategories();
  const mut = useCatalogCategoryMutations();
  const tree = useMemo(() => buildCategoryTree(list), [list]);

  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editor, setEditor] = useState<Editor | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("tag");
  const [toDelete, setToDelete] = useState<CategoryNode | null>(null);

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
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível salvar");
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
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível excluir");
    }
    setToDelete(null);
  };

  const renderNode = (n: CategoryNode, index: number, siblings: CategoryNode[]) => {
    const isOpen = open.has(n.id);
    const count = countOf(n);
    return (
      <li key={n.id}>
        <div
          className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2.5 py-2.5 pr-3 transition hover:bg-muted/10 sm:pr-5"
          style={{ paddingLeft: 12 + (n.depth - 1) * 28 }}
        >
          <button
            type="button"
            onClick={() => toggle(n.id)}
            disabled={!n.children.length}
            className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition hover:bg-muted/30 hover:text-foreground disabled:opacity-0"
            aria-label={isOpen ? "Recolher" : "Expandir"}
          >
            {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          <span
            className={cn(
              "grid shrink-0 place-items-center rounded-[10px]",
              n.depth === 1 ? "h-10 w-10 bg-[#15304a] text-[#6db5f7]" : "h-8 w-8 bg-primary/15 text-primary",
            )}
          >
            <CategoryIcon name={n.icon} className={n.depth === 1 ? "h-[18px] w-[18px]" : "h-4 w-4"} />
          </span>
          <button type="button" onClick={() => toggle(n.id)} className="min-w-0 text-left">
            <span className={cn("block truncate text-foreground", n.depth === 1 ? "text-sm font-bold" : "text-[13.5px] font-semibold")}>
              {n.name}
            </span>
            <span className="num block text-[11px] text-muted-foreground">
              {count} {count === 1 ? "produto" : "produtos"}
              {n.children.length ? ` · ${n.children.length} dentro` : ""}
            </span>
          </button>
          <div className="flex shrink-0 items-center">
            <IconBtn label="Subir" disabled={index === 0} onClick={() => move(n, -1)}>
              <ArrowUp className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Descer" disabled={index === siblings.length - 1} onClick={() => move(n, 1)}>
              <ArrowDown className="h-4 w-4" />
            </IconBtn>
            {n.depth < MAX_CATEGORY_DEPTH && (
              <IconBtn label={`Nova ${LEVEL_NAME[n.depth]} em ${n.name}`} onClick={() => startCreate(n)}>
                <Plus className="h-4 w-4" />
              </IconBtn>
            )}
            <IconBtn label="Editar" onClick={() => startEdit(n)}>
              <Pencil className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Excluir" danger onClick={() => setToDelete(n)}>
              <Trash2 className="h-4 w-4" />
            </IconBtn>
          </div>
        </div>
        {isOpen && n.children.length > 0 && (
          <ul className="border-l-2 border-border/50" style={{ marginLeft: 26 + (n.depth - 1) * 28 }}>
            {n.children.map((c, i) => renderNode(c, i, n.children))}
          </ul>
        )}
      </li>
    );
  };

  const level = editor ? (editor.mode === "create" ? (editor.parent?.depth ?? 0) : editor.node.depth - 1) : 0;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">Categorias da loja</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Até 3 níveis (categoria › subcategoria › sub da sub). Use as setas para mudar a ordem na loja.
          </p>
        </div>
        <Button onClick={() => startCreate(null)} className="h-9 shrink-0 rounded-[10px] px-4 font-extrabold">
          <FolderPlus className="mr-1.5 h-4 w-4" /> Nova categoria
        </Button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-muted-foreground">Carregando…</div>
      ) : tree.length === 0 ? (
        <div className="p-8 text-center text-sm text-muted-foreground">
          Nenhuma categoria ainda. Clique em “Nova categoria” para começar.
        </div>
      ) : (
        <ul className="divide-y divide-[#222931]">{tree.map((n, i) => renderNode(n, i, tree))}</ul>
      )}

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
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Nome</Label>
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
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Ícone no menu da loja
              </Label>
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
                ? `${countOf(toDelete)} produto(s) ficarão “Sem categoria” até você escolher outra.`
                : "Nenhum produto está nela."}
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

function IconBtn({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "rounded-lg p-2 text-muted-foreground transition disabled:pointer-events-none disabled:opacity-25",
        danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-accent hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
