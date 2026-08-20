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
import { useEffect, useState, useMemo } from "react";
import { ArrowDown, ShieldCheck, ShoppingBag, Sparkle, Truck, MessageCircle, UserRound, HeartHandshake } from "lucide-react";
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
          <div className="flex items-center gap-2">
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
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:opacity-95 active:scale-[0.97]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Carrinho</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero acolhedor em vidro */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="glass-strong relative overflow-hidden rounded-[32px] px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16">
            <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-[var(--primary-glow)]/20 blur-3xl" />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
                  <Sparkle className="h-3.5 w-3.5" /> Catálogo oficial Auravit
                </span>
                <h1 className="mt-5 max-w-xl font-display text-3xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-4xl lg:text-[2.9rem]">
                  Cuidar de você pode ser simples,
                  <span className="text-primary"> seguro e humano.</span>
                </h1>
                <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Produtos originais, lacrados de fábrica e um atendimento próximo do início ao fim.
                  Escolha o seu, finalize em minutos e receba com acompanhamento real.
                </p>
                <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                  <a
                    href="#catalogo"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-bold text-primary-foreground shadow-[0_18px_38px_-18px_rgba(8,112,201,0.95)] transition hover:opacity-95 active:scale-[0.98]"
                  >
                    Ver catálogo <ArrowDown className="h-4 w-4" />
                  </a>
                  <Link
                    to="/minha-conta"
                    className="glass-surface inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold text-foreground transition hover:opacity-90 active:scale-[0.98]"
                  >
                    <UserRound className="h-4 w-4 text-primary" /> Meus pedidos
                  </Link>
                </div>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground lg:justify-start">
                  <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-primary" /> Originais e lacrados</span>
                  <span className="inline-flex items-center gap-1.5"><Truck className="h-4 w-4 text-primary" /> Envio para todo o Brasil</span>
                  <span className="inline-flex items-center gap-1.5"><MessageCircle className="h-4 w-4 text-primary" /> Suporte no WhatsApp</span>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {[
                  {
                    icon: HeartHandshake,
                    title: "Atendimento humano",
                    text: "Uma pessoa de verdade acompanha o seu pedido do carrinho até a entrega.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Procedência garantida",
                    text: "Produtos originais, lacrados de fábrica e armazenados com cuidado.",
                  },
                  {
                    icon: Truck,
                    title: "Entrega acompanhada",
                    text: "Motoboy nas regiões atendidas ou transportadora para o restante do país.",
                  },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="glass-surface glass-hover rounded-3xl p-5 sm:p-6">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-display text-base font-bold tracking-tight text-foreground">{title}</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                ))}
              </div>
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
            <div className="glass-surface rounded-full px-3.5 py-1.5 text-xs font-semibold text-muted-foreground">
              {isLoading ? "Carregando…" : `${sortedProducts.length} disponíveis`}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            ) : sortedProducts.length === 0 ? (
              <div className="glass-surface col-span-full rounded-3xl py-16 text-center text-sm text-muted-foreground">
                Nenhum produto disponível no momento.
              </div>
            ) : (
              sortedProducts.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)
            )}
          </div>
        </section>
      </main>

      <footer className="glass-surface !rounded-none !border-x-0 !border-b-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-6 sm:px-6">
          <Logo tagline={false} />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Auravit
          </p>
        </div>
      </footer>

      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
}
