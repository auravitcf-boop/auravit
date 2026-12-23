import { useState } from "react";
import { ChevronDown, X, CircleHelp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";
import { CategoryIcon } from "@/components/catalog/category-icons";
import { SortableProducts } from "@/components/admin/products/product-cards";

/** Etiqueta do filtro ativo, com × para limpar. */
export function FilterTag({
  label,
  n,
  color,
  onClear,
}: {
  label: string;
  n?: number;
  color?: string;
  onClear: () => void;
}) {
  return (
    <span className="inline-flex h-[34px] items-center gap-2 rounded-full border border-border bg-card pl-3 pr-1 text-[13px] font-bold text-foreground">
      {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
      {label}
      {n != null && <span className="num text-[11px] font-bold text-muted-foreground">{n}</span>}
      <button
        type="button"
        onClick={onClear}
        aria-label={`Limpar filtro ${label}`}
        className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

export type ProductGroup = {
  name: string;
  icon?: string;
  direct: Product[];
  subs: { name: string; items: Product[] }[];
};

/** Título de categoria com o ícone dela: o mesmo em "Todos" (um por bloco) e com uma categoria escolhida. */
export function CategoryTitle({ name, icon }: { name: string; icon?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-lg font-extrabold text-foreground">
      <span className="grid h-6 w-6 shrink-0 place-items-center text-[#6db5f7]">
        {name === "Sem categoria" ? (
          <CircleHelp className="h-5 w-5" />
        ) : (
          <CategoryIcon name={icon} className="h-5 w-5" />
        )}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

/** Categoria da lateral; `id` só existe para as cadastradas na árvore (essas podem mudar de ordem). */
export type SideCategory = {
  id: string | null;
  name: string;
  icon?: string;
  n: number;
  subs: { id: string | null; name: string; n: number }[];
};

/**
 * Um bloco por categoria, na ordem das categorias; dentro dele, os produtos na ordem da loja.
 * Em "Todos" cada categoria é um cartão em lista (subcategorias em faixas); com categoria escolhida, cartões.
 * Arrastar muda a ordem só dentro do mesmo bloco ou subcategoria.
 */
export function ProductGroups({
  groups,
  flat,
  list,
  onReorder,
  onEdit,
  onDelete,
  onView,
}: {
  groups: ProductGroup[];
  /** Categoria escolhida nos chips: sem o título da categoria. */
  flat?: boolean;
  /** Lista (linhas) em vez de grade (cartões). */
  list: boolean;
  onReorder: (before: string[], after: string[]) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
}) {
  const rowProps = { onReorder, onEdit, onDelete, onView };
  return (
    <div className="space-y-5">
      {groups.map((g) =>
        flat ? (
          <GroupBody key={g.name} group={g} list={list} {...rowProps} />
        ) : (
          <CategoryBlock key={g.name} group={g} list={list} {...rowProps} />
        ),
      )}
    </div>
  );
}

/** Produtos de uma categoria: em lista, um cartão com as subcategorias em faixas; em grade, cartões com o nome da subcategoria em cima. */
export function GroupBody({
  group,
  list,
  ...rowProps
}: {
  group: ProductGroup;
  list: boolean;
  onReorder: (before: string[], after: string[]) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
}) {
  if (list)
    return (
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <SortableProducts items={group.direct} list {...rowProps} />
        {group.subs.map((s, i) => (
          <div
            key={s.name}
            className={cn((group.direct.length > 0 || i > 0) && "border-t border-[#222931]")}
          >
            <div className="bg-[#141a20] px-4 py-2 text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">
              {s.name}
            </div>
            <SortableProducts items={s.items} list {...rowProps} />
          </div>
        ))}
      </div>
    );
  return (
    <div className="space-y-4">
      <SortableProducts items={group.direct} {...rowProps} />
      {group.subs.map((s) => (
        <div key={s.name} className="space-y-2">
          <p className="px-1 text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">
            {s.name}
          </p>
          <SortableProducts items={s.items} {...rowProps} />
        </div>
      ))}
    </div>
  );
}

export function CategoryBlock({
  group,
  list,
  ...rowProps
}: {
  group: ProductGroup;
  list: boolean;
  onReorder: (before: string[], after: string[]) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mb-2.5 flex min-h-11 w-full items-center gap-2 rounded-lg px-0.5 text-left"
      >
        <CategoryTitle name={group.name} icon={group.icon} />
        <ChevronDown
          className={cn(
            "ml-auto h-4 w-4 text-muted-foreground transition-transform",
            !open && "-rotate-90",
          )}
          aria-hidden
        />
      </button>
      {open && <GroupBody group={group} list={list} {...rowProps} />}
    </section>
  );
}

export function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full appearance-none rounded-lg border border-border bg-muted/20 pl-3 pr-8 text-sm text-foreground focus:bg-muted/30 focus:outline-none focus:ring-1 focus:ring-primary/20"
      >
        <option value="" className="bg-popover">
          Todas as {label.toLowerCase()}
        </option>
        {options.map((o) => (
          <option key={o} value={o} className="bg-popover">
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
    </div>
  );
}
