/**
 * Execute esta instrucao no projeto: Pra mim, nada mudou
 *
 * ## 1. PÁGINAS COM TEMA CLARO — AURAVIT BLUE
 * As seguintes rotas DEVEM utilizar exclusivamente o tema claro da AuraVit:
 * * `/homepage` (index), `/checkout`, `/minha-conta`, `/auth`
 *
 * ## 2. PÁGINAS COM TEMA CHARCOAL DARK
 * Somente as seguintes áreas devem utilizar o tema escuro:
 * * `/admin`, `/rotas`
 *
 * ## 3. REGRA ABSOLUTA
 * Não misture os dois temas. O preto, grafite e superfícies escuras NÃO devem aparecer nas páginas públicas.
 */
import { createFileRoute } from "@tanstack/react-router";
import { HELP_LINK, SiteFooter, SiteHeader, WhatsAppHelp } from "@/components/brand/Logo";
import { HowItWorks } from "@/components/catalog/HowItWorks";
import { TrustPills } from "@/components/catalog/TrustPills";
import { useAutoAdvance } from "@/hooks/useAutoAdvance";
import boxesPhoto from "@/assets/banner-caixas-premium.webp.asset.json";
import boxesMobilePhoto from "@/assets/banner-caixas-mobile.webp.asset.json";
import perfumesPhoto from "@/assets/banner-perfumes-contraste.webp.asset.json";
import { brl, previewImageMeta } from "@/utils/format";
import { useEffect, useState, useMemo, lazy, Suspense } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  MessageCircle,
  Package,
  Search,
  ShoppingBag,
} from "lucide-react";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));
import { useAppSettings, useBestSellerIds, useCatalogCategories, useProducts } from "@/hooks/useDb";
import { CategoriesButton, CategoryDrawer } from "@/components/catalog/CategoryDrawer";
import {
  buildCategoryTree,
  joinCategoryPath,
  pathStartsWith,
  productCategoryPath,
  splitCategoryPath,
  type CategoryNode,
} from "@/utils/category-tree";
import { ProductCard, regularListPrice } from "@/components/catalog/ProductCard";
import { effectivePrice, hasAmpouleVariant, parseCartKey, type Product } from "@/types";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";
import { CategoryCarousel } from "@/components/catalog/CategoryCarousel";
import { sortCatalog } from "@/utils/catalog-sort";
import { useCart, useCartCount } from "@/hooks/useCart";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { q?: string; cat?: string; ordem?: string } => {
    const text = (key: string) => {
      const v = s[key];
      // "cat" pode ser um caminho (Categoria/Subcategoria/Sub da sub), por isso cabe mais.
      return typeof v === "string" && v ? v.slice(0, key === "cat" ? 190 : 60) : undefined;
    };
    const q = text("q");
    const cat = text("cat");
    const ordem = text("ordem");
    return { ...(q ? { q } : {}), ...(cat ? { cat } : {}), ...(ordem ? { ordem } : {}) };
  },
  component: Index,
  head: () => ({
    meta: [
      { title: "Auravit | Produtos originais do Paraguai à sua porta" },
      {
        name: "description",
        content: "Auravit: produtos originais e lacrados, importados do Paraguai, com Pix seguro e envio com rastreio.",
      },
      { property: "og:title", content: "Auravit · Produtos originais, do Paraguai à sua porta" },
      {
        property: "og:description",
        content: "Produtos originais, lacrados de fábrica, com entrega rápida.",
      },
      { property: "og:type", content: "website" },
      ...previewImageMeta("loja"),
      { name: "twitter:title", content: "Auravit · Produtos originais, do Paraguai à sua porta" },
      { name: "twitter:description", content: "Produtos originais, lacrados de fábrica, com entrega rápida." },
    ],
  }),
});

/** Texto sem acento e em minúsculas, para a busca. */
const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const onPromo = (p: Product) =>
  (regularListPrice(p, "box") ?? 0) > effectivePrice(p.price, p.promoPrice) ||
  (hasAmpouleVariant(p) && (regularListPrice(p, "unit") ?? 0) > effectivePrice(p.ampoulePrice, p.ampoulePromoPrice));

const PROMO = "Promoções";

/** Ordenações do catálogo; a primeira é a ordem padrão da vitrine. */
const SORTS = [
  ["", "Destaques"],
  ["menor-preco", "Menor preço"],
  ["maior-desconto", "Maior desconto"],
  ["mais-vendidos", "Mais vendidos"],
] as const;

