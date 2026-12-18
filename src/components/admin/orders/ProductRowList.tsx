import { useEffect, useMemo, useRef, useState } from "react";
import { Package, Plus, Search } from "lucide-react";
import type { Product } from "@/types";
import { effectivePrice, hasAmpouleVariant } from "@/types";
import { brl } from "@/utils/format";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCatalogCategories } from "@/hooks/useDb";
import { CategoryIcon } from "@/components/catalog/category-icons";
import { buildCategoryTree, pathStartsWith, productCategoryPath } from "@/utils/category-tree";

type Variant = "box" | "unit";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Produtos do novo pedido: trilho de ícones das categorias à esquerda e abas das subcategorias em cima.
 * Tocar no ícone mostra tudo da categoria; tocar numa aba filtra (tocar de novo na aba volta para tudo).
 * Abre em Emagrecimento › Tirzepatida (carro-chefe); a busca procura em todos os produtos, ignorando o filtro.
 */
export function ProductRowList({
  products,
  counts,
  onPick,
}: {
  products: Product[];
  counts: Record<string, number>;
  onPick: (id: string, v: Variant) => void;
}) {
  const [term, setTerm] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  // null = ainda na escolha padrão (Emagrecimento › Tirzepatida), resolvida quando as categorias chegam
  const [sel, setSel] = useState<string[] | null>(null);
  const { data: cats = [] } = useCatalogCategories();
  // Roda do mouse rola a linha de produtos para o lado; nas pontas, deixa a página rolar normalmente.
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.shiftKey) return;
      if (el.scrollWidth <= el.clientWidth) return; // sem rolagem lateral (ex.: celular em grade)
      const max = el.scrollWidth - el.clientWidth;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  const t = term.trim().toLowerCase();
  const available = products.filter((p) => p.available);

  const paths = useMemo(
    () => new Map(available.map((p) => [p.id, productCategoryPath(p, cats)])),
    [available, cats],
  );
  // Só categorias e subcategorias que têm produto à venda
  const tree = useMemo(() => {
    const has = (path: string[]) => [...paths.values()].some((pp) => pathStartsWith(pp, path));
    return buildCategoryTree(cats)
      .filter((n) => has([n.name]))
      .map((n) => ({ ...n, children: n.children.filter((c) => has([n.name, c.name])) }));
  }, [cats, paths]);

  const fallback = useMemo(() => {
    const top = tree.find((n) => norm(n.name).includes("emagrec")) ?? tree[0];
    if (!top) return [];
    const sub = top.children.find((c) => norm(c.name).includes("tirzepat"));
    return sub ? [top.name, sub.name] : [top.name];
  }, [tree]);
  const active = sel && tree.some((n) => n.name === sel[0]) ? sel : fallback;
  const activeTop = tree.find((n) => n.name === active[0]);

  const list = available.filter((p) =>
    t
      ? p.name.toLowerCase().includes(t) || (p.brand ?? "").toLowerCase().includes(t)
      : !active.length || pathStartsWith(paths.get(p.id) ?? [], active),
  );
  const countIn = (path: string[]) => [...paths.values()].filter((pp) => pathStartsWith(pp, path)).length;
  const showRail = !t && tree.length > 0;

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar produto por nome ou marca..."
          className="h-[46px] rounded-full border-border bg-[#12161b] pl-11 shadow-none"
        />
      </div>
      <div className={cn("min-w-0", showRail && "gap-3 sm:grid sm:grid-cols-[54px_minmax(0,1fr)]")}>
        {showRail && (
          // Trilho R6: só o ícone da categoria em quadrados soltos; o nome aparece ao passar o mouse
          <nav
            aria-label="Categorias"
            className="mb-3 flex gap-2 overflow-x-auto sm:mb-0 sm:flex-col sm:self-start sm:overflow-visible custom-scrollbar"
          >
            {tree.map((n) => {
              const on = n.name === active[0];
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSel([n.name])}
                  aria-current={on ? "true" : undefined}
                  aria-label={n.name}
                  title={n.name}
                  className={cn(
                    "grid h-[54px] w-[54px] shrink-0 place-items-center rounded-[14px] border transition",
                    on
                      ? "border-primary bg-[#12273b] text-primary"
                      : "border-border bg-[#12161b] text-muted-foreground hover:border-[#3a434e] hover:text-foreground",
                  )}
                >
                  <CategoryIcon name={n.icon} className="h-6 w-6" />
                </button>
              );
            })}
          </nav>
        )}
        {/* Coluna em pé: a área dos produtos vai até o fim do trilho, com ou sem abas de subcategoria */}
        <div className="min-w-0 sm:flex sm:flex-col">
          {showRail && activeTop && activeTop.children.length > 0 && (
            <div
              role="tablist"
              aria-label={`Subcategorias de ${activeTop.name}`}
              className="mb-3 flex gap-5 overflow-x-auto overflow-y-hidden border-b border-border [scrollbar-width:none]"
            >
              {activeTop.children.map((c) => {
                const on = active[1] === c.name;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setSel(on ? [activeTop.name] : [activeTop.name, c.name])}
                    className={cn(
                      "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-sm font-semibold transition",
                      on ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {c.name}
                    <span className="num ml-1.5 text-[11px] font-medium opacity-55">
                      {countIn([activeTop.name, c.name])}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {/* Sem subcategoria: a linha de abas mostra o nome da categoria (com a quantidade), no mesmo padrão,
              para a área dos produtos ficar embaixo, do mesmo tamanho e na mesma altura de quando há abas */}
          {showRail && activeTop && activeTop.children.length === 0 && (
            <div className="mb-3 flex border-b border-border">
              <span className="-mb-px whitespace-nowrap border-b-2 border-transparent pb-2.5 pt-1 text-sm font-semibold text-muted-foreground">
                {activeTop.name}
                <span className="num ml-1.5 text-[11px] font-medium opacity-55">{countIn([activeTop.name])}</span>
              </span>
            </div>
          )}
      <div ref={rowRef} className="grid min-w-0 grid-cols-2 gap-3 rounded-xl bg-[#12161b] p-3 sm:flex sm:flex-1 sm:items-center sm:gap-4 sm:overflow-x-auto sm:p-4 custom-scrollbar">
        {list.map((p) => {
          const count = counts[p.id] ?? 0;
          // Mesmo preço do checkout: promocional quando preenchido e menor que a venda.
          const opts: { id: Variant; label: string; price: number; listPrice: number }[] = [
            { id: "box", label: "Caixa", price: effectivePrice(p.price, p.promoPrice), listPrice: p.price },
          ];
          if (hasAmpouleVariant(p) && p.ampoulePrice != null)
            opts.push({
              id: "unit",
              label: "Ampola",
              price: effectivePrice(p.ampoulePrice, p.ampoulePromoPrice),
              listPrice: p.ampoulePrice,
            });
          return (
            <Popover key={p.id} open={openId === p.id} onOpenChange={(o) => setOpenId(o ? p.id : null)}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={p.name}
                  title={p.name}
                  className="group flex h-auto w-full min-w-0 shrink-0 flex-col gap-2 p-0 text-left shadow-none hover:bg-transparent sm:w-[150px]"
                >
                  <span
                    className={cn(
                      "relative block aspect-square w-full rounded-2xl border-2 bg-tile transition-all group-hover:border-primary/60",
                      openId === p.id || count > 0 ? "border-primary" : "border-transparent",
                    )}
                  >
                    {/* Foto fora do fluxo: o quadrado não cresce com fotos altas (ex.: seringa).
                        Margem igual em volta de todas (14%): fotos recortadas rente (Thera, perfumes,
                        Retatrutida) não encostam na borda nem são cortadas pelo canto arredondado. */}
                    {/* Sem grid aqui: num grid a foto ficava do tamanho original e era cortada (ex.: Thera). */}
                    <span className="absolute inset-0 block overflow-hidden rounded-[14px] p-[14%]">
                      {p.image ? (
                        <img src={p.image} alt={p.name} loading="lazy" className="block h-full w-full object-contain" />
                      ) : (
                        <span className="grid h-full w-full place-items-center">
                          <Package className="h-7 w-7 text-muted-foreground" />
                        </span>
                      )}
                    </span>
                    {count > 0 && (
                      <span className="num absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                        {count}
                      </span>
                    )}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 rounded-2xl p-2" align="center">
                <div className="px-2 pb-2 pt-1">
                  <div className="text-sm font-bold text-foreground">{p.name}</div>
                  {p.brand && <div className="text-[11px] text-muted-foreground">{p.brand}</div>}
                </div>
                <div className="space-y-1.5">
                  {opts.map((o) => (
                    <Button
                      key={o.id}
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        onPick(p.id, o.id);
                        setOpenId(null);
                      }}
                      className="flex h-auto min-h-11 w-full items-center justify-between rounded-xl border border-border bg-transparent px-3 py-2.5 text-left transition hover:border-primary hover:bg-[#12273b]"
                    >
                      <span>
                        <span className="block text-sm font-bold text-foreground">{o.label}</span>
                        <span className="num block text-xs text-muted-foreground">
                          {o.listPrice > o.price && (
                            <span className="mr-1 line-through opacity-70">{brl(o.listPrice)}</span>
                          )}
                          {brl(o.price)}
                        </span>
                      </span>
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground">
                        <Plus className="h-4 w-4" />
                      </span>
                    </Button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          );
        })}
        {list.length === 0 && (
          <div className="col-span-2 w-full py-10 text-center text-sm text-muted-foreground">
            Nenhum produto encontrado
          </div>
        )}
      </div>
        </div>
      </div>
    </div>
  );
}
