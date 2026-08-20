/**
 * Execute esta instrucao no projeto: Apague a pagina de /auth /checkout /obrigado /privacidade /minha-conta e homepage

O tema de /admin e /rotas é separado desses acima, esses acima você deve criar algo totalmente profissional, premium igual está em auravit.lovable.app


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
import { ShoppingBag, User } from "lucide-react";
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
    <div className="flex min-h-screen flex-col bg-[#f8fafc] font-sans selection:bg-[#0870C9]/10">
      <header className="sticky top-0 z-50 w-full border-b border-[#f1f5f9] bg-white/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="transition-transform hover:scale-105 active:scale-95">
            <Logo tagline={false} />
          </Link>
          
          <div className="flex items-center gap-3 sm:gap-6">
            <nav className="hidden sm:flex items-center gap-6">
              <Link to="/" className="text-sm font-semibold text-[#0f172a] hover:text-[#0870C9] transition-colors">Catálogo</Link>
              <Link to="/minha-conta" className="text-sm font-semibold text-[#64748b] hover:text-[#0f172a] transition-colors">Meus Pedidos</Link>
            </nav>
            
            <div className="h-4 w-px bg-[#e2e8f0] hidden sm:block" />
            
            <button 
              onClick={() => setIsCartOpen(true)} 
              className="group relative p-2.5 rounded-full hover:bg-[#f1f5f9] transition-all"
            >
              <ShoppingBag className="h-5.5 w-5.5 text-[#0f172a] group-hover:text-[#0870C9] transition-colors" />
              <span className="absolute -top-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#0870C9] text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
                {Object.values(products).length > 0 ? Object.values(products).length : 0}
              </span>
            </button>
            
            <Link 
              to="/minha-conta" 
              className="hidden sm:flex items-center justify-center h-10 w-10 rounded-full bg-[#f1f5f9] hover:bg-[#e2e8f0] transition-colors"
            >
              <User className="h-5 w-5 text-[#64748b]" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <div className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-32">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-full pointer-events-none opacity-40">
            <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#0870C9]/10 rounded-full blur-[120px]" />
            <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-[#0ea5e9]/10 rounded-full blur-[100px]" />
          </div>

          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
            <div className="text-center space-y-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0870C9]/5 px-5 py-2 text-[11px] font-bold text-[#0870C9] border border-[#0870C9]/10 animate-fade-in">
                <span className="relative flex h-2 w-2">
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0870C9]"></span>
                </span>
                SAÚDE & PERFORMANCE DE ALTO NÍVEL
              </div>
              
              <h1 className="text-5xl sm:text-7xl font-display font-bold text-[#0f172a] tracking-tight leading-[1.1] animate-in slide-in-from-bottom-4 duration-700">
                O Futuro da sua <br className="hidden sm:block" />
                <span className="text-[#0870C9] bg-clip-text">Performance.</span>
              </h1>
              
              <p className="text-lg sm:text-xl text-[#64748b] max-w-2xl mx-auto leading-relaxed font-medium animate-in slide-in-from-bottom-8 duration-700 delay-100">
                Descubra nosso catálogo exclusivo de peptídeos e soluções premium <br className="hidden sm:block" />
                desenvolvidas para quem não aceita menos que a excelência.
              </p>
            </div>

            <div className="mt-20 sm:mt-28">
               <div className="flex items-center justify-between mb-10">
                 <h2 className="text-2xl font-display font-bold text-[#0f172a]">Catálogo Premium</h2>
                 <div className="h-px flex-1 mx-8 bg-[#e2e8f0] hidden sm:block" />
                 <div className="flex gap-2">
                   {/* Filter chips could go here */}
                 </div>
               </div>

               <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {isLoading ? (
                    Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
                  ) : sortedProducts.length === 0 ? (
                    <div className="col-span-full py-20 text-center">
                      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#f1f5f9] mb-4">
                        <ShoppingBag className="h-8 w-8 text-[#94a3b8]" />
                      </div>
                      <p className="text-[#64748b] font-medium">Nenhum produto disponível no momento.</p>
                    </div>
                  ) : (
                    sortedProducts.map((p, idx) => (
                      <div key={p.id} className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: `${idx * 50}ms` }}>
                        <ProductCard product={p} priority={idx < 4} />
                      </div>
                    ))
                  )}
               </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="mt-auto border-t border-[#f1f5f9] bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-8">
            <Logo size={32} tagline={false} />
            <div className="flex items-center gap-8 text-[13px] font-bold text-[#64748b]">
              <Link to="/privacidade" className="hover:text-[#0870C9] transition-colors uppercase tracking-widest">Privacidade</Link>
              <Link to="/auth" className="hover:text-[#0870C9] transition-colors uppercase tracking-widest">Entrar</Link>
              <Link to="/minha-conta" className="hover:text-[#0870C9] transition-colors uppercase tracking-widest">Pedidos</Link>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-[#f8fafc] text-center">
            <p className="text-[12px] font-medium text-[#94a3b8]">
              © {new Date().getFullYear()} Auravit Saúde & Performance. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </footer>

      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );
}
