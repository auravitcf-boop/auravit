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
    <div className="min-h-screen">



      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/40 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <Logo tagline={false} />
          <div className="relative hidden flex-1 md:block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Buscar produtos, marcas, categorias..."
              className="h-11 rounded-full border-border/60 bg-secondary/40 pl-11 pr-4 text-sm shadow-inner focus-visible:bg-white"
            />
          </div>
          <nav className="ml-auto flex items-center gap-1.5 text-[13px] font-medium text-foreground/80">
            <a href="#ofertas" className="hidden rounded-md px-3 py-1.5 hover:text-foreground lg:inline-flex">Comunidade</a>
            <a href="#ofertas" className="hidden rounded-md px-3 py-1.5 hover:text-foreground lg:inline-flex">Início</a>
            {session && (
              <button onClick={() => setAccountOpen(true)} className="hidden rounded-md px-3 py-1.5 hover:text-foreground lg:inline-flex">
                Meu pedido
              </button>
            )}
            {session ? (
              <>
                <button
                  onClick={() => setAccountOpen(true)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground/70 hover:bg-secondary/60 hover:text-foreground"
                  aria-label="Minha conta"
                >
                  <UserRound className="h-4 w-4" />
                </button>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm hover:opacity-90"
                    aria-label="Admin"
                  >
                    <ShieldCheck className="h-4 w-4" />
                  </Link>
                )}
              </>
            ) : (
              <Link
                to="/auth"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground shadow-sm hover:opacity-90"
              >
                <LogIn className="h-4 w-4" /> Entrar
              </Link>
            )}
            <button
              onClick={() => setCartOpen(true)}
              className="relative inline-flex h-9 items-center gap-1.5 rounded-full border border-border/60 bg-white px-3 text-[13px] font-semibold text-foreground shadow-sm transition hover:border-primary/40"
              aria-label="Carrinho"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="num">{cartCount}</span>
            </button>
          </nav>
        </div>
        {/* Mobile search */}
        <div className="border-t border-border/40 bg-white/60 px-4 py-2 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Buscar produtos..."
              className="h-10 rounded-full border-border/60 bg-secondary/40 pl-11 text-sm"
            />
          </div>
        </div>
      </header>

      {/* Hero + info cards */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="relative overflow-hidden rounded-3xl gradient-brand p-8 text-white shadow-elegant sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-leaf/25 blur-3xl" />
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/90 backdrop-blur">
              Catálogo Oficial
            </span>
            <h1 className="mt-4 max-w-xl font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
              <Greeting name={client?.name ?? null} />
              <br />
              Saúde &amp; performance com entrega rastreada.
            </h1>
            <p className="mt-2 max-w-md text-sm text-white/85">
              Cartão de crédito · Frete grátis · Lote verificado
            </p>
            <a
              href="#ofertas"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand shadow-sm transition hover:bg-white/95"
            >
              Ver ofertas <ChevronRight className="h-4 w-4" />
            </a>
          </div>
          <div className="flex flex-col gap-4">
            <InfoCard
              icon={<MapPin className="h-5 w-5 text-white" />}
              title="Rastreie seu pedido"
              subtitle="Acompanhe a entrega em tempo real."
            />
            <InfoCard
              icon={<Headphones className="h-5 w-5 text-white" />}
              title="Suporte humano"
              subtitle="Atendimento dedicado via WhatsApp."
            />
          </div>
        </div>

        {/* Trust strip */}
        <div className="mt-6 grid gap-3 rounded-2xl border border-border/60 bg-white/80 p-4 shadow-sm backdrop-blur sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          <TrustItem icon={<Truck className="h-5 w-5 text-brand" />} title="Frete grátis" subtitle="Em todos os pedidos" />
          <TrustItem icon={<CreditCard className="h-5 w-5 text-brand" />} title="Cartão de crédito" subtitle="Checkout seguro" />
          <TrustItem icon={<BadgeCheck className="h-5 w-5 text-brand" />} title="Lote verificado" subtitle="Código único" />
          <TrustItem icon={<Award className="h-5 w-5 text-brand" />} title="Produto original" subtitle="Lacrado de fábrica" />
        </div>
      </section>




      <section id="ofertas" className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6">
        {/* Breadcrumb */}
        <nav className="mb-3 flex items-center gap-1.5 text-[11.5px] text-muted-foreground" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-foreground">Início</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Catálogo</span>
          {category !== "Todos" && (
            <>
              <ChevronRight className="h-3 w-3" />
              <span className="text-foreground">{category}</span>
            </>
          )}
          {subcategory && (
            <>
              <ChevronRight className="h-3 w-3" />
              <span className="text-foreground">{subcategory}</span>
            </>
          )}
        </nav>

        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold sm:text-3xl">
              {category === "Todos" ? "Catálogo" : category}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="num">{filtered.length}</span> {filtered.length === 1 ? "produto encontrado" : "produtos encontrados"}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* SIDEBAR DE FILTROS */}
          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <div className="overflow-hidden rounded-2xl border border-border/60 bg-white/85 shadow-sm backdrop-blur">
              <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="font-display text-sm font-semibold">Filtros</h3>
                </div>
                {hasActiveFilters && (
                  <button
                    onClick={() => { clearFilters(); setQueryInput(""); }}
                    className="text-[11px] font-medium text-brand hover:underline"
                  >
                    Limpar
                  </button>
                )}
              </div>

              {/* Categorias */}
              {categories.length > 1 && (
                <FilterGroup title="Categorias">
                  <ul className="space-y-0.5">
                    {categories.map((c) => {
                      const active = category === c;
                      const count = c === "Todos" ? visible.length : visible.filter((p) => p.category === c).length;
                      return (
                        <li key={c}>
                          <button
                            onClick={() => { setCategory(c); setSubcategory(""); }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition ${
                              active
                                ? "bg-brand-soft font-semibold text-brand"
                                : "text-foreground/75 hover:bg-secondary/60 hover:text-foreground"
                            }`}
                          >
                            <span className="truncate">{c}</span>
                            <span className="num shrink-0 rounded-full bg-white/60 px-1.5 text-[10.5px] text-muted-foreground">
                              {count}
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
                  <div className="flex flex-wrap gap-1.5">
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
                  <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    <li>
                      <button
                        onClick={() => setBrand("")}
                        className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[12.5px] transition ${
                          !brand ? "font-semibold text-brand" : "text-foreground/70 hover:text-foreground"
                        }`}
                      >
                        <span className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border ${!brand ? "border-brand bg-brand text-white" : "border-border"}`}>
                          {!brand && <span className="text-[9px] leading-none">✓</span>}
                        </span>
                        Todas
                      </button>
                    </li>
                    {brands.map((b) => {
                      const on = brand === b;
                      return (
                        <li key={b}>
                          <button
                            onClick={() => setBrand(on ? "" : b)}
                            className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[12.5px] transition ${
                              on ? "font-semibold text-brand" : "text-foreground/70 hover:text-foreground"
                            }`}
                          >
                            <span className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border ${on ? "border-brand bg-brand text-white" : "border-border"}`}>
                              {on && <span className="text-[9px] leading-none">✓</span>}
                            </span>
                            <span className="truncate">{b}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </FilterGroup>
              )}

              {/* Disponibilidade */}
              <FilterGroup title="Disponibilidade" last>
                <div className="flex flex-col gap-1">
                  {([
                    { v: "all", label: "Todos os produtos" },
                    { v: "ready", label: "Pronta entrega" },
                    { v: "preorder", label: "Encomenda" },
                  ] as const).map((opt) => {
                    const on = stockFilter === opt.v;
                    return (
                      <button
                        key={opt.v}
                        onClick={() => setStock(opt.v)}
                        className={`flex items-center gap-2 rounded-md px-1.5 py-1 text-left text-[12.5px] transition ${
                          on ? "font-semibold text-brand" : "text-foreground/70 hover:text-foreground"
                        }`}
                      >
                        <span className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${on ? "border-brand bg-brand" : "border-border"}`}>
                          {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </FilterGroup>
            </div>
          </aside>

          {/* CONTEÚDO PRINCIPAL */}
          <div className="min-w-0">
            {/* Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-white/70 px-4 py-2.5 text-xs text-muted-foreground shadow-sm backdrop-blur">
              <span className="num">
                {filtered.length === 0
                  ? "0 resultados"
                  : `Exibindo ${pageStart + 1}–${Math.min(pageStart + pageSize, filtered.length)} de ${filtered.length}`}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2">
                  <span className="hidden sm:inline">Ordenar por</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    className="rounded-full border border-border/60 bg-white px-3 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-brand/30"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  <span className="hidden sm:inline">Por página</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="num rounded-full border border-border/60 bg-white px-3 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-brand/30"
                  >
                    {PAGE_SIZE_OPTIONS.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {isPending && products.length === 0 ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/60 bg-white/70 p-12 text-center shadow-sm backdrop-blur">
                <p className="font-display text-lg">Nenhum resultado</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Não encontramos produtos com essa combinação de filtros.
                </p>
                {hasActiveFilters && (
                  <button
                    onClick={() => { clearFilters(); setQueryInput(""); }}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : !hasActiveFilters && sort === "name-asc" && categories.length > 2 ? (
              <div className="space-y-12">
                {categories.filter((c) => c !== "Todos").map((cat) => {
                  const items = visible.filter((p) => p.category === cat);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat} className="scroll-mt-24" id={`cat-${slugify(cat)}`}>
                      <div className="mb-4 flex items-end justify-between gap-3 border-b border-border/50 pb-2">
                        <div>
                          <h3 className="font-display text-lg font-bold text-foreground">{cat}</h3>
                          <p className="text-[11px] text-muted-foreground">Mais escolhidos por clientes Auravit</p>
                        </div>
                        <button
                          onClick={() => setCategory(cat)}
                          className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-white px-3 py-1 text-[11px] font-semibold text-brand hover:border-brand/40"
                        >
                          Ver mais <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                        {items.slice(0, 8).map((p, i) => (
                          <ProductCard key={p.id} product={p} priority={i < 2} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                  {paginated.map((p, i) => (<ProductCard key={p.id} product={p} priority={i < 4} />))}
                </div>
                {totalPages > 1 && (
                  <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Paginação">
                    <button
                      onClick={() => setPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage <= 1}
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-border/60 bg-white/70 px-3 text-xs font-medium text-foreground disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" /> Anterior
                    </button>
                    <span className="num rounded-full bg-secondary/60 px-3 py-1 text-xs">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-border/60 bg-white/70 px-3 text-xs font-medium text-foreground disabled:opacity-40"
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


      <footer className="border-t border-white/40 py-8">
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

function FilterGroup({ title, children, last }: { title: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={`px-4 py-3 ${last ? "" : "border-b border-border/50"}`}>
      <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
        active
          ? "bg-brand text-primary-foreground shadow-sm"
          : "border border-border/60 bg-white/70 text-muted-foreground hover:border-brand/40 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
