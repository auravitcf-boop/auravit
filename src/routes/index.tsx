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
import { CategoryHero, SubcategoryChips, categoryPoints } from "@/components/catalog/CategoryPage";
import { useAutoAdvance } from "@/hooks/useAutoAdvance";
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
import {
  buildCategoryTree,
  joinCategoryPath,
  pathStartsWith,
  productCategoryPath,
  splitCategoryPath,
  type CategoryNode,
} from "@/utils/category-tree";
import { isHeroProductPath } from "@/utils/product-url";
import { ProductCard, regularListPrice } from "@/components/catalog/ProductCard";
import { effectivePrice, hasAmpouleVariant, parseCartKey, type Product } from "@/types";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";
import { CategoryCarousel } from "@/components/catalog/CategoryCarousel";
import { sortCatalog } from "@/utils/catalog-sort";
import { useCart, useCartCount } from "@/hooks/useCart";

// Fotos dos banners servidas pelo próprio site (o endereço /__l5e/ do Lovable dá 404 no auravit.site).
const deliveryPhoto = { url: "/banners/banner-entrega.webp" };
const deliveryMap = { url: "/banners/banner-entrega-mapa.svg", mobileUrl: "/banners/banner-entrega-mapa-mobile.svg" };
const perfumesPhoto = { url: "/banners/banner-perfumes-contraste.webp" };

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

