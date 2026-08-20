/**
 * Execute esta instrucao no projeto: Ajuste a página de acesso à área exclusiva para que ela fique visualmente igual à PRIMEIRA imagem de referência que enviei.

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
import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";
import { useEffect, useState, useMemo } from "react";
import { ShoppingBag } from "lucide-react";
import { LgpdBanner } from "@/components/lgpd/LgpdBanner";
import { CartDrawer } from "@/components/catalog/CartDrawer";
import { useProducts } from "@/hooks/useDb";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    title: "Auravit | Saúde & Performance",
    meta: [
      {
        name: "description",
        content: "Catálogo premium e pedidos por WhatsApp.",
      },
    ],
  }),
});

function Index() {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const { data: products = [], isLoading } = useProducts(true);

  // Re-sorting products by relevance as per historical context: 
  // Tirzepatida, Retatrutida, Botox (assuming based on naming)
  const sortedProducts = useMemo(() => {
    const order = ["tirzepatida", "retatrutida", "peptideo", "botox"];
    return [...products].sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      
      const aIdx = order.findIndex(keyword => aName.includes(keyword));
      const bIdx = order.findIndex(keyword => bName.includes(keyword));
      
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
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />
          <div className="flex items-center gap-4">
            <button onClick={() => setIsCartOpen(true)} className="relative p-2 text-muted-foreground hover:text-foreground">
              <ShoppingBag className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 text-center space-y-6">
          <h1 className="text-5xl font-display font-bold text-foreground tracking-tight sm:text-6xl">Auravit</h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Catálogo premium e pedidos exclusivos via WhatsApp.
          </p>
          <div className="pt-8">
             <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 text-left">
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
                ) : sortedProducts.length === 0 ? (
                  <div className="col-span-full py-20 text-center text-muted-foreground">
                    Nenhum produto disponível no momento.
                  </div>
                ) : (
                  sortedProducts.map(p => <ProductCard key={p.id} product={p} />)
                )}
             </div>
          </div>
        </div>
      </main>

      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );
}