/** Banners do topo: o primeiro mostra o produto em destaque; os demais, uma foto de fundo. */
const SLIDES = [
  {
    eyebrow: "",
    title: "Tudo o que você procura, em poucos cliques.",
    text: "Produtos lacrados, Pix seguro e entrega com rastreio — com atendimento próprio do começo ao fim.",
    photo: "",
    mobilePhoto: "",
    tone: "",
    warm: false,
  },
  {
    eyebrow: "Do Paraguai à sua porta",
    title: "Produtos originais, preços justos e sem fronteiras.",
    text: "",
    photo: boxesPhoto.url,
    mobilePhoto: boxesMobilePhoto.url,
    tone: "var(--hero-tone-boxes)",
    warm: false,
  },
  {
    eyebrow: "",
    title: "Importação sem fronteiras.",
    text: "Do Paraguai direto para você.",
    photo: perfumesPhoto.url,
    mobilePhoto: perfumesPhoto.url,
    tone: "var(--hero-tone-perfumes)",
    warm: true,
  },
] as const;

const FAQ = [
  [
    "Como funciona a entrega?",
    "Entregamos por transportadora. O frete é calculado pelo seu CEP ao fechar o pedido; quando não há valor automático, combinamos com você antes de confirmar.",
  ],
  ["Quais as formas de pagamento?", "Pix, com QR Code ou copia e cola."],
  [
    "Como acompanho meu pedido?",
    "Pedidos enviados por transportadora podem ser acompanhados na página Rastrear pedido, com o código #AV do seu pedido.",
  ],
  ["Os produtos são originais?", "Sim. Todos os produtos são originais e lacrados de fábrica."],
] as const;

