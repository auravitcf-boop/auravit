import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { ChevronLeft, ChevronRight, Heart, LogIn, Package, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, UserRound } from "lucide-react";


import { Logo } from "@/components/brand/Logo";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then(m => ({ default: m.CartDrawer })));
const AccountDrawer = lazy(() => import("@/components/account/AccountDrawer").then(m => ({ default: m.AccountDrawer })));
import { useMyClient, useProducts } from "@/hooks/useDb";

import { useAuth } from "@/hooks/useAuth";
import { useCartCount } from "@/hooks/useCart";

const PAGE_SIZE_OPTIONS = [12, 24, 48, 96] as const;
const SORT_OPTIONS = [
  { value: "name-asc", label: "Nome (A–Z)" },
  { value: "name-desc", label: "Nome (Z–A)" },
  { value: "price-asc", label: "Menor preço" },
  { value: "price-desc", label: "Maior preço" },
] as const;

const catalogSearchSchema = z.object({
  q: fallback(z.string(), "").default(""),
  cat: fallback(z.string(), "Todos").default("Todos"),
  sub: fallback(z.string(), "").default(""),
  brand: fallback(z.string(), "").default(""),
  sort: fallback(z.string(), "name-asc").default("name-asc"),
  page: fallback(z.number().int(), 1).default(1),
  size: fallback(z.number().int(), 24).default(24),
});
type CatalogSearch = z.infer<typeof catalogSearchSchema>;



