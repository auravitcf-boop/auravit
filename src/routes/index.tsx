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
import { SiteFooter, SiteHeader } from "@/components/brand/Logo";
import { previewImageMeta } from "@/utils/format";
import heroGirlStanding from "@/assets/login-hero-girl.webp";
import { useEffect, useState, useMemo, lazy, Suspense } from "react";
import { Lock, MapPin, Package, Truck } from "lucide-react";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));
import { useProducts } from "@/hooks/useDb";
import { ProductCard, regularListPrice } from "@/components/catalog/ProductCard";
import { effectivePrice, hasAmpouleVariant, type Product } from "@/types";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";
import { useCartCount } from "@/hooks/useCart";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { q?: string } =>
    typeof s.q === "string" && s.q ? { q: s.q.slice(0, 60) } : {},
  component: Index,
  head: () => ({
    meta: [
      { title: "Auravit | Catálogo premium de saúde & performance" },
      {
        name: "description",
        content: "Catálogo premium Auravit: produtos originais, lacrados de fábrica e pedido rápido pelo WhatsApp.",
      },
      { property: "og:title", content: "Auravit · Saúde & performance" },
      {
        property: "og:description",
        content: "Produtos originais, lacrados de fábrica, com entrega rápida.",
      },
      { property: "og:type", content: "website" },
      ...previewImageMeta("loja"),
      { name: "twitter:title", content: "Auravit · Saúde & performance" },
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

function Index() {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cartCount = useCartCount();
  const { data: products = [], isLoading } = useProducts(true);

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
  const [group, setGroup] = useState("");

  // Esgotados saem da vitrine principal e aparecem pequenos no fim do catálogo.
  const onSale = useMemo(() => sortedProducts.filter((p) => p.available), [sortedProducts]);
  const offSale = useMemo(() => sortedProducts.filter((p) => !p.available), [sortedProducts]);

  const groups = useMemo(() => {
    const cats = [...new Set(onSale.map((p) => p.category).filter(Boolean))];
    return [...(onSale.some(onPromo) ? [PROMO] : []), ...(cats.length > 1 ? cats : [])];
  }, [onSale]);
  const activeGroup = groups.includes(group) ? group : "";
  const shown = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return onSale.filter((p) => {
      if (activeGroup && (activeGroup === PROMO ? !onPromo(p) : p.category !== activeGroup)) return false;
      const text = plain(`${p.name} ${p.category} ${p.subcategory} ${p.brand}`);
      return words.every((w) => text.includes(w));
    });
  }, [onSale, q, activeGroup]);

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        current="loja"
        query={q}
        onQuery={setQ}
      />

      <main className="flex-1">
        {/* Banner */}
        <section className="mx-auto max-w-[1200px] px-4 pt-[22px] sm:px-6">
          <div className="relative min-h-[290px] overflow-hidden rounded-[16px] bg-[linear-gradient(150deg,#053e78,#0870c9_55%,#0ea5e9)] p-5 text-white sm:min-h-[250px] sm:p-[38px]">
            <h1 className="relative z-10 text-2xl font-extrabold leading-[1.12] tracking-tight sm:text-[30px]">
              Saúde e performance
              <br />
              em poucos cliques.
            </h1>
            <p className="relative z-10 mt-2 max-w-[190px] text-[13px] leading-normal text-white/90 sm:max-w-[300px] sm:text-sm">
              Produtos lacrados e atendimento próprio.
            </p>
            <a
              href="#catalogo"
              className="relative z-10 mt-[18px] inline-flex h-[46px] items-center rounded-[10px] bg-white px-5 text-sm font-extrabold text-primary transition hover:bg-white/90"
            >
              Ver catálogo
            </a>
            <img
              src={heroGirlStanding}
              alt=""
              width={712}
              height={996}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="absolute bottom-0 right-2 h-[56%] w-auto object-contain sm:right-6 sm:h-[92%]"
            />
          </div>
          <ul className="mt-[18px] grid gap-2.5 sm:grid-cols-3 sm:gap-3.5">
            {(
              [
                [Truck, "Motoboy e transportadora", "Calcule no checkout"],
                [Lock, "Pix seguro", "QR Code ou copia e cola"],
                [MapPin, "Entrega com rastreio", "Acompanhe pelo site"],
              ] as const
            ).map(([Icon, title, text]) => (
              <li
                key={title}
                className="flex items-center gap-3 rounded-[14px] border border-border bg-card px-[18px] py-[15px]"
              >
                <Icon className="h-[23px] w-[23px] shrink-0 text-primary" />
                <span className="text-[13.5px] font-bold text-foreground">
                  {title}
                  <span className="block text-[12.5px] font-medium text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Catálogo */}
        <section
          id="catalogo"
          className="mx-auto max-w-[1200px] scroll-mt-32 px-4 pt-7 sm:scroll-mt-20 sm:px-6 sm:pt-[38px]"
        >
          <h2 className="text-[22px] font-extrabold tracking-tight text-foreground">Produtos</h2>
          {groups.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {["", ...groups].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroup(g)}
                  aria-pressed={activeGroup === g}
                  className={`rounded-full border px-[17px] py-2 text-[13px] font-bold transition ${
                    activeGroup === g
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary"
                  }`}
                >
                  {g || "Todos"}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            ) : onSale.length === 0 ? (
              <div className="col-span-full rounded-[16px] border border-border bg-card px-6 py-11 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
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
              <div className="col-span-full rounded-[16px] border border-border bg-card px-6 py-11 text-center">
                <p className="text-lg font-extrabold text-foreground">Nenhum produto encontrado</p>
                <button
                  type="button"
                  onClick={() => {
                    setQ("");
                    setGroup("");
                  }}
                  className="mt-4 inline-flex h-11 items-center rounded-[10px] bg-primary px-5 text-sm font-extrabold text-primary-foreground transition hover:bg-primary/90"
                >
                  Ver todos
                </button>
              </div>
            ) : (
              shown.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)
            )}
          </div>

          {!isLoading && !q && !activeGroup && offSale.length > 0 && (
            <div className="mt-10">
              <h3 className="text-base font-extrabold text-muted-foreground">Esgotados no momento</h3>
              <div className="mt-3 grid grid-cols-3 gap-2 opacity-60 sm:grid-cols-4 lg:grid-cols-6">
                {offSale.map((p) => (
                  <div key={p.id} className="rounded-2xl border border-border bg-card p-2 text-center">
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
        </section>
      </main>

      <SiteFooter />

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
