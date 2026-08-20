/**
 * Execute esta instrucao no projeto: Apague somente a camada de interface/UI existente.
 *
 * Ou seja, quero remover completamente tudo que atualmente define como a interface é visualmente apresentada.
 *
 * Isso inclui a implementação visual existente de:
 *
 * Cores
 * Fundo
 * Tipografia
 * Hierarquia visual
 * Espaçamentos
 * Bordas
 * Contraste
 * Ícones
 * Botões
 * Inputs
 * Selects
 * Dropdowns
 * Menus
 * Popovers
 * Modais
 * Cards
 * Tabelas
 * Formulários
 * Calendários
 * Alertas
 * Badges
 * Hover
 * Focus
 * Active
 * Disabled
 * Loading
 * Empty states
 * Confirmações
 * Navegação visual
 * Componentes visuais internos
 * Classes de estilo antigas
 * Tokens de design antigos
 * Variáveis de cores antigas
 * Padrões visuais antigos
 * Componentes reutilizáveis responsáveis pela aparência antiga
 * Estilos específicos de páginas que fazem parte do design antigo
 *
 * Tudo relacionado à APARÊNCIA deve ser reconstruído.
 *
 * O QUE DEVE PERMANECER
 *
 * Mantenha integralmente:
 *
 * Todas as páginas existentes
 * Todas as rotas existentes
 * Todas as informações existentes
 * Todos os textos existentes
 * Todos os campos existentes
 * Todas as opções existentes
 * Todos os menus existentes em termos de conteúdo
 * Todos os filtros existentes
 * Todas as tabelas e seus dados
 * Todos os formulários e seus campos
 * Todos os fluxos
 * Todas as ações
 * Todas as funcionalidades
 * Toda a lógica de negócio
 * Todas as integrações
 * Todos os dados
 * Todas as permissões
 * Toda a estrutura funcional
 *
 * Nada disso deve ser removido ou alterado.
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