function Index() {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cartCount = useCartCount();
  const cart = useCart();
  const { data: products = [], isLoading } = useProducts(true);
  const cartTotal = useMemo(
    () =>
      Object.entries(cart).reduce((sum, [key, qty]) => {
        const { productId, variant } = parseCartKey(key);
        const p = products.find((x) => x.id === productId);
        if (!p) return sum;
        const price =
          variant === "unit" ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice) : effectivePrice(p.price, p.promoPrice);
        return sum + price * qty;
      }, 0),
    [cart, products],
  );

  const sortedProducts = useMemo(() => {
    const order = ["tirzepatida", "retatrutida", "peptideo", "botox"];
    return [...products].sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();

      const aIdx = order.findIndex((keyword) => aName.includes(keyword));
      const bIdx = order.findIndex((keyword) => bName.includes(keyword));

      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return 0;
    });
  }, [products]);

  const search = Route.useSearch();
  const [q, setQ] = useState(search.q ?? "");
  const navigate = Route.useNavigate();
  const group = search.cat ?? "";
  const sort = SORTS.some(([v]) => v === search.ordem) ? (search.ordem ?? "") : "";
  const { data: bestSellerIds } = useBestSellerIds(sort === "mais-vendidos");
  const setGroup = (g: string) =>
    navigate({
      to: ".",
      search: (prev) => {
        const { cat: _cat, ...rest } = prev;
        return g ? { ...rest, cat: g } : rest;
      },
      replace: true,
      resetScroll: false,
    });
  const setSort = (v: string) =>
    navigate({
      to: ".",
      search: (prev) => {
        const { ordem: _ordem, ...rest } = prev;
        return v ? { ...rest, ordem: v } : rest;
      },
      replace: true,
      resetScroll: false,
    });

  // Esgotados saem da vitrine principal e aparecem pequenos no fim do catálogo.
  const onSale = useMemo(() => sortedProducts.filter((p) => p.available), [sortedProducts]);
  const offSale = useMemo(() => sortedProducts.filter((p) => !p.available), [sortedProducts]);

  // O menu mostra só as categorias (a aba "Promoções" foi tirada a pedido da loja).
  // O admin pode tirar uma categoria do menu sem tirá-la da loja: o "Ver todos" do carrossel dela continua abrindo.
  const { data: settings } = useAppSettings();
  const hiddenTabs = settings?.catalogHiddenTabs;
  const hiddenRows = settings?.catalogHiddenRows;
  // Árvore de categorias do admin: dá a ordem das categorias e as subcategorias do menu lateral.
  const { data: cats = [] } = useCatalogCategories();
  const rootOrder = useMemo(() => {
    const roots = buildCategoryTree(cats).map((n) => n.name.toLowerCase());
    return (name: string) => {
      const i = roots.indexOf(name.toLowerCase());
      return i < 0 ? roots.length : i;
    };
  }, [cats]);
  const groups = useMemo(
    () =>
      [...new Set(onSale.map((p) => p.category).filter(Boolean))].sort(
        (a, b) => rootOrder(a) - rootOrder(b) || (a === "Sem categoria" ? 1 : 0) - (b === "Sem categoria" ? 1 : 0),
      ),
    [onSale, rootOrder],
  );
  const tabs = useMemo(() => groups.filter((g) => !hiddenTabs?.includes(g)), [groups, hiddenTabs]);
  // "cat" é o caminho escolhido: a categoria principal precisa existir na loja; os níveis de baixo filtram mais.
  const pickedPath = useMemo(() => splitCategoryPath(group), [group]);
  const activeGroup = groups.find((g) => g.toLowerCase() === pickedPath[0]?.toLowerCase()) ?? "";
  const activePath = useMemo(
    () => (activeGroup ? [activeGroup, ...pickedPath.slice(1)] : []),
    [activeGroup, pickedPath],
  );
  const pathOf = useMemo(() => {
    const memo = new Map<string, string[]>();
    return (p: Product) => {
      let v = memo.get(p.id);
      if (!v) memo.set(p.id, (v = productCategoryPath(p, cats)));
      return v;
    };
  }, [cats]);

  // Menu lateral: só as categorias que têm produto à venda e que não foram tiradas do menu no admin.
  const [catsOpen, setCatsOpen] = useState(false);
  const drawerTree = useMemo(() => {
    const paths = onSale.map(pathOf);
    const keep = (nodes: CategoryNode[], prefix: string[]): CategoryNode[] =>
      nodes
        .map((n) => {
          const path = [...prefix, n.name];
          return { ...n, path, children: keep(n.children, path) };
        })
        .filter(({ path, depth, name }) => {
          if (depth === 1 && hiddenTabs?.includes(name)) return false;
          return paths.some((pp) => pathStartsWith(pp, path));
        })
        .map(({ path: _path, ...n }) => n);
    return keep(buildCategoryTree(cats), []);
  }, [cats, onSale, pathOf, hiddenTabs]);
  const pickPath = (path: string[]) => {
    setCatsOpen(false);
    setGroup(joinCategoryPath(path));
    requestAnimationFrame(() => document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" }));
  };

  const shown = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    const list = onSale.filter((p) => {
      if (activePath.length && !pathStartsWith(pathOf(p), activePath)) return false;
      const text = plain(`${p.name} ${p.category} ${p.subcategory} ${p.brand}`);
      return words.every((w) => text.includes(w));
    });
    return sortCatalog(list, sort, bestSellerIds);
  }, [onSale, q, activePath, pathOf, sort, bestSellerIds]);

  // Sem categoria escolhida e sem busca, o catálogo mostra uma linha em carrossel por categoria;
  // "Ver todos" escolhe a categoria e abre a grade completa dela.
  const showRows = !isLoading && onSale.length > 0 && !plain(q).trim() && !activeGroup;
  const rows = useMemo(() => {
    const byCat = new Map<string, Product[]>();
    for (const p of onSale) {
      const key = p.category || "";
      byCat.set(key, [...(byCat.get(key) ?? []), p]);
    }
    // Mesma ordem das categorias no admin; "Sem categoria" e os sem nome ficam por último.
    const last = (c: string) => (c === "" ? 2 : c === "Sem categoria" ? 1 : 0);
    return [...byCat.entries()]
      .filter(([cat]) => !hiddenRows?.includes(cat))
      .sort(([a], [b]) => last(a) - last(b) || rootOrder(a) - rootOrder(b))
      .map(([cat, list]) => ({ cat, items: sortCatalog(list, sort, bestSellerIds) }));
  }, [onSale, sort, bestSellerIds, hiddenRows, rootOrder]);
  const seeAll = (cat: string) => {
    setGroup(cat);
    requestAnimationFrame(() => document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" }));
  };

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  const heroProduct = onSale[0];
  const { index: slide, go: goSlide } = useAutoAdvance(SLIDES.length, 6000);
  const countOf = (g: string) =>
    g === "" ? onSale.length : onSale.filter((p) => (g === PROMO ? onPromo(p) : p.category === g)).length;

  const searchForm = (className: string) => (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
      }}
      className={`items-center gap-2.5 rounded-full bg-card pl-5 pr-1.5 text-foreground ${className}`}
    >
      <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar produto"
        aria-label="Buscar produto"
        className="min-w-0 flex-1 appearance-none bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="submit"
        className="h-10 shrink-0 rounded-full bg-primary px-4 text-sm font-extrabold text-primary-foreground transition hover:bg-primary/90 sm:h-11 sm:px-5"
      >
        Buscar
      </button>
    </form>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} current="loja" hideSearch transparent />

      <main className="flex-1">
        {/* O banner começa no topo da página e continua atrás do cabeçalho transparente. */}
        <section className="relative isolate overflow-hidden rounded-b-[26px] pb-[76px] pt-[62px] hero-blue sm:rounded-b-[36px] sm:pb-[92px] sm:pt-[76px]">
          {SLIDES.map((s, i) =>
            s.photo ? (
              <div
                key={s.title}
                aria-hidden
                style={{ "--hero-tone": s.tone } as React.CSSProperties}
                className={`absolute inset-0 -z-10 transition-opacity duration-700 hero-photo-slide ${s.warm ? "hero-photo-perfumes" : ""} ${i === slide ? "opacity-100" : "opacity-0"}`}
              >
                <picture className="block size-full">
                  <source media="(max-width: 767px)" srcSet={s.mobilePhoto} />
                  <img
                    src={s.photo}
                    alt=""
                    width={1600}
                    height={900}
                    loading="lazy"
                    fetchPriority="low"
                    decoding="async"
                    className="size-full object-cover object-center hero-photo-mask md:object-contain md:object-right"
                  />
                </picture>
                <span className="absolute inset-0 hero-photo-shade" />
              </div>
            ) : null,
          )}
          <div className="mx-auto max-w-[1200px] px-4 pt-4 sm:hidden">
            {searchForm("flex h-[52px]")}
          </div>
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-4 px-4 pt-4 sm:px-6 sm:pt-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-8">
            <div className="min-w-0">
              <div className="grid" aria-live="off">
                {SLIDES.map((s, i) => {
                  const Title = i === 0 ? "h1" : "p";
                  return (
                    <div
                      key={s.title}
                      aria-hidden={i !== slide}
                      className={`col-start-1 row-start-1 self-center transition-opacity duration-700 ${i === slide ? "opacity-100" : "pointer-events-none opacity-0"}`}
                    >
                      {s.eyebrow && (
                        <p className="mb-2 text-[12px] font-extrabold uppercase tracking-[0.14em] opacity-85 sm:mb-3 sm:text-[13.5px]">
                          {s.eyebrow}
                        </p>
                      )}
                      <Title className="text-[clamp(26px,8.4vw,32px)] font-extrabold leading-[1.06] tracking-[-0.03em] sm:text-[44px] lg:text-[54px]">
                        {s.title}
                      </Title>
                      {s.text && (
                        <p className="mt-3 max-w-[430px] text-[14.5px] leading-normal opacity-90 sm:mt-4 sm:text-[17px]">
                          {s.text}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {searchForm("mt-5 hidden h-[52px] max-w-[480px] sm:mt-7 sm:flex sm:h-[58px]")}
              <div className="mt-4 flex gap-1.5 sm:mt-5">
                {SLIDES.map((s, i) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => goSlide(i)}
                    aria-label={`Mostrar banner ${i + 1} de ${SLIDES.length}`}
                    aria-current={i === slide}
                    className="grid h-7 place-items-center"
                  >
                    <span
                      className={`block h-[7px] rounded-full bg-primary-foreground transition-all ${i === slide ? "w-[24px]" : "w-[7px] opacity-45"}`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div
              className={`relative mx-auto grid h-[190px] w-full place-items-center transition-opacity duration-700 sm:h-[280px] md:h-[330px] ${slide === 0 ? "opacity-100" : "opacity-0"}`}
            >
              <span
                aria-hidden
                className="absolute h-[190px] w-[190px] rounded-full bg-primary-foreground/15 sm:h-[280px] sm:w-[280px] md:h-[320px] md:w-[320px]"
              />
              <span className="relative grid h-[168px] w-[168px] place-items-center rounded-[26px] bg-card p-3 shadow-[var(--shadow-float)] sm:h-[250px] sm:w-[250px] sm:rounded-[30px] sm:p-4 md:h-[290px] md:w-[290px]">
                {heroProduct ? (
                  <img
                    src={heroProduct.image}
                    alt={heroProduct.name}
                    width={640}
                    height={640}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="h-full w-full animate-pulse rounded-[18px] bg-muted" />
                )}
              </span>
            </div>
          </div>
        </section>

        {/* Garantias */}
        <TrustPills />

        {/* Catálogo */}
        <section id="catalogo" className="scroll-mt-2 overflow-x-clip pt-7 sm:pt-10">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[23px] font-extrabold tracking-tight text-foreground sm:text-[28px]">Produtos</h2>
              <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
              {drawerTree.length > 0 && <CategoriesButton open={catsOpen} onClick={() => setCatsOpen(true)} />}
              <label className="relative inline-flex h-11 shrink-0 items-center rounded-full bg-card pl-4 pr-9 text-[13px] font-bold text-foreground shadow-[var(--shadow-subtle)]">
                <span className="sr-only">Ordenar produtos</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="absolute inset-0 cursor-pointer appearance-none rounded-full bg-transparent pl-4 pr-9 text-base font-bold text-foreground outline-none sm:text-[13px]"
                >
                  {SORTS.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
                <span aria-hidden className="invisible text-base sm:text-[13px]">
                  {SORTS.find(([v]) => v === sort)?.[1]}
                </span>
                <ChevronDown aria-hidden className="pointer-events-none absolute right-3.5 h-4 w-4 text-muted-foreground" />
              </label>
              </div>
            </div>
          </div>
          <CategoryDrawer
            open={catsOpen}
            onClose={() => setCatsOpen(false)}
            tree={drawerTree}
            activePath={activePath}
            onPick={pickPath}
          />
          {groups.length > 0 && (
            <div className="sticky top-0 z-30 bg-background/95 pt-1.5 backdrop-blur-sm">
              {/* Menu em abas: a categoria escolhida ganha um traço azul embaixo. */}
              <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
                <div className="flex gap-6 overflow-x-auto border-b border-border [scrollbar-width:none] sm:gap-7 [&::-webkit-scrollbar]:hidden">
                  {["", ...tabs].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGroup(g)}
                      aria-pressed={activeGroup === g}
                      className={`-mb-px shrink-0 whitespace-nowrap border-b-[3px] px-0.5 pb-2.5 pt-2 text-[14.5px] font-bold transition-colors ${
                        activeGroup === g
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {g || "Todos"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            {/* Dentro de uma subcategoria: mostra o caminho, e cada nível volta para ele. */}
            {activePath.length > 1 && (
              <nav aria-label="Categoria escolhida" className="mt-4 flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold">
                {activePath.map((name, i) => {
                  const last = i === activePath.length - 1;
                  return (
                    <span key={i} className="flex items-center gap-1.5">
                      {i > 0 && <ChevronDown aria-hidden className="h-3.5 w-3.5 -rotate-90 text-muted-foreground" />}
                      {last ? (
                        <span className="rounded-full bg-primary-soft px-3 py-1.5 text-primary">{name}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setGroup(joinCategoryPath(activePath.slice(0, i + 1)))}
                          className="rounded-full px-1.5 py-1.5 text-muted-foreground transition hover:text-primary"
                        >
                          {name}
                        </button>
                      )}
                    </span>
                  );
                })}
              </nav>
            )}
            {showRows ? (
              rows.map((r, i) => (
                <CategoryCarousel
                  key={r.cat || "sem-categoria"}
                  title={r.cat || "Mais produtos"}
                  products={r.items}
                  onSeeAll={r.cat ? () => seeAll(r.cat) : undefined}
                  priority={i === 0}
                />
              ))
            ) : (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-[18px] lg:grid-cols-4">
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
              ) : onSale.length === 0 ? (
                <div className="col-span-full px-6 py-11 text-center card-soft">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-soft text-primary">
                    <Package className="h-7 w-7" />
                  </span>
                  <p className="mt-4 font-display text-xl font-extrabold tracking-tight text-foreground">
                    Uau, nosso estoque esgotou!
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Saiu tudo. A reposição já está a caminho — volte em breve.
                  </p>
                </div>
              ) : shown.length === 0 ? (
                <div className="col-span-full px-6 py-11 text-center card-soft">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-soft text-primary">
                    <Search className="h-7 w-7" />
                  </span>
                  <p className="mt-4 text-lg font-extrabold text-foreground">Nenhum produto encontrado</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Tente outro nome ou pergunte para a nossa equipe se temos o que você procura.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setQ("");
                        setGroup("");
                      }}
                      className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-extrabold text-primary-foreground transition hover:bg-primary/90"
                    >
                      Limpar busca
                    </button>
                    <a
                      href={HELP_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-primary-soft px-6 text-sm font-extrabold text-primary transition hover:bg-primary/15"
                    >
                      <MessageCircle className="h-4 w-4" /> Perguntar no WhatsApp
                    </a>
                  </div>
                </div>
              ) : (
                shown.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)
              )}
            </div>
            )}

            {!isLoading && !q && !activeGroup && offSale.length > 0 && (
              <div className="mt-10">
                <h3 className="text-base font-extrabold text-muted-foreground">Esgotados no momento</h3>
                <div className="mt-3 grid grid-cols-3 gap-2 opacity-60 sm:grid-cols-4 lg:grid-cols-6">
                  {offSale.map((p) => (
                    <div key={p.id} className="rounded-2xl bg-card p-2 text-center">
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        decoding="async"
                        className="mx-auto aspect-square w-full object-contain grayscale"
                      />
                      <p className="mt-1 line-clamp-1 text-[11px] font-semibold text-foreground">{p.name}</p>
                      <p className="text-[10px] text-muted-foreground">Indisponível</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <HowItWorks />

        {/* Dúvidas frequentes: apresentação e respostas em uma única área. */}
        <section
          id="duvidas"
          className="mx-auto max-w-[1200px] scroll-mt-2 px-4 pt-12 sm:px-6 sm:pt-16"
          aria-labelledby="duvidas-titulo"
        >
          <div className="overflow-hidden rounded-[26px] border border-primary/10 bg-card shadow-[var(--shadow-soft)] lg:grid lg:grid-cols-[0.76fr_1.24fr]">
            <div className="relative overflow-hidden p-6 hero-blue sm:p-8">
              <div className="relative z-10">
                <p className="mb-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-primary-foreground/70">
                  Antes de fechar seu pedido
                </p>
                <h2 id="duvidas-titulo" className="max-w-[280px] text-[27px] font-extrabold leading-[1.12] tracking-tight sm:text-[32px]">
                  Dúvidas frequentes
                </h2>
                <p className="mt-4 max-w-[310px] text-sm leading-relaxed text-primary-foreground/80">
                  Reunimos as principais respostas sobre pagamento, envio e acompanhamento.
                </p>
                <a
                  href={HELP_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-card px-5 text-sm font-extrabold text-primary transition-transform hover:-translate-y-0.5"
                >
                  <MessageCircle className="h-[18px] w-[18px]" />
                  Falar com a Auravit
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="divide-y divide-border/70 px-5 sm:px-7 lg:flex lg:flex-col">
              {FAQ.map(([question, answer]) => (
                <details key={question} className="group lg:flex lg:flex-1 lg:flex-col lg:justify-center">
                  <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15px] font-bold text-foreground [&::-webkit-details-marker]:hidden">
                    <span>{question}</span>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-soft text-primary transition-colors group-open:bg-primary group-open:text-primary-foreground">
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                    </span>
                  </summary>
                  <p className="max-w-[600px] pb-5 pr-10 text-sm leading-relaxed text-muted-foreground">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {cartCount > 0 && !isCartOpen && (
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="fixed inset-x-3 bottom-3 z-30 flex h-14 items-center gap-2.5 rounded-[18px] bg-primary px-[18px] text-[15px] font-extrabold text-primary-foreground shadow-[var(--shadow-float)] sm:hidden"
        >
          <ShoppingBag className="h-5 w-5" />
          Ver carrinho · {cartCount} {cartCount === 1 ? "item" : "itens"}
          <span className="ml-auto tabular-nums">{brl(cartTotal)}</span>
        </button>
      )}
      <WhatsAppHelp raised={cartCount > 0} />

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
