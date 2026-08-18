// Execute esta instrucao no projeto: Ajuste todo o CSS para ser 100% responsivo, focando em uma experiência perfeita em dispositivos móveis e tablets. 

// Exemplo: 
// >> Confirmação de Pedido 
// Ao clicar, enviar/copiar modelo de mensagem:
// Olá Gabriele! 👋
// Recebemos seu pedido na Auravit. Segue o resumo:
// * 1x Tirzec 15mg · Caixa — R$ 990,00
// Subtotal: R$ 990,00
// Frete: R$ 100,00
// Total: R$ 1.090,00
// Aguardamos a confirmação para prosseguir com o seu pedido! 💚
// >> Saiu para entrega 
// Mensagem avisando que já saiu para entrega 
// Todos os modelos podem ser editados, excluidos e adicionados
import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";
import { ShoppingBag, User } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { cartStorage } from "@/services/storage";
import { ProductCard } from "@/components/catalog/ProductCard";
import { useProducts } from "@/hooks/useDb";
import { LgpdBanner } from "@/components/lgpd/LgpdBanner";
import { lazy, Suspense } from "react";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then(m => ({ default: m.CartDrawer })));


// Execute esta instrucao no projeto: Essa fonte está diferente da fonte do SaaS 
// Essa aba fica no histórico de compras daquele cliente, atualize essa fonte para igual a do SaaS

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    title: "Auravit | Qualidade e Tecnologia em Saúde",
    meta: [
      {
        name: "description",
        content: "Descubra a Auravit. Oferecemos os melhores produtos com a mais alta tecnologia para sua saúde e bem-estar.",
      },
      {
        property: "og:title",
        content: "Auravit | Qualidade e Tecnologia em Saúde",
      },
      {
        property: "og:description",
        content: "Descubra a Auravit. Oferecemos os melhores produtos com a mais alta tecnologia para sua saúde e bem-estar.",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
    ],
  }),
});