export const Route = createFileRoute("/")({
  validateSearch: zodValidator(catalogSearchSchema),
  head: () => ({
    meta: [
      { title: "Auravit — Catálogo premium e pedidos por WhatsApp" },
      {
        name: "description",
        content:
          "Auravit: catálogo premium de saúde e performance com pedidos diretos pelo WhatsApp. Explore produtos por ampola ou caixa com preços atualizados.",
      },
      { property: "og:title", content: "Auravit — Catálogo premium e pedidos por WhatsApp" },
      {
        property: "og:description",
        content:
          "Catálogo Auravit: ampolas e caixas de saúde e performance com pedido rápido pelo WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://sunny-loops-hub.lovable.app/" },
      { property: "og:site_name", content: "Auravit" },
      { property: "og:locale", content: "pt_BR" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Auravit — Catálogo premium e pedidos por WhatsApp" },
      { name: "twitter:description", content: "Catálogo Auravit: ampolas e caixas de saúde e performance com pedido rápido pelo WhatsApp." },
    ],
    links: [{ rel: "canonical", href: "https://sunny-loops-hub.lovable.app/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Auravit",
          url: "https://sunny-loops-hub.lovable.app/",
          inLanguage: "pt-BR",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://sunny-loops-hub.lovable.app/?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        }),
      },
    ],
  }),
  component: CatalogPage,
});


function CatalogPage() {
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });

  const query = search.q;
  const category = search.cat;
  const subcategory = search.sub;
  const brand = search.brand;
  const sort = SORT_OPTIONS.some((o) => o.value === search.sort) ? search.sort : "name-asc";
  const page = Math.max(1, search.page);
  const pageSize = PAGE_SIZE_OPTIONS.includes(search.size as typeof PAGE_SIZE_OPTIONS[number])
    ? search.size
    : 24;


  // Local input for search debounce
  const [queryInput, setQueryInput] = useState(query);
  useEffect(() => { setQueryInput(query); }, [query]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (queryInput !== query) {
        navigate({ search: (prev: CatalogSearch) => ({ ...prev, q: queryInput, page: 1 }), replace: true });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [queryInput, query, navigate]);

  const setCategory = (c: string) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, cat: c, sub: "", page: 1 }) });
  const setSubcategory = (s: string) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, sub: s, page: 1 }) });
  const setBrand = (b: string) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, brand: b, page: 1 }) });
  const setPage = (p: number) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, page: p }) });
  const setPageSize = (s: number) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, size: s, page: 1 }), replace: true });
  const setSort = (s: string) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, sort: s, page: 1 }) });

  const clearFilters = () =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, q: "", cat: "Todos", sub: "", brand: "", page: 1 }) });


  const cartCount = useCartCount();
  const { session, isAdmin } = useAuth();
  const { data: client } = useMyClient();

  const { data: products = [], isPending } = useProducts(true);

  const visible = useMemo(() => products.filter((p) => p.publicVisible), [products]);
  const categories = useMemo(
    () => ["Todos", ...Array.from(new Set(visible.map((p) => p.category).filter(Boolean)))],
    [visible],
  );
  const subcategories = useMemo(() => {
    const scope = category === "Todos" ? visible : visible.filter((p) => p.category === category);
    return Array.from(new Set(scope.map((p) => p.subcategory).filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [visible, category]);
  const brands = useMemo(
    () => Array.from(new Set(visible.map((p) => p.brand).filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [visible],
  );
  const filtered = useMemo(() => {
    const list = visible.filter((p) => {
      const matchCat = category === "Todos" || p.category === category;
      const matchSub = !subcategory || p.subcategory === subcategory;
      const matchBrand = !brand || p.brand === brand;
      const matchQ = query.trim().length === 0 ? true
        : `${p.name} ${p.description} ${p.category} ${p.subcategory} ${p.brand}`.toLowerCase().includes(query.toLowerCase());
      return matchCat && matchSub && matchBrand && matchQ;
    });
    const sorted = [...list];
    switch (sort) {
      case "name-desc":
        sorted.sort((a, b) => b.name.localeCompare(a.name, "pt-BR")); break;
      case "price-asc":
        sorted.sort((a, b) => (a.price ?? 0) - (b.price ?? 0)); break;
      case "price-desc":
        sorted.sort((a, b) => (b.price ?? 0) - (a.price ?? 0)); break;
      default:
        sorted.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    }
    return sorted;
  }, [visible, category, subcategory, brand, query, sort]);


  const hasActiveFilters = category !== "Todos" || subcategory !== "" || brand !== "" || query.trim().length > 0;

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const paginated = useMemo(
    () => filtered.slice(pageStart, pageStart + pageSize),
    [filtered, pageStart, pageSize],
  );

  useEffect(() => {
    if (page > totalPages) {
      navigate({ search: (prev: CatalogSearch) => ({ ...prev, page: totalPages }), replace: true });
    }
  }, [page, totalPages, navigate]);




  const showToolbar = filtered.length > 0;
  const filtersPanel = (
    <FiltersPanel
      query={queryInput}
      onQueryChange={setQueryInput}
      category={category}
      categories={categories}
      visible={visible}
      onCategory={setCategory}
      subcategory={subcategory}
      subcategories={subcategories}
      onSubcategory={setSubcategory}
      brand={brand}
      brands={brands}
      onBrand={setBrand}
      hasActiveFilters={hasActiveFilters}
      onClear={() => { clearFilters(); setQueryInput(""); }}
    />
  );

  return (
    <div className="min-h-screen" style={{ fontFamily: "var(--font-catalog)" }}>
      <header className="sticky top-0 z-30 border-b border-border/40 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-6 py-4 sm:px-10">
          <Logo />
          <nav className="flex items-center gap-1 sm:gap-1.5">
            <NavItem as="a" href="#catalogo" icon={<Search className="h-4 w-4" />} label="Catálogo" />
            <NavItem
              as="button"
              onClick={() => setCartOpen(true)}
              icon={<ShoppingBag className="h-4 w-4" />}
              label="Carrinho"
              badge={cartCount > 0 ? cartCount : undefined}
            />
            {session ? (
              <>
                <NavItem as="link" to="/minha-conta" search={{ tab: "favorites" }} icon={<Heart className="h-4 w-4" />} label="Favoritos" />
                <NavItem as="link" to="/minha-conta" search={{ tab: "orders" }} icon={<Package className="h-4 w-4" />} label="Meus pedidos" />
                <NavItem as="button" onClick={() => setAccountOpen(true)} icon={<UserRound className="h-4 w-4" />} label="Minha conta" />
                {isAdmin && (
                  <NavItem as="link" to="/admin" icon={<ShieldCheck className="h-4 w-4" />} label="Admin" accent />
                )}
              </>
            ) : (
              <NavItem as="link" to="/auth" icon={<LogIn className="h-4 w-4" />} label="Entrar" />
            )}
          </nav>
        </div>
      </header>

      <section id="catalogo" className="mx-auto max-w-[1400px] px-6 pt-12 pb-6 sm:px-10 sm:pt-16">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.28em] text-primary/80">
          <Greeting name={client?.name ?? null} />
        </p>
        <h1
          className="mt-4 max-w-3xl text-4xl leading-[1.02] text-foreground sm:text-6xl md:text-7xl"
          style={{ fontFamily: "var(--font-editorial)", fontWeight: 400, letterSpacing: "-0.02em" }}
        >
          Catálogo de <em className="italic text-primary/90">alta performance</em>.
        </h1>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
          Formulações e produtos curados de saúde e performance com pedido direto pelo WhatsApp.
          Explore por categoria, marca ou termo — ordene por preço e monte seu pedido.
        </p>
      </section>

      <section className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 px-6 pb-24 sm:px-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-8">{filtersPanel}</div>
        </aside>

        {/* Mobile: filter trigger sheet */}
        <div className="lg:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <button className="inline-flex w-full items-center justify-between gap-2 border border-border/70 bg-white/80 px-4 py-3 text-sm font-medium text-foreground">
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4" /> Filtros
                </span>
                {hasActiveFilters && (
                  <span className="rounded-none bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-primary-foreground">
                    ativos
                  </span>
                )}
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto p-6" style={{ fontFamily: "var(--font-catalog)" }}>
              <SheetHeader className="mb-6 space-y-1 p-0 text-left">
                <SheetTitle
                  className="text-2xl"
                  style={{ fontFamily: "var(--font-editorial)", fontWeight: 400 }}
                >
                  Filtros
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Refine o catálogo por categoria, subcategoria ou marca.
                </SheetDescription>
              </SheetHeader>
              {filtersPanel}
            </SheetContent>
          </Sheet>
        </div>

        {/* Main column */}
        <div className="min-w-0">
          {showToolbar && (
            <div className="mb-10 flex flex-col gap-4 border-b border-border/50 pb-6 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                Exibindo <span className="num text-foreground">{Math.min(pageSize, filtered.length - pageStart)}</span>{" "}
                de <span className="num text-foreground">{filtered.length}</span>{" "}
                {filtered.length === 1 ? "produto" : "produtos"}
              </span>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <label className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
                    Ordenar
                  </span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    className="cursor-pointer border-0 border-b border-transparent bg-transparent pr-2 text-sm font-medium text-foreground focus:border-primary focus:outline-none"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <span className="hidden h-4 w-px bg-border/60 sm:inline-block" />
                <label className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
                    Por página
                  </span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="num cursor-pointer border-0 border-b border-transparent bg-transparent pr-2 text-sm font-medium text-foreground focus:border-primary focus:outline-none"
                  >
                    {PAGE_SIZE_OPTIONS.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {isPending && products.length === 0 ? (
            <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="border border-border/60 bg-white/50 p-14 text-center">
              <p
                className="text-3xl text-foreground"
                style={{ fontFamily: "var(--font-editorial)", fontWeight: 400 }}
              >
                Nenhum resultado
              </p>
              <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
                Não encontramos produtos com essa combinação de filtros. Ajuste os critérios ou limpe os filtros para ver o catálogo completo.
              </p>
              {hasActiveFilters && (
                <button
                  onClick={() => { clearFilters(); setQueryInput(""); }}
                  className="mt-6 inline-flex items-center gap-2 bg-foreground px-5 py-3 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-background transition hover:bg-primary"
                >
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">
                {paginated.map((p, i) => (<ProductCard key={p.id} product={p} priority={i < 3} />))}
              </div>

              {totalPages > 1 && (
                <nav className="mt-16 flex items-center justify-between border-t border-border/50 pt-8" aria-label="Paginação">
                  <button
                    onClick={() => setPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage <= 1}
                    className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-muted-foreground transition hover:text-foreground disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" /> Anterior
                  </button>
                  <div className="flex items-center gap-4 sm:gap-6">
                    {pageNumbers(currentPage, totalPages).map((n, idx) =>
                      n === "…" ? (
                        <span key={`gap-${idx}`} className="text-sm text-muted-foreground/40">…</span>
                      ) : (
                        <button
                          key={n}
                          onClick={() => setPage(n)}
                          className={`num text-sm transition ${
                            n === currentPage
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground/60 hover:text-foreground"
                          }`}
                        >
                          {String(n).padStart(2, "0")}
                        </button>
                      ),
                    )}
                  </div>
                  <button
                    onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage >= totalPages}
                    className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-muted-foreground transition hover:text-foreground disabled:opacity-30"
                  >
                    Próxima <ChevronRight className="h-4 w-4" />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>

      <footer className="border-t border-border/40 py-10">
        <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-3 px-6 sm:flex-row sm:px-10">
          <Logo size={32} />
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link to="/privacidade" className="hover:text-foreground">
              Política de Privacidade
            </Link>
            <span className="hidden text-border sm:inline">·</span>
            <p>© {new Date().getFullYear()} Auravit. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>

      <Suspense fallback={null}>
        {cartOpen && <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />}
        {accountOpen && <AccountDrawer open={accountOpen} onClose={() => setAccountOpen(false)} />}
      </Suspense>
    </div>
  );
}

function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) out.push("…");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < total - 1) out.push("…");
  out.push(total);
  return out;
}

type FiltersPanelProps = {
  query: string;
  onQueryChange: (v: string) => void;
  category: string;
  categories: string[];
  visible: { category: string }[];
  onCategory: (v: string) => void;
  subcategory: string;
  subcategories: string[];
  onSubcategory: (v: string) => void;
  brand: string;
  brands: string[];
  onBrand: (v: string) => void;
  hasActiveFilters: boolean;
  onClear: () => void;
};

function FiltersPanel(props: FiltersPanelProps) {
  const {
    query, onQueryChange, category, categories, visible, onCategory,
    subcategory, subcategories, onSubcategory,
    brand, brands, onBrand, hasActiveFilters, onClear,
  } = props;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <SectionLabel>Busca</SectionLabel>
        <div className="relative">
          <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Nome, marca ou categoria..."
            className="w-full border-0 border-b border-border/70 bg-transparent py-2.5 pl-6 pr-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {categories.length > 1 && (
        <div className="space-y-3">
          <SectionLabel>Categoria</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => {
              const active = category === c;
              const count = c === "Todos" ? visible.length : visible.filter((p) => p.category === c).length;
              return (
                <button
                  key={c}
                  onClick={() => onCategory(c)}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border/60 bg-white/60 text-muted-foreground hover:border-foreground/50 hover:text-foreground"
                  }`}
                >
                  {c}
                  <span className={`num text-[9.5px] ${active ? "text-background/70" : "text-muted-foreground/60"}`}>
                    {String(count).padStart(2, "0")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {subcategories.length > 0 && (
        <div className="space-y-3">
          <SectionLabel>Subcategoria</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => onSubcategory("")}
              className={`border px-2.5 py-1 text-[11px] font-medium transition ${
                !subcategory
                  ? "border-foreground bg-foreground text-background"
                  : "border-border/60 bg-white/60 text-muted-foreground hover:border-foreground/50 hover:text-foreground"
              }`}
            >
              Todas
            </button>
            {subcategories.map((s) => (
              <button
                key={s}
                onClick={() => onSubcategory(s === subcategory ? "" : s)}
                className={`border px-2.5 py-1 text-[11px] font-medium transition ${
                  subcategory === s
                    ? "border-foreground bg-foreground text-background"
                    : "border-border/60 bg-white/60 text-muted-foreground hover:border-foreground/50 hover:text-foreground"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {brands.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <SectionLabel>Marcas</SectionLabel>
            <span className="num text-[10px] text-muted-foreground/50">
              {String(brands.length).padStart(2, "0")}
            </span>
          </div>
          <div className="space-y-1.5">
            <button
              onClick={() => onBrand("")}
              className={`flex w-full items-center justify-between border-l-2 py-1.5 pl-2.5 pr-1 text-left text-sm transition ${
                !brand
                  ? "border-l-primary font-medium text-foreground"
                  : "border-l-transparent text-muted-foreground hover:border-l-border hover:text-foreground"
              }`}
            >
              <span>Todas as marcas</span>
            </button>
            {brands.map((b) => (
              <button
                key={b}
                onClick={() => onBrand(b === brand ? "" : b)}
                className={`flex w-full items-center justify-between border-l-2 py-1.5 pl-2.5 pr-1 text-left text-sm transition ${
                  brand === b
                    ? "border-l-primary font-medium text-foreground"
                    : "border-l-transparent text-muted-foreground hover:border-l-border hover:text-foreground"
                }`}
              >
                <span className="truncate">{b}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {hasActiveFilters && (
        <button
          onClick={onClear}
          className="w-full border border-border/70 bg-white/60 py-3 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-muted-foreground transition hover:border-foreground hover:text-foreground"
        >
          Limpar todos os filtros
        </button>
      )}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted-foreground/60">
      {children}
    </h3>
  );
}



function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function Greeting({ name }: { name: string | null }) {

  const [saudacao, setSaudacao] = useState<string | null>(null);
  useEffect(() => {
    const h = new Date().getHours();
    setSaudacao(h < 12 ? "bom dia" : h < 18 ? "boa tarde" : "boa noite");
  }, []);
  const first = name?.trim().split(" ")[0];
  if (!saudacao) return <>Olá, seja bem-vindo!</>;
  return <>Olá{first ? `, ${first}` : ""}, {saudacao}!</>;
}

type NavItemProps = {
  icon: React.ReactNode;
  label: string;
  badge?: number;
  accent?: boolean;
} & (
  | { as: "link"; to: string; search?: Record<string, string>; onClick?: never; href?: never }
  | { as: "a"; href: string; onClick?: never; to?: never; search?: never }
  | { as: "button"; onClick: () => void; to?: never; search?: never; href?: never }
);

function NavItem(props: NavItemProps) {
  const base = [
    "group relative inline-flex h-9 w-9 items-center justify-center rounded-full transition",
    props.accent
      ? "bg-primary text-primary-foreground shadow-[0_4px_14px_-4px_hsl(var(--primary)/0.55)] hover:opacity-90"
      : "text-foreground/70 hover:bg-white hover:text-foreground hover:shadow-sm",
  ].join(" ");
  const inner = (
    <>
      {props.icon}
      {props.badge !== undefined && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground ring-2 ring-white/80">
          {props.badge}
        </span>
      )}
      <span className="pointer-events-none absolute top-full mt-2 whitespace-nowrap rounded-md bg-foreground/90 px-2 py-1 text-[10.5px] font-medium text-background opacity-0 shadow-md transition group-hover:opacity-100">
        {props.label}
      </span>
    </>
  );
  if (props.as === "link") {
    return (
      <Link to={props.to} search={props.search as never} className={base} aria-label={props.label} title={props.label}>
        {inner}
      </Link>
    );
  }
  if (props.as === "a") {
    return (
      <a href={props.href} className={base} aria-label={props.label} title={props.label}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" onClick={props.onClick} className={base} aria-label={props.label} title={props.label}>
      {inner}
    </button>
  );
}



