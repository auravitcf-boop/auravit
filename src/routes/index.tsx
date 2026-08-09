// Execute esta instrucao no projeto: Como vai funcionar para o cliente colocar o cep e puxar a taxa de entrega dele?
// Permissões de banco de dados para /rotas corrigidas (GRANT + RLS)
// Fluxo de pedidos: Pendente -> Confirmado -> Saiu para entrega -> Entregue/Cancelado
// Sistema de rotas (/rotas) validado e funcional
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import {
  Award,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Headphones,
  Languages,
  LogIn,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  UserRound,
} from "lucide-react";


import { Logo } from "@/components/brand/Logo";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";

const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then(m => ({ default: m.CartDrawer })));
const AccountDrawer = lazy(() => import("@/components/account/AccountDrawer").then(m => ({ default: m.AccountDrawer })));
import { Input } from "@/components/ui/input";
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
  stock: fallback(z.string(), "all").default("all"),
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
  const [filtersOpen, setFiltersOpen] = useState(false);

  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });

  const query = search.q;
  const category = search.cat;
  const subcategory = search.sub;
  const brand = search.brand;
  const stockFilter = (["all", "ready", "preorder"] as const).includes(search.stock as any) ? search.stock : "all";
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
  const setStock = (s: string) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, stock: s, page: 1 }) });
  const setPage = (p: number) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, page: p }) });
  const setPageSize = (s: number) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, size: s, page: 1 }), replace: true });
  const setSort = (s: string) =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, sort: s, page: 1 }) });

  const clearFilters = () =>
    navigate({ search: (prev: CatalogSearch) => ({ ...prev, q: "", cat: "Todos", sub: "", brand: "", stock: "all", page: 1 }) });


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
      const matchStock = stockFilter === "all"
        || (stockFilter === "ready" && p.stock !== "preorder")
        || (stockFilter === "preorder" && p.stock === "preorder");
      const matchQ = query.trim().length === 0 ? true
        : `${p.name} ${p.description} ${p.category} ${p.subcategory} ${p.brand}`.toLowerCase().includes(query.toLowerCase());
      return matchCat && matchSub && matchBrand && matchStock && matchQ;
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
  }, [visible, category, subcategory, brand, stockFilter, query, sort]);


  const hasActiveFilters = category !== "Todos" || subcategory !== "" || brand !== "" || stockFilter !== "all" || query.trim().length > 0;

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




  return (
    <div className="theme-paper min-h-screen">



      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <Logo tagline={false} />
          <div className="relative hidden flex-1 md:block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Buscar produtos, marcas, categorias..."
              className="h-11 rounded-none border-border bg-card pl-11 pr-4 text-sm focus-visible:bg-card"
            />
          </div>
          <nav className="ml-auto flex items-center gap-1.5 text-[13px] font-medium text-foreground/80">
            {session ? (
              <>
                <button
                  onClick={() => setAccountOpen(true)}
                  className="inline-flex h-9 w-9 items-center justify-center text-foreground/70 hover:bg-secondary hover:text-foreground"
                  aria-label="Minha conta"
                >
                  <UserRound className="h-4 w-4" />
                </button>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex h-9 w-9 items-center justify-center bg-primary text-primary-foreground hover:opacity-90"
                    aria-label="Admin"
                  >
                    <ShieldCheck className="h-4 w-4" />
                  </Link>
                )}
              </>
            ) : (
              <Link
                to="/auth"
                className="inline-flex h-9 items-center gap-1.5 bg-primary px-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground hover:opacity-90"
              >
                <LogIn className="h-4 w-4" /> Entrar
              </Link>
            )}
            <button
              onClick={() => setCartOpen(true)}
              className="relative inline-flex h-9 items-center gap-1.5 border border-border bg-card px-3 text-[13px] font-semibold text-foreground transition hover:border-primary"
              aria-label="Carrinho"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="num">{cartCount}</span>
            </button>
          </nav>
        </div>
        {/* Mobile search */}
        <div className="border-t border-border px-4 py-2 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Buscar produtos..."
              className="h-10 rounded-none border-border bg-card pl-11 text-sm"
            />
          </div>
        </div>
      </header>

      <section id="ofertas" className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 md:px-10">
        {/* Breadcrumb */}
        <nav className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-foreground">Início</Link>
          <span className="text-[8px]">/</span>
          <span className="text-foreground">Catálogo</span>
          {category !== "Todos" && (
            <>
              <span className="text-[8px]">/</span>
              <span className="text-foreground">{category}</span>
            </>
          )}
          {subcategory && (
            <>
              <span className="text-[8px]">/</span>
              <span className="text-foreground">{subcategory}</span>
            </>
          )}
        </nav>

        {/* Cabeçalho editorial */}
        <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">
              {category === "Todos" ? "Catálogo" : category}
            </h1>
            <p className="mt-2 text-sm italic text-muted-foreground">
              Produtos originais, lacrados de fábrica — pedido rápido pelo WhatsApp.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs">
            <div className="flex flex-col">
              <span className="mb-1 text-[9px] font-bold uppercase tracking-tighter text-muted-foreground">Resultados</span>
              <span className="num font-medium">
                {filtered.length} {filtered.length === 1 ? "produto" : "produtos"}
              </span>
            </div>
            <div className="h-8 w-px bg-border" />
            <div className="flex flex-col">
              <span className="mb-1 text-[9px] font-bold uppercase tracking-tighter text-muted-foreground">Ordenar por</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="cursor-pointer border-none bg-transparent p-0 text-sm font-medium text-foreground focus:outline-none"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>


        <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
          {/* SIDEBAR DE FILTROS */}
          <aside className="lg:sticky lg:top-28 lg:h-fit">
            <button
              onClick={() => setFiltersOpen((v) => !v)}
              className="mb-4 flex w-full items-center justify-between border-y border-border py-3 text-[10px] font-bold uppercase tracking-[0.2em] lg:hidden"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filtros
              </span>
              <ChevronRight className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? "rotate-90" : ""}`} />
            </button>

            <div className={`${filtersOpen ? "block" : "hidden"} space-y-10 lg:block`}>
              {/* Categorias */}
              {categories.length > 1 && (
                <FilterGroup title="Categorias">
                  <ul className="space-y-3">
                    {categories.map((c) => {
                      const active = category === c;
                      const count = c === "Todos" ? visible.length : visible.filter((p) => p.category === c).length;
                      return (
                        <li key={c}>
                          <button
                            onClick={() => { setCategory(c); setSubcategory(""); }}
                            className="group flex w-full items-center justify-between text-left text-sm"
                          >
                            <span
                              className={`truncate border-b transition-all ${
                                active
                                  ? "border-primary font-semibold text-primary"
                                  : "border-transparent text-foreground group-hover:border-primary"
                              }`}
                            >
                              {c}
                            </span>
                            <span className={`num shrink-0 text-[10px] ${active ? "text-primary" : "text-muted-foreground"}`}>
                              ({count})
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </FilterGroup>
              )}

              {/* Subcategorias */}
              {subcategories.length > 0 && (
                <FilterGroup title="Subcategoria">
                  <div className="flex flex-wrap gap-2">
                    <FilterChip active={!subcategory} onClick={() => setSubcategory("")}>Todas</FilterChip>
                    {subcategories.map((s) => (
                      <FilterChip key={s} active={subcategory === s} onClick={() => setSubcategory(s === subcategory ? "" : s)}>
                        {s}
                      </FilterChip>
                    ))}
                  </div>
                </FilterGroup>
              )}

              {/* Marcas */}
              {brands.length > 0 && (
                <FilterGroup title="Marcas">
                  <ul className="max-h-64 space-y-3 overflow-y-auto pr-1">
                    <li>
                      <CheckRow label="Todas" checked={!brand} onClick={() => setBrand("")} />
                    </li>
                    {brands.map((b) => (
                      <li key={b}>
                        <CheckRow label={b} checked={brand === b} onClick={() => setBrand(brand === b ? "" : b)} />
                      </li>
                    ))}
                  </ul>
                </FilterGroup>
              )}

              {/* Disponibilidade */}
              <FilterGroup title="Disponibilidade">
                <div className="flex flex-col gap-3">
                  {([
                    { v: "all", label: "Todos os produtos" },
                    { v: "ready", label: "Pronta entrega" },
                    { v: "preorder", label: "Encomenda" },
                  ] as const).map((opt) => (
                    <CheckRow
                      key={opt.v}
                      label={opt.label}
                      checked={stockFilter === opt.v}
                      onClick={() => setStock(opt.v)}
                    />
                  ))}
                </div>
              </FilterGroup>

              {hasActiveFilters && (
                <div className="border-t border-border pt-6">
                  <button
                    onClick={() => { clearFilters(); setQueryInput(""); }}
                    className="text-[10px] font-bold uppercase tracking-[0.2em] underline underline-offset-4 hover:text-primary"
                  >
                    Limpar filtros
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* CONTEÚDO PRINCIPAL */}
          <div className="min-w-0">
            {/* Toolbar */}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4 text-xs text-muted-foreground">
              <span className="num text-[10px] font-bold uppercase tracking-[0.2em]">
                {filtered.length === 0
                  ? "0 resultados"
                  : `Exibindo ${pageStart + 1}–${Math.min(pageStart + pageSize, filtered.length)} de ${filtered.length}`}
              </span>
              <label className="flex items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-tighter text-muted-foreground">Por página</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="num cursor-pointer border-none bg-transparent p-0 text-sm font-medium text-foreground focus:outline-none"
                >
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
            </div>


            {isPending && products.length === 0 ? (
              <div className="grid grid-cols-2 gap-x-8 gap-y-14 md:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="border border-dashed border-border p-16 text-center">
                <p className="font-display text-xl font-medium">Nenhum resultado</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Não encontramos produtos com essa combinação de filtros.
                </p>
                {hasActiveFilters && (
                  <button
                    onClick={() => { clearFilters(); setQueryInput(""); }}
                    className="mt-6 inline-flex items-center gap-2 bg-foreground px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-background transition-colors hover:bg-primary hover:text-primary-foreground"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : !hasActiveFilters && sort === "name-asc" && categories.length > 2 ? (
              <div className="space-y-20">
                {categories.filter((c) => c !== "Todos").map((cat) => {
                  const items = visible.filter((p) => p.category === cat);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat} className="scroll-mt-28" id={`cat-${slugify(cat)}`}>
                      <div className="mb-8 flex items-baseline justify-between gap-3 border-b border-border pb-4">
                        <h2 className="font-display text-xl font-medium">{cat}</h2>
                        <button
                          onClick={() => setCategory(cat)}
                          className="border-b border-primary pb-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-primary transition hover:opacity-70"
                        >
                          Ver mais
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-x-8 gap-y-14 md:grid-cols-3">
                        {items.slice(0, 6).map((p, i) => (
                          <ProductCard key={p.id} product={p} priority={i < 2} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-8 gap-y-14 md:grid-cols-3">
                  {paginated.map((p, i) => (<ProductCard key={p.id} product={p} priority={i < 3} />))}
                </div>
                {totalPages > 1 && (
                  <nav className="mt-16 flex items-center justify-center gap-2 border-t border-border pt-10" aria-label="Paginação">
                    <button
                      onClick={() => setPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage <= 1}
                      className="inline-flex h-11 items-center gap-1 border border-border px-5 text-[10px] font-bold uppercase tracking-[0.2em] transition hover:bg-foreground hover:text-background disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-foreground"
                    >
                      <ChevronLeft className="h-4 w-4" /> Anterior
                    </button>
                    <span className="num px-4 text-xs font-bold">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                      className="inline-flex h-11 items-center gap-1 border border-border px-5 text-[10px] font-bold uppercase tracking-[0.2em] transition hover:bg-foreground hover:text-background disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-foreground"
                    >
                      Próxima <ChevronRight className="h-4 w-4" />
                    </button>
                  </nav>
                )}
              </>
            )}

          </div>
        </div>
      </section>


      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <Logo size={32} priority={false} />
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

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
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




function InfoCard({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-white/85 p-4 shadow-sm backdrop-blur transition hover:border-brand/40">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full gradient-brand shadow-sm">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-display text-[14px] font-semibold leading-tight text-foreground">{title}</p>
        <p className="text-[12px] text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function TrustItem({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-display text-[13px] font-semibold leading-tight text-foreground">{title}</p>
        <p className="text-[11.5px] text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-6 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function CheckRow({ label, checked, onClick }: { label: string; checked: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={checked}
      className="group flex w-full items-center gap-3 text-left"
    >
      <span
        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center border bg-card transition-colors ${
          checked ? "border-primary" : "border-border group-hover:border-primary"
        }`}
      >
        {checked && <span className="h-2 w-2 bg-primary" />}
      </span>
      <span className={`truncate text-sm ${checked ? "font-medium text-foreground" : "text-foreground/80"}`}>
        {label}
      </span>
    </button>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
        active
          ? "bg-foreground text-background"
          : "border border-border text-muted-foreground hover:border-primary hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