function HeaderComponent() {
  const [cartCount, setCartCount] = useState(0);
  useEffect(() => {
    const refresh = () => {
      const c = cartStorage.get();
      setCartCount(Object.values(c).reduce((s, n) => s + n, 0));
    };
    refresh();
    window.addEventListener("auravit:auravit:cart", refresh as EventListener);
    return () => window.removeEventListener("auravit:auravit:cart", refresh as EventListener);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-white/40 glass">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link to="/"><Logo /></Link>
        <div className="flex items-center gap-3">
           <Link to="/minha-conta" className="flex h-9 w-9 items-center justify-center rounded-full glass text-muted-foreground hover:text-foreground transition-colors" title="Minha Conta">
             <User className="h-5 w-5" />
           </Link>
           <button onClick={() => window.dispatchEvent(new CustomEvent("auravit:open-cart"))} className="relative rounded-full glass px-3.5 py-2 text-sm font-medium transition hover:bg-white">
             <ShoppingBag className="mr-1.5 inline h-4 w-4" />
             <span className="hidden sm:inline">Carrinho</span>
             {cartCount > 0 && (
               <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#151718] px-1 text-[10px] font-semibold text-white">
                 {cartCount}
               </span>
             )}
           </button>
        </div>
      </div>
    </header>
  );
}

function CatalogHero() {
  return (
    <section className="relative overflow-hidden pt-8 pb-12 sm:pt-12 sm:pb-20">
      <div className="container mx-auto px-4">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-[#151718] p-8 sm:p-12 md:p-16 border border-white/5">
          <div className="relative z-10 max-w-2xl">
            <span className="inline-block rounded-full bg-white/10 px-4 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase backdrop-blur-md mb-6">
              Catálogo Oficial
            </span>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl md:text-6xl mb-6">
              Explore o catálogo e faça seu pedido em poucos cliques.
            </h1>
            <p className="text-lg text-white/80 mb-8 max-w-lg">
              Produtos originais, lacrados de fábrica. Pedido rápido pelo WhatsApp.
            </p>
            <button 
              onClick={() => document.getElementById('catalog-grid')?.scrollIntoView({ behavior: 'smooth' })}
              className="group inline-flex items-center gap-2 rounded-full bg-[#151718] px-8 py-3.5 text-sm font-bold text-white transition-all hover:bg-black hover:scale-105 active:scale-95"
            >
              Ver ofertas
              <svg className="h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          
          {/* Decorative glows */}
          <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-white/10 blur-[100px]" />
          <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-black/10 blur-[80px]" />
        </div>
      </div>
    </section>
  );
}

function ProductGridComponent() {
  const { data: products = [], isLoading } = useProducts(true);
  const [activeCategory, setActiveCategory] = useState("Todos");
  
  if (isLoading) {
    return <div className="py-20 text-center text-muted-foreground">Carregando catálogo...</div>;
  }

  const categories = ["Todos", ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];
  
  const filteredProducts = (activeCategory === "Todos" 
    ? products 
    : products.filter(p => p.category === activeCategory)
  ).sort((a, b) => {
    const getRelevance = (name: string) => {
      const lower = name.toLowerCase();
      if (lower.includes("tirzepatida")) return 1;
      if (lower.includes("retatrutida")) return 2;
      if (lower.includes("peptideo") || lower.includes("peptídeo")) return 3;
      if (lower.includes("botox")) return 4;
      return 5;
    };
    return getRelevance(a.name) - getRelevance(b.name);
  });

  return (
    <section id="catalog-grid" className="container mx-auto px-4 pb-24">
      <div className="flex flex-col gap-8 md:flex-row">
        {/* Filters Sidebar */}
        <aside className="w-full md:w-64 shrink-0">
          <details className="md:block group" open>
            <summary className="flex md:hidden list-none items-center justify-between gap-2 mb-4 rounded-2xl border border-white/60 bg-white/70 p-4 shadow-sm backdrop-blur-xl cursor-pointer select-none">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                  </svg>
                </div>
                <h2 className="font-display font-bold text-foreground">Filtros</h2>
              </div>
              <svg className="h-5 w-5 transition-transform group-open:rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </summary>
            
            <div className="space-y-6 rounded-3xl border border-white/60 bg-white/70 p-6 shadow-sm backdrop-blur-xl md:mt-0">
              <div className="hidden md:flex items-center gap-2 mb-6">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                  </svg>
                </div>
                <h2 className="font-display font-bold text-foreground">Filtros</h2>
              </div>
              
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Categorias</h3>
                <div className="space-y-1">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-all ${
                        activeCategory === cat 
                          ? "bg-black text-white font-semibold shadow-md shadow-black/20" 
                          : "text-muted-foreground hover:bg-white hover:text-foreground"
                      }`}
                    >
                      <span>{cat}</span>
                      <span className={`text-[10px] rounded-full px-1.5 py-0.5 ${activeCategory === cat ? "bg-white/20" : "bg-muted"}`}>
                        {cat === "Todos" ? products.length : products.filter(p => p.category === cat).length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </details>
        </aside>
          <div className="rounded-3xl border border-white/60 bg-white/70 p-6 shadow-sm backdrop-blur-xl">
            <div className="flex items-center gap-2 mb-6">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
              </div>
              <h2 className="font-display font-bold text-foreground">Filtros</h2>
            </div>
            
            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Categorias</h3>
              <div className="space-y-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-all ${
                      activeCategory === cat 
                        ? "bg-black text-white font-semibold shadow-md shadow-black/20" 
                        : "text-muted-foreground hover:bg-white hover:text-foreground"
                    }`}
                  >
                    <span>{cat}</span>
                    <span className={`text-[10px] rounded-full px-1.5 py-0.5 ${activeCategory === cat ? "bg-white/20" : "bg-muted"}`}>
                      {cat === "Todos" ? products.length : products.filter(p => p.category === cat).length}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 space-y-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end justify-between">
            <div>
              <nav className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                <Link to="/" className="hover:text-foreground">Início</Link>
                <span>›</span>
                <span className="text-foreground font-medium">Catálogo</span>
              </nav>
              <h2 className="font-display text-3xl font-bold text-foreground">Catálogo</h2>
              <p className="text-sm text-muted-foreground">{filteredProducts.length} produtos encontrados</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-white/60 bg-white/70 px-4 py-2 text-xs backdrop-blur-xl">
                <span className="text-muted-foreground">Exibindo {filteredProducts.length} de {products.length}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground whitespace-nowrap">Ordenar por</span>
                <select className="rounded-xl border border-white/60 bg-white/70 px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-black/20">
                  <option>Relevância</option>
                  <option>Preço: Menor para Maior</option>
                  <option>Preço: Maior para Menor</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p, idx) => (
              <ProductCard key={p.id} product={p} priority={idx < 4} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function FooterComponent() {
  return (
    <footer className="border-t border-border bg-white/30 py-12">
      <div className="container mx-auto px-4 text-center">
        <Logo size={32} tagline={false} />
        <p className="mt-4 text-xs text-muted-foreground">
          © {new Date().getFullYear()} Auravit. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}

function Index() {
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background selection:bg-black/20">
      <HeaderComponent />
      <main className="flex-1">
        <CatalogHero />
        <ProductGridComponent />
      </main>
      <FooterComponent />
      <Suspense fallback={null}>
        <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      </Suspense>
      <Suspense fallback={null}><LgpdBanner /></Suspense>
    </div>
  );
}