/** Banners do topo: o primeiro mostra o produto em destaque; o de entrega, a cena 3D sobre o mapa; o último, uma foto de fundo. */
const SLIDES = [
  {
    eyebrow: "",
    title: "Tudo o que você procura, em poucos cliques.",
    text: "Busque pelo nome ou escolha uma categoria.",
    photo: "",
    mobilePhoto: "",
    tone: "",
    warm: false,
    delivery: false,
  },
  {
    eyebrow: "Enviamos para você",
    title: "Do Paraguai até a sua porta.",
    text: "A gente cuida do envio e você acompanha cada etapa.",
    photo: deliveryPhoto.url,
    mobilePhoto: deliveryPhoto.url,
    tone: "",
    warm: false,
    delivery: true,
  },
  {
    eyebrow: "",
    title: "Perfumes árabes para todos os estilos.",
    text: "Veja as fragrâncias disponíveis.",
    photo: perfumesPhoto.url,
    mobilePhoto: perfumesPhoto.url,
    tone: "var(--hero-tone-perfumes)",
    warm: true,
    delivery: false,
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

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  // Banners do topo: cada um leva para a categoria escolhida no painel (Produtos > Banner da loja).
  const heroBanner = settings?.heroBanner;
  // O banner 1 só mostra produtos de Emagrecimento › Tirzepatida (o escolhido no painel, senão o primeiro deles).
  const heroChoices = onSale.filter((p) => isHeroProductPath(pathOf(p)));
  const heroProduct = heroChoices.find((p) => p.id === heroBanner?.productId) ?? heroChoices[0] ?? onSale[0];
  const bannerCategory = (i: number) => {
    const chosen = heroBanner?.categories[i];
    if (chosen !== null && chosen !== undefined) return chosen;
    // Ainda não escolhido: o 1º leva à categoria do produto dele e o dos perfumes, a Perfumes.
    if (i === 0) return heroProduct?.category ?? "";
    if (SLIDES[i]?.warm) return onSale.some((p) => p.category === "Perfumes") ? "Perfumes" : "";
    return "";
  };
  // Foto de fundo que não carrega some (o banner fica só azul), em vez de mostrar a imagem quebrada.
  const hidePhotoSlide = (img: HTMLImageElement) => {
    const slideEl = img.closest<HTMLElement>(".hero-photo-slide");
    if (slideEl) slideEl.style.display = "none";
  };
  useEffect(() => {
    document
      .querySelectorAll<HTMLImageElement>(".hero-photo-slide img")
      .forEach((img) => img.complete && img.naturalWidth === 0 && hidePhotoSlide(img));
  }, []);
  const { index: slide, go: goSlide } = useAutoAdvance(SLIDES.length, 6000);


  // Página da categoria: subcategorias da categoria aberta.
  const rootNode = drawerTree.find((n) => n.name.toLowerCase() === activeGroup.toLowerCase());
  const subcats = rootNode?.children ?? [];
  const activeSub = subcats.find((n) => n.name.toLowerCase() === activePath[1]?.toLowerCase())?.name;
  // Cabeçalho da categoria: o texto cita as subcategorias (até 3) e a foto é de um produto dela, de preferência em oferta.
  const categoryItems = activeGroup ? onSale.filter((p) => pathStartsWith(pathOf(p), activePath)) : [];
  const categoryPhoto = categoryItems.find((p) => p.image && onPromo(p)) ?? categoryItems.find((p) => p.image);
  const subNames = subcats.map((n) => n.name);
  const categoryText =
    subNames.length > 0 && subNames.length <= 3
      ? `${new Intl.ListFormat("pt-BR").format(subNames)}. Originais e lacrados de fábrica.`
      : "Produtos originais e lacrados de fábrica.";
  // Categoria aberta sem filtro: uma fileira por subcategoria, como na página inicial. Com uma só, vai direto para a grade.
  const subRows = (() => {
    if (isLoading || activePath.length !== 1 || plain(q).trim() || sort || subcats.length < 2) return [];
    const inSub = (p: Product) => subNames.some((n) => pathStartsWith(pathOf(p), [activeGroup, n]));
    return [
      ...subNames.map((name) => ({ name, items: shown.filter((p) => pathStartsWith(pathOf(p), [activeGroup, name])) })),
      { name: "", items: shown.filter((p) => !inSub(p)) },
    ].filter((r) => r.items.length > 0);
  })();
  const pickSub = (name?: string) => setGroup(joinCategoryPath(name ? [activeGroup, name] : [activeGroup]));
  const openCategory = (cat: string) => {
    setQ("");
    navigate({ to: ".", search: (prev) => {
      const { cat: _cat, ...rest } = prev;
      return cat ? { ...rest, cat } : rest;
    } });
    window.scrollTo({ top: 0 });
  };

  const sortSelect = (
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
  );

  const productGrid = (className: string) => (
    <div className={className}>
      {isLoading ? (
        Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
      ) : onSale.length === 0 ? (
        <div className="col-span-full px-6 py-11 text-center card-soft">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-soft text-primary">
            <Package className="h-7 w-7" />
          </span>
          <p className="mt-4 font-display text-xl font-extrabold tracking-tight text-foreground">Uau, nosso estoque esgotou!</p>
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
  );

  const searchForm = (className: string, label = "Buscar produto") => (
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
        placeholder={label}
        aria-label={label}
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
    <div className={`flex min-h-screen flex-col bg-background ${cartCount > 0 ? "max-sm:pb-[calc(62px+env(safe-area-inset-bottom))]" : ""}`}>
      <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} current="loja" hideSearch transparent activeCategory={activeGroup || undefined} />

      <main className="flex-1">
        {!activeGroup && (
        <>
        {/* O banner começa no topo da página e continua atrás do cabeçalho transparente. */}
        <section
          onClick={(e) => {
            // O banner inteiro abre a categoria dele; busca e pontinhos continuam fazendo o de sempre.
            if ((e.target as HTMLElement).closest("form, button, input, a")) return;
            const cat = bannerCategory(slide);
            if (cat) openCategory(cat);
          }}
          className={`relative isolate overflow-hidden rounded-b-[26px] pb-[58px] pt-[62px] hero-blue sm:rounded-b-[36px] sm:pb-[92px] sm:pt-[76px] ${bannerCategory(slide) ? "cursor-pointer" : ""}`}
        >
          {SLIDES.map((s, i) =>
            s.delivery ? (
              <div
                key={s.title}
                aria-hidden
                className={`absolute inset-0 -z-10 transition-opacity duration-700 hero-delivery ${i === slide ? "opacity-100" : "opacity-0"}`}
              >
                <picture>
                  <source media="(max-width: 767px)" srcSet={deliveryMap.mobileUrl} />
                  <img src={deliveryMap.url} alt="" loading="lazy" fetchPriority="low" decoding="async" className="absolute inset-0 size-full object-cover object-right" />
                </picture>
                <img
                  src={s.photo}
                  alt=""
                  width={1800}
                  height={1380}
                  loading="lazy"
                  fetchPriority="low"
                  decoding="async"
                  className="absolute h-auto hero-delivery-scene"
                />
              </div>
            ) : s.photo ? (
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
                    onError={(e) => hidePhotoSlide(e.currentTarget)}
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
          {/* No celular só o 1º banner tem o produto ao lado; nos outros o texto usa a largura toda. */}
          <div className={`mx-auto grid max-w-[1200px] ${slide === 0 ? "grid-cols-[minmax(0,1fr)_116px]" : "grid-cols-1"} items-center gap-3 px-4 pt-3.5 sm:grid-cols-1 sm:gap-4 sm:px-6 sm:pt-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-8`}>
            <div className="min-w-0">
              <div className="grid" aria-live="off">
                {SLIDES.map((s, i) => {
                  const Title = i === 0 ? "h1" : "p";
                  return (
                    <div
                      key={s.title}
                      aria-hidden={i !== slide}
                      className={`col-start-1 row-start-1 self-center transition-opacity ${i === slide ? "opacity-100 delay-150 duration-500" : "pointer-events-none opacity-0 duration-150"} ${s.delivery ? "text-balance max-md:pr-[168px]" : ""}`}
                    >
                      {s.eyebrow && (
                        <p className="mb-2 text-[12px] font-extrabold uppercase tracking-[0.14em] opacity-85 sm:mb-3 sm:text-[13.5px]">
                          {s.eyebrow}
                        </p>
                      )}
                      <Title className="text-[24px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:leading-[1.06] sm:text-[44px] lg:text-[54px]">
                        {s.title}
                      </Title>
                      {s.text && (
                        <p className="mt-2 max-w-[430px] text-[13px] leading-normal opacity-90 sm:mt-4 sm:text-[17px]">
                          {s.text}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {searchForm("mt-5 hidden h-[52px] max-w-[480px] sm:mt-7 sm:flex sm:h-[58px]")}
              <div className="mt-1.5 flex gap-1.5 sm:mt-5">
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
              className={`relative mx-auto grid h-[116px] w-full place-items-center transition-opacity duration-700 sm:h-[280px] md:h-[330px] ${slide === 0 ? "opacity-100" : "opacity-0 max-sm:hidden"}`}
            >
              <span
                aria-hidden
                className="absolute h-[116px] w-[116px] rounded-full bg-primary-foreground/15 sm:h-[280px] sm:w-[280px] md:h-[320px] md:w-[320px]"
              />
              <span className="relative grid h-[104px] w-[104px] place-items-center overflow-hidden rounded-[20px] bg-card p-2 shadow-[var(--shadow-float)] sm:h-[250px] sm:w-[250px] sm:rounded-[30px] sm:p-4 md:h-[290px] md:w-[290px]">
                {heroProduct ? (
                  <img
                    src={heroProduct.image}
                    alt={heroProduct.name}
                    width={640}
                    height={640}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="h-full min-h-0 w-full object-contain"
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
        </>
        )}
        {activeGroup && (
          <>
            <CategoryHero
              title={activeGroup}
              text={categoryText}
              product={categoryPhoto}
              onHome={() => openCategory("")}
              mobileSearch={searchForm("mt-4 flex h-[52px] sm:hidden")}
              desktopSearch={searchForm("mt-6 hidden h-[58px] max-w-[480px] sm:flex", `Buscar em ${activeGroup}`)}
            />
            <TrustPills key={activeGroup} points={categoryPoints(categoryItems.some(hasAmpouleVariant))} />
          </>
        )}

        {/* Catálogo: na página inicial, uma linha em carrossel por categoria; com categoria escolhida, a página dela. */}
        <section id="catalogo" className="scroll-mt-2 overflow-x-clip pt-3 sm:pt-4">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            {activeGroup ? (
              <>
                {subRows.length > 0 ? (
                  subRows.map((r, i) => (
                    <CategoryCarousel
                      key={r.name}
                      title={r.name || "Mais produtos"}
                      products={r.items}
                      onSeeAll={r.name ? () => openCategory(joinCategoryPath([activeGroup, r.name])) : undefined}
                      priority={i === 0}
                    />
                  ))
                ) : (
                  <>
                    {plain(q).trim() && (
                      <h2 className="mt-4 text-[19px] font-extrabold tracking-tight text-foreground sm:text-[22px]">
                        Resultados para “{q.trim()}”
                      </h2>
                    )}
                    <div className="mb-3 mt-4 flex flex-wrap items-center gap-2 sm:mb-4 sm:mt-6 sm:flex-nowrap">
                      {subcats.length > 0 && (
                        <SubcategoryChips options={subcats.map((n) => n.name)} value={activeSub} onPick={pickSub} />
                      )}
                      <div className="ml-auto shrink-0">{sortSelect}</div>
                    </div>
                    {productGrid("grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-[18px] lg:grid-cols-4")}
                  </>
                )}
              </>
            ) : showRows ? (
              rows.map((r, i) => (
                <CategoryCarousel
                  key={r.cat || "sem-categoria"}
                  title={r.cat || "Mais produtos"}
                  products={r.items}
                  onSeeAll={r.cat ? () => openCategory(r.cat) : undefined}
                  priority={i === 0}
                />
              ))
            ) : (
              <>
                {plain(q).trim() && (
                  <h2 className="mt-4 text-[19px] font-extrabold tracking-tight text-foreground sm:text-[22px]">
                    Resultados para “{q.trim()}”
                  </h2>
                )}
                {productGrid("mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-[18px] lg:grid-cols-4")}
              </>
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

        {!activeGroup && (
        <>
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
        </>
        )}
      </main>

      <SiteFooter />

      {cartCount > 0 && !isCartOpen && (
        // Celular: WhatsApp e carrinho numa barra só, encostada no rodapé, sem cobrir os produtos.
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] sm:hidden">
          <div className="flex h-[61px] items-center gap-2.5 px-3.5">
            <a
              href={HELP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Falar com a Auravit no WhatsApp"
              className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-success/10 text-success"
            >
              <MessageCircle className="h-[22px] w-[22px]" />
            </a>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="flex h-[46px] min-w-0 flex-1 items-center gap-2.5 rounded-full bg-primary px-[18px] text-[14.5px] font-extrabold text-primary-foreground"
            >
              <ShoppingBag className="h-5 w-5" />
              Ver carrinho
              <span className="ml-auto tabular-nums">{brl(cartTotal)}</span>
            </button>
          </div>
        </div>
      )}
      <WhatsAppHelp hideOnMobile={cartCount > 0} />

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
