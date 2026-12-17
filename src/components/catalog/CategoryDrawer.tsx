import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";

import { CategoryIcon } from "@/components/catalog/category-icons";
import { pathStartsWith, type CategoryNode } from "@/utils/category-tree";

/** Botão "Categorias" do catálogo: círculo azul com o ícone de menu dentro de uma pílula branca. */
export function CategoriesButton({ onClick, open }: { onClick: () => void; open: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-expanded={open}
      className="group inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full bg-card p-1 text-[14px] font-extrabold text-foreground shadow-[var(--shadow-subtle)] transition hover:shadow-[var(--shadow-soft)] sm:pr-5"
    >
      <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground transition group-hover:scale-105">
        <Menu className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />
      </span>
      <span className="sr-only sm:not-sr-only">Categorias</span>
    </button>
  );
}

/**
 * Menu lateral com a árvore de categorias (categoria › subcategoria › sub da sub).
 * Tocar no nome abre a categoria no catálogo; a seta ao lado mostra o que está dentro dela.
 */
export function CategoryDrawer({
  open,
  onClose,
  tree,
  activePath,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  tree: CategoryNode[];
  activePath: string[];
  onPick: (path: string[]) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // Ao abrir, já mostra aberto o caminho da categoria escolhida.
  useEffect(() => {
    if (!open) return;
    const ids = new Set<string>();
    const walk = (ns: CategoryNode[], prefix: string[]) => {
      for (const n of ns) {
        const path = [...prefix, n.name];
        if (activePath.length > path.length && pathStartsWith(activePath, path)) {
          ids.add(n.id);
          walk(n.children, path);
        }
      }
    };
    walk(tree, []);
    setExpanded(ids);
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const toggle = (id: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const isActive = (path: string[]) =>
    activePath.length === path.length && pathStartsWith(activePath, path);

  const renderNodes = (nodes: CategoryNode[], prefix: string[]) => (
    <ul className={prefix.length ? "ml-[29px] mt-0.5 space-y-0.5 border-l-2 border-border pl-2.5" : "space-y-1"}>
      {nodes.map((n) => {
        const path = [...prefix, n.name];
        const isOpen = expanded.has(n.id);
        const active = isActive(path);
        const inPath = !active && pathStartsWith(activePath, path);
        const top = n.depth === 1;
        return (
          <li key={n.id}>
            <div
              className={`flex items-center rounded-2xl transition ${
                active ? "bg-primary-soft" : "hover:bg-secondary"
              }`}
            >
              <button
                type="button"
                onClick={() => onPick(path)}
                aria-current={active ? "true" : undefined}
                className={`flex min-w-0 flex-1 items-center gap-3.5 text-left ${top ? "px-3 py-3" : "px-2.5 py-2.5"}`}
              >
                {top && (
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${
                      active || inPath ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"
                    }`}
                  >
                    <CategoryIcon name={n.icon} className="h-[18px] w-[18px]" />
                  </span>
                )}
                <span
                  className={`truncate ${
                    top ? "text-[15px] font-extrabold" : n.depth === 2 ? "text-[14px] font-bold" : "text-[13.5px] font-semibold"
                  } ${active || inPath ? "text-primary" : top ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {n.name}
                </span>
              </button>
              {n.children.length > 0 && (
                <button
                  type="button"
                  onClick={() => toggle(n.id)}
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? "Fechar" : "Ver"} subcategorias de ${n.name}`}
                  className="mr-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-card hover:text-foreground"
                >
                  <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                </button>
              )}
            </div>
            {isOpen && n.children.length > 0 && renderNodes(n.children, path)}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Categorias">
      <button
        type="button"
        aria-label="Fechar categorias"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-[#0f2740]/45 backdrop-blur-[2px] animate-in fade-in duration-200"
      />
      <aside className="absolute inset-y-0 left-0 flex w-[min(360px,88vw)] flex-col bg-card shadow-[var(--shadow-float)] animate-in slide-in-from-left duration-300">
        <div className="flex items-center gap-2 p-3">
          <button
            type="button"
            onClick={() => onPick([])}
            className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full bg-primary pl-1.5 pr-5 text-left text-[15px] font-extrabold text-primary-foreground shadow-[var(--shadow-soft)] transition hover:brightness-110"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15">
              <Menu className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />
            </span>
            <span className="truncate">Todas as categorias</span>
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 pt-1">
          {tree.length ? (
            renderNodes(tree, [])
          ) : (
            <p className="px-3 py-6 text-sm text-muted-foreground">Nenhuma categoria por aqui ainda.</p>
          )}
        </nav>
      </aside>
    </div>
  );
}
