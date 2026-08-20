/**
 * Execute esta instrucao no projeto: Melhore toda a estética da interface, aplicando princípios modernos de UI/UX para criar uma experiência visual premium, sofisticada, limpa e profissional.
 *
 * ### REGRA PRINCIPAL — MANTER CHARCOAL DARK
 * O sistema deve continuar obrigatoriamente no design system Charcoal Dark atual.
 * Não quero: Tema azul, Tema roxo, Tema preto puro, Gradientes coloridos, Visual neon, Visual glassmorphism exagerado, Cards excessivamente arredondados, Interface genérica de SaaS, Retorno ao modelo visual antigo.
 * A evolução deve acontecer dentro do Charcoal Dark, não através da criação de outro tema.
 *
 * ### DIREÇÃO VISUAL
 * Refine a interface utilizando: Espaçamento mais consistente e bem distribuído, Hierarquia visual clara, Tipografia moderna e elegante, Pesos tipográficos bem definidos, Contraste equilibrado, Bordas sutis, Sombras discretas, Ícones consistentes, Alinhamentos precisos, Densidade visual profissional, Estados de hover, focus, active e disabled bem definidos, Componentes visualmente coerentes entre si.
 * O resultado deve transmitir a sensação de um software premium, maduro e bem projetado, sem parecer exageradamente decorativo.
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
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo tagline={false} />
          <div className="flex items-center gap-4">
            <button onClick={() => setIsCartOpen(true)} className="relative p-2 text-muted-foreground hover:text-foreground">
              <ShoppingBag className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 text-center space-y-6">
          <h1 className="text-5xl font-display font-bold text-foreground tracking-tight">Auravit</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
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
