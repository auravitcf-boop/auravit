/**
 * Execute esta instrucao no projeto: Pra mim, nada mudou


 *
 * ## 1. PÁGINAS COM TEMA CLARO — AURAVIT BLUE
 * As seguintes rotas DEVEM utilizar exclusivamente o tema claro da AuraVit:
 * * `/homepage` (index), `/checkout`, `/minha-conta`, `/obrigado`, `/privacidade`, `/auth`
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
import { useEffect, useState, useMemo } from "react";
import { ShoppingBag, ShieldCheck, Sparkle, Truck, UserRound } from "lucide-react";
import { LgpdBanner } from "@/components/lgpd/LgpdBanner";
import { CartDrawer } from "@/components/catalog/CartDrawer";
import { useProducts } from "@/hooks/useDb";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Auravit | Catálogo premium de saúde & performance" },
      {
        name: "description",
        content:
          "Catálogo premium Auravit: produtos originais, lacrados de fábrica e pedido rápido pelo WhatsApp.",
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

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  return (
    <div className="page-aurora flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 w-full glass-surface !border-x-0 !border-t-0 !rounded-none">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Auravit — início">
            <Logo />
          </Link>
          <div className="flex items-center gap-1.5">
            <Link
              to="/minha-conta"
              aria-label="Minha conta"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition hover:bg-white/70 hover:text-foreground"
            >
              <UserRound className="h-5 w-5" />
            </Link>
            <button
              onClick={() => setIsCartOpen(true)}
              aria-label="Abrir carrinho"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_10px_24px_-12px_rgba(8,112,201,0.9)] transition hover:opacity-95 active:scale-[0.97]"
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              <span className="hidden sm:inline">Carrinho</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0a5fae] via-[#0870C9] to-[#22b0a4] p-8 sm:p-12 lg:p-16">
            <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-white/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
            <div className="relative max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white backdrop-blur-md">
                <Sparkle className="h-3.5 w-3.5" /> Catálogo oficial
              </span>
              <h1 className="mt-6 font-display text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Explore o catálogo e faça seu pedido em poucos cliques.
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-white/85">
                Produtos originais, lacrados de fábrica e atendimento próximo. Pedido rápido pelo WhatsApp.
              </p>
              <a
                href="#catalogo"
                className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-white/95 px-7 text-sm font-bold text-[#0a5fae] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] backdrop-blur-md transition hover:bg-white active:scale-[0.98]"
              >
                Ver ofertas
              </a>
            </div>

            <div className="relative mt-10 grid gap-3 sm:grid-cols-3">
              {[
                { icon: ShieldCheck, title: "Lote verificado", text: "Produtos lacrados e rastreáveis" },
                { icon: Truck, title: "Rastreio em 48h", text: "Código enviado após confirmação" },
                { icon: Sparkle, title: "Atendimento premium", text: "Suporte humano no WhatsApp" },
              ].map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-white/25 bg-white/10 p-4 backdrop-blur-md"
                >
                  <f.icon className="h-5 w-5 text-white" />
                  <p className="mt-3 text-sm font-semibold text-white">{f.title}</p>
                  <p className="mt-0.5 text-xs text-white/75">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Catálogo */}
        <section id="catalogo" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Produtos</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground">Catálogo</h2>
            </div>
            <div className="glass-surface rounded-full px-4 py-2 text-xs font-semibold text-muted-foreground">
              {isLoading ? "Carregando…" : `${sortedProducts.length} produtos disponíveis`}
            </div>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            ) : sortedProducts.length === 0 ? (
              <div className="glass-surface col-span-full rounded-3xl py-20 text-center text-muted-foreground">
                Nenhum produto disponível no momento.
              </div>
            ) : (
              sortedProducts.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)
            )}
          </div>
        </section>
      </main>

      <footer className="glass-surface !rounded-none !border-x-0 !border-b-0">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
          <Logo tagline={false} />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Auravit. Todos os direitos reservados.
          </p>
          <Link to="/privacidade" className="text-xs font-medium text-primary hover:underline">
            Política de Privacidade
          </Link>
        </div>
      </footer>

      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );
}

