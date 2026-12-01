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
import heroGirlStanding from "@/assets/login-hero-girl.webp";
import { useEffect, useState, useMemo, lazy, Suspense } from "react";
import { ArrowDown, MessageCircle, ShieldCheck, Truck } from "lucide-react";
import { STORE_WHATSAPP } from "@/config/store";
import { waLink } from "@/utils/format";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));
import { useProducts } from "@/hooks/useDb";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";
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
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} current="loja" />

      <main className="flex-1">
        {/* Faixa de apresentação */}
        <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#0870c9,#1a8fe0)] text-white">
            <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="px-5 pt-7 sm:px-10 sm:py-11">
                <h1 className="max-w-xl font-display text-[28px] font-extrabold leading-[1.1] tracking-tight sm:text-4xl lg:text-[44px]">
                  Saúde e performance em poucos cliques.
                </h1>
                <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/85 sm:text-base">
                  Produtos originais e lacrados, com atendimento próprio. Escolha aqui e finalize pelo WhatsApp.
                </p>
                <a
                  href="#catalogo"
                  className="mt-6 inline-flex h-11 items-center gap-2 rounded-[10px] bg-white px-5 text-sm font-bold text-primary transition hover:bg-white/90 active:scale-[0.98]"
                >
                  Ver produtos <ArrowDown className="h-4 w-4" />
                </a>
                <ul className="mt-6 flex flex-col gap-2 text-[13px] font-semibold text-white/90 sm:flex-row sm:flex-wrap sm:gap-x-6">
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4" /> Originais e lacrados
                  </li>
                  <li className="flex items-center gap-2">
                    <MessageCircle className="h-4 w-4" /> Atendimento pelo WhatsApp
                  </li>
                  <li className="flex items-center gap-2">
                    <Truck className="h-4 w-4" /> Rastreio do pedido
                  </li>
                </ul>
              </div>
              <img
                src={heroGirlStanding}
                alt="Ilustração de uma cliente Auravit sorrindo com o celular"
                width={712}
                height={996}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="mx-auto h-44 w-auto object-contain sm:mr-10 sm:mt-6 sm:h-72 lg:h-80"
              />
            </div>
          </div>
        </section>

        {/* Catálogo */}
        <section id="catalogo" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10 sm:px-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">Produtos</h2>
            <span className="text-[13px] font-semibold text-muted-foreground">
              {isLoading ? "Carregando…" : `${onSale.length} ${onSale.length === 1 ? "disponível" : "disponíveis"}`}
            </span>
          </div>

          {!isLoading && onSale.length === 0 && (
            <div className="mt-5 flex flex-col items-start gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-[15px] font-extrabold text-foreground">Estoque esgotado no momento</p>
                <p className="mt-0.5 text-[13.5px] text-muted-foreground">
                  Fale com a gente no WhatsApp para saber da próxima remessa.
                </p>
              </div>
              <a
                href={waLink(STORE_WHATSAPP, "Olá! Quero saber quando chega a próxima remessa.") ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-emerald-600 px-5 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> Falar no WhatsApp
              </a>
            </div>
          )}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
              : onSale.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
          </div>

          {!isLoading && offSale.length > 0 && (
            <div className="mt-10">
              <p className="text-[13px] font-bold text-muted-foreground">Esgotados no momento</p>
              <div className="mt-3 grid grid-cols-3 gap-2 opacity-60 sm:grid-cols-4 lg:grid-cols-6">
                {offSale.map((p) => (
                  <div key={p.id} className="rounded-xl border border-border bg-card p-2 text-center">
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
