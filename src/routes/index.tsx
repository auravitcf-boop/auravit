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
import { createFileRoute, Link } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";
import heroGirlStanding from "@/assets/login-hero-girl.webp";
import { useEffect, useState, useMemo, lazy, Suspense } from "react";
import {
  ArrowDown,
  ShieldCheck,
  ShoppingBag,
  Sparkle,
  Truck,
  MessageCircle,
  UserRound,
  HeartHandshake,
} from "lucide-react";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));
import { useProducts } from "@/hooks/useDb";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";
import { useAuth } from "@/hooks/useAuth";
import { useCartCount } from "@/hooks/useCart";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Auravit | Catálogo premium de saúde & performance" },
      {
        name: "description",
        content: "Catálogo premium Auravit: produtos originais, lacrados de fábrica e pedido rápido pelo WhatsApp.",
      },
      { property: "og:title", content: "Auravit | Saúde & Performance" },
      {
        property: "og:description",
        content: "Catálogo premium de saúde e performance com pedido rápido pelo WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Auravit | Saúde & Performance" },
      { name: "twitter:description", content: "Catálogo premium e pedidos exclusivos via WhatsApp." },
    ],
  }),
});

function Index() {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cartCount = useCartCount();
  const { isAdmin } = useAuth();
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

  // Esgotados saem da vitrine principal e aparecem pequenos no fim do catálogo.
  const onSale = useMemo(() => sortedProducts.filter((p) => p.available), [sortedProducts]);
  const offSale = useMemo(() => sortedProducts.filter((p) => !p.available), [sortedProducts]);

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  return (
    <div className="page-aurora flex min-h-screen flex-col">
      <header className="sticky top-3 z-40 w-full px-3 pt-3 sm:px-6">
        <nav className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-2 rounded-full border border-border bg-card py-2 pl-3 pr-2 sm:pl-5">
          <Link to="/" aria-label="Auravit — início" className="shrink-0">
            <Logo />
          </Link>
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            <span className="hidden h-6 w-px bg-border sm:block" />
            <Link
              to="/"
              className="hidden rounded-full px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted sm:inline-flex"
            >
              Loja
            </Link>
            <Link
              to="/minha-conta"
              aria-label="Minha conta"
              className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-foreground transition hover:bg-muted"
            >
              <UserRound className="h-5 w-5 sm:hidden" />
              <span className="hidden sm:inline">Minha conta</span>
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                aria-label="Painel administrativo"
                title="Painel administrativo"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-primary transition hover:bg-primary/10"
              >
                <ShieldCheck className="h-5 w-5" />
              </Link>
            )}
            <span className="hidden h-6 w-px bg-border sm:block" />
            <button
              onClick={() => setIsCartOpen(true)}
              aria-label={cartCount > 0 ? `Abrir carrinho — ${cartCount} itens` : "Abrir carrinho"}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-95 active:scale-[0.97] sm:px-5"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Carrinho{cartCount > 0 ? ` · ${cartCount > 99 ? "99+" : cartCount}` : ""}</span>
            </button>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero compacto */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="brand-gradient relative overflow-hidden rounded-[28px] px-6 pt-10 text-primary-foreground sm:px-10 lg:px-14 lg:pt-0">
            <div className="promo-grain pointer-events-none absolute inset-0 opacity-25" />
            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary-foreground/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-14 h-56 w-56 rounded-full bg-primary-glow/45 blur-3xl" />
            <div className="pointer-events-none absolute left-[52%] top-9 hidden h-14 w-14 rotate-12 rounded-[18px] border border-primary-foreground/25 bg-primary-foreground/10 backdrop-blur-md lg:block" />
            <div className="pointer-events-none absolute right-6 top-6 h-12 w-12 rotate-12 rounded-[16px] border border-primary-foreground/25 bg-primary-foreground/10 backdrop-blur-md lg:hidden" />
            <div className="relative grid items-end gap-6 lg:grid-cols-[1.15fr_1fr]">
              <div className="lg:py-14">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/30 bg-primary-foreground/15 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] backdrop-blur-md">
                  <Sparkle className="h-3.5 w-3.5" /> Catálogo oficial
                </span>
                <h1 className="mt-5 max-w-xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-4xl lg:text-5xl">
                  Saúde e performance em poucos cliques.
                </h1>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 210 12"
                  className="mt-2 h-3 w-44 text-primary-foreground/80"
                  fill="none"
                >
                  <path d="M3 8.5C40 3.2 104 2.2 207 6.4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
                  Produtos originais, lacrados e com atendimento próprio. Faça seu pedido pelo WhatsApp.
                </p>
                <a
                  href="#catalogo"
                  className="mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-card/95 px-6 text-sm font-bold text-primary shadow-xl shadow-black/20 backdrop-blur-md transition hover:bg-card active:scale-[0.98]"
                >
                  Ver catálogo <ArrowDown className="h-4 w-4" />
                </a>
              </div>
              <img
                src={heroGirlStanding}
                alt="Ilustração de uma cliente Auravit sorrindo com o celular"
                width={712}
                height={996}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="mx-auto h-60 w-auto object-contain drop-shadow-2xl sm:h-72 lg:h-[22rem]"
              />
            </div>
          </div>
        </section>

        {/* Catálogo */}
        <section id="catalogo" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Catálogo</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">Produtos</h2>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary">
              <span className="h-2 w-2 rounded-full bg-primary" />
              {isLoading ? "Carregando…" : `${onSale.length} disponíveis`}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            ) : onSale.length === 0 ? (
              <div className="glass-surface col-span-full rounded-3xl py-16 text-center text-sm text-muted-foreground">
                Nenhum produto disponível no momento.
              </div>
            ) : (
              onSale.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)
            )}
          </div>

          {!isLoading && offSale.length > 0 && (
            <div className="mt-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
                Esgotados no momento
              </p>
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

      <footer className="glass-surface !rounded-none !border-x-0 !border-b-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-6 sm:px-6">
          <Logo tagline={false} />
          <Link to="/rastreio" search={{ pedido: "" }} className="text-xs font-semibold text-primary hover:underline">
            Rastrear pedido
          </Link>
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} Auravit</p>
        </div>
      </footer>

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
