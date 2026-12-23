import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, ChevronRight, Menu, Truck, UserRound, X } from "lucide-react";

import { CategoryIcon } from "@/components/catalog/category-icons";
import { useAppSettings, useCatalogCategories, useProducts } from "@/hooks/useDb";
import { buildCategoryTree, pathStartsWith, productCategoryPath, type CategoryNode } from "@/utils/category-tree";
import { slugify } from "@/utils/product-url";

/**
 * Categorias da loja com produto à venda, na ordem do admin, sem as que o admin tirou do menu.
 * Cada categoria leva só as subcategorias que também têm produto à venda.
 */
export function useStoreCategories(): CategoryNode[] {
  const { data: products = [] } = useProducts(true);
  const { data: cats = [] } = useCatalogCategories();
  const { data: settings } = useAppSettings();
  const hidden = settings?.catalogHiddenTabs;
  return useMemo(() => {
    const paths = products.filter((p) => p.available).map((p) => productCategoryPath(p, cats));
    const keep = (nodes: CategoryNode[], prefix: string[]): CategoryNode[] =>
      nodes
        .filter((n) => !(n.depth === 1 && hidden?.includes(n.name)))
        .filter((n) => paths.some((pp) => pathStartsWith(pp, [...prefix, n.name])))
        .map((n) => ({ ...n, children: keep(n.children, [...prefix, n.name]) }));
    return keep(buildCategoryTree(cats), []);
  }, [products, cats, hidden]);
}

function useGoToCategory() {
  const navigate = useNavigate();
  return (name: string) => {
    void (name ? navigate({ to: "/$", params: { _splat: slugify(name) } }) : navigate({ to: "/" }));
    window.scrollTo({ top: 0 });
  };
}

const rowClass =
  "flex w-full items-center gap-3 rounded-[13px] px-2.5 py-2 text-left text-[14.5px] font-bold text-foreground transition hover:bg-primary-soft";

function CategoryRows({ list, active, onPick }: { list: CategoryNode[]; active?: string; onPick: (name: string) => void }) {
  return (
    <>
      {list.map((c) => {
        const on = active?.toLowerCase() === c.name.toLowerCase();
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onPick(c.name)}
            aria-current={on ? "page" : undefined}
            className={`${rowClass} ${on ? "bg-primary-soft" : ""}`}
          >
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <CategoryIcon name={c.icon} className="h-[19px] w-[19px]" />
            </span>
            <span className="min-w-0 flex-1 truncate">{c.name}</span>
            <ChevronRight className={`h-4 w-4 shrink-0 ${on ? "text-primary" : "text-muted-foreground/60"}`} aria-hidden />
          </button>
        );
      })}
    </>
  );
}

/** "Categorias" no cabeçalho (computador): abre um cartão com as categorias, preso ao link. */
export function CategoriesNavMenu({ className = "", active }: { className?: string; active?: string }) {
  const list = useStoreCategories();
  const go = useGoToCategory();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (name: string) => {
    setOpen(false);
    go(name);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1 ${className} ${open || active ? "opacity-100" : ""}`}
      >
        Categorias
        <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <span aria-hidden className="fixed inset-0 -z-10 bg-[#0f2740]/30 animate-in fade-in duration-150" />
      )}
      {open && (
        <div
          role="menu"
          className="absolute left-1/2 top-[calc(100%+16px)] z-50 w-[300px] -translate-x-1/2 rounded-[20px] bg-card text-left shadow-[0_1px_2px_rgba(15,39,64,.06),0_24px_64px_-12px_rgba(15,39,64,.32)] animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <span aria-hidden className="absolute -top-[7px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 rounded-[3px] bg-card" />
          <div className="relative flex flex-col gap-0.5 p-2">
            {list.length ? (
              <CategoryRows list={list} active={active} onPick={pick} />
            ) : (
              <p className="px-3 py-4 text-sm font-semibold text-muted-foreground">Nenhuma categoria por aqui ainda.</p>
            )}
          </div>
          <div className="border-t border-border px-[18px] py-3">
            <button
              type="button"
              onClick={() => pick("")}
              className="inline-flex items-center gap-1.5 text-[13.5px] font-extrabold text-primary"
            >
              Ver todos os produtos <ArrowRight className="h-[15px] w-[15px]" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const capClass = "px-3 pb-1 pt-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground";

/** Botão de menu no celular: abre uma folha que sobe de baixo com as categorias, Rastrear pedido e Minha conta. */
export function CategoriesSheetButton({ className = "", active }: { className?: string; active?: string }) {
  const list = useStoreCategories();
  const go = useGoToCategory();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const pick = (name: string) => {
    setOpen(false);
    go(name);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={className}
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] text-foreground" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Fechar categorias"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-[#0f2740]/45 backdrop-blur-[2px] animate-in fade-in duration-200"
          />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-[26px] bg-card pb-[max(16px,env(safe-area-inset-bottom))] shadow-[var(--shadow-float)] animate-in slide-in-from-bottom duration-300">
            <span aria-hidden className="mx-auto mt-2.5 h-[5px] w-10 rounded-full bg-border" />
            <div className="flex items-center justify-between px-5 pb-2 pt-3">
              <p className="text-[19px] font-extrabold tracking-tight">Menu</p>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
                className="tap grid h-9 w-9 place-items-center rounded-full bg-secondary text-muted-foreground transition hover:text-foreground"
              >
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
            <nav className="flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain px-3">
              <p className={capClass}>Categorias</p>
              {list.length ? (
                <CategoryRows list={list} active={active} onPick={pick} />
              ) : (
                <p className="px-3 py-4 text-sm font-semibold text-muted-foreground">Nenhuma categoria por aqui ainda.</p>
              )}
              <p className={`${capClass} mt-1`}>Sua conta</p>
              {(
                [
                  ["/rastreio", Truck, "Rastrear pedido"],
                  ["/minha-conta", UserRound, "Minha conta"],
                ] as const
              ).map(([to, Icon, label]) => (
                <Link
                  key={to}
                  to={to}
                  search={to === "/rastreio" ? { pedido: "" } : undefined}
                  onClick={() => setOpen(false)}
                  className={rowClass}
                >
                  <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-secondary text-foreground/75">
                    <Icon className="h-[19px] w-[19px]" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden />
                </Link>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => pick("")}
              className="mx-4 mt-3 inline-flex h-[52px] items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-extrabold text-primary-foreground transition hover:bg-primary/90"
            >
              Ver todos os produtos <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
