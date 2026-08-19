/**
 * Execute esta instrucao no projeto: # Unified Design System Audit: Charcoal Dark Minimalist (Phase 2)

This plan covers the final visual standardization of administrative components to ensure a 100% consistent **Charcoal Dark minimalist** experience.

## Proposed Changes

### 1. Refine `ProductsTab.tsx` Dialog

- Update the "Novo produto" / "Editar produto" modal to match the flat charcoal aesthetic.

- Standardize internal spacing, input borders (`white/10`), and action buttons (`rounded-lg`).

- Fix nested component inconsistencies (CategoryPicker, ImageField).

### 2. Standardize `CostAssistant.tsx`

- Remove legacy `rounded-xl` and `rounded-full` utility classes.

- Update surface backgrounds from `bg-white/[0.03]` to flat `#1B1E22` or consistent transparency.

- Standardize borders to `white/5` or `white/10`.

- Update icon containers and tabs to use `rounded-lg` (8px).

### 3. Polish Shared UI Components

- **`src/styles.css`**: Remove any remaining `glass-strong` or generic `shadow-xl` from global overrides.

- **Dialogs & Selects**: Ensure all dropdowns and popovers use the flat charcoal background (`#1B1E22`) with `rounded-lg` corners.

### 4. General Admin Audit

- Final pass on `ClientsTab.tsx` and `ExpensesTab.tsx` to ensure all "Novo" buttons and form inputs are strictly `rounded-lg`.

- Standardize all "Cancel" buttons to `ghost` variant with `rounded-lg`.

## Technical Details

- **Surfaces**: Use `#1B1E22` for cards/dialogs and `#15171A` for page backgrounds.

- **Borders**: Enforce `1px solid rgba(255, 255, 255, 0.05)` or `0.1`.

- **Radii**: Replace all `rounded-full`, `rounded-xl`, `rounded-md`, and `rounded-sm` with `rounded-lg` (8px).

- **Primary Color**: Use `#3B82F6` (blue-500) for primary actions.

- **Typography**: Maintain `font-display` for titles and `text-[10px]` bold uppercase for section labels.
 *
 * ### OBJETIVO PRINCIPAL
 * O objetivo NÃO é criar um novo design.
 * O objetivo é **identificar todos os componentes, telas, formulários, modais, cards, botões, inputs, seletores, tabelas e elementos que ainda estejam utilizando o visual antigo e substituí-los pelo padrão visual atual**.
 * Use como referência visual os componentes que já estão corretos no novo design.
 * **Não altere a identidade visual atual para outro estilo. Não introduza novos padrões visuais.**
 *
 * ---
 *
 * ## 1. PADRÃO VISUAL OBRIGATÓRIO
 * Toda a área `/admin` e `/rotas` deve seguir rigorosamente estas regras:
 * ### Cores
 * * Fundo principal: `#15171A`
 * * Superfícies / cards: `#1B1E22`
 * * Cor primária / ações: `#3B82F6`
 * * Bordas: `border-white/5`
 * * Textos principais: branco / alto contraste
 * * Textos secundários: tons suaves de cinza
 * ### Bordas e cantos
 * * Usar **8px de border-radius (`rounded-lg`)**
 * * Evitar elementos excessivamente arredondados
 * * NÃO utilizar `rounded-full` em botões, inputs, cards ou componentes que não sejam realmente circulares
 * * Remover visual de "pill"
 * * Utilizar bordas finas e discretas de aproximadamente `1px`
 * ### Estilo geral
 * O visual deve ser: Minimalista, Flat, Profissional, Premium, Organizado, Moderno, Consistente.
 * Sem excesso de sombras, glassmorphism, gradientes desnecessários, elementos "bubbly".
 *
 * ---
 *
 * # 2. AUDITORIA COMPLETA
 * Percorra TODAS as telas em `/admin/*` e `/rotas/*`.
 * Verifique individualmente: Páginas, Modais, Formulários, Cards, Tabelas, Inputs, etc.
 *
 * ---
 *
 * # 3. CORREÇÃO ESPECÍFICA — "NOVO PEDIDO"
 * O componente **"Novo Cadastro"** deve ser completamente atualizado para o novo padrão.
 *
 * ---
 * # 4. NOVO CADASTRO
 * Todos os campos (Nome, Telefone, CEP, etc.) devem usar o padrão visual atual.
 *
 * ---
 * # 5. ADMINISTRAÇÃO
 * Dashboard, Operação, Pedidos, Clientes, Produtos, Configurações. Todos devem ser consistentes.
 *
 * ---
 * # 6. ROTAS / LOGÍSTICA
 * O `/rotas` deve ter exatamente a mesma linguagem visual do `/admin`.
 *
 * ---
 * # 7. COMPONENTES COMPARTILHADOS
 * Padronize componentes reutilizados.
 *
 * ---
 * # 8. IMPORTANTE — NÃO ALTERAR FUNCIONALIDADES
 * Apenas ajustes de interface.
 *
 * ---
 * # 9. REGRA DE CONSISTÊNCIA
 * Se um componente já possui o novo visual correto, use-o como referência.
 *
 * ---
 * # 10. VERIFICAÇÃO FINAL
 * Garantir que tudo segue o padrão Charcoal Dark minimalista.
 *
 * // Exemplo: 
 * // >> Confirmação de Pedido 
 * // Olá Gabriele! 👋 ...
 */
import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";
import { ShoppingBag, User, ShieldCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { cartStorage } from "@/services/storage";
import { ProductCard } from "@/components/catalog/ProductCard";
import { useProducts } from "@/hooks/useDb";
import { LgpdBanner } from "@/components/lgpd/LgpdBanner";
import { CartDrawer } from "@/components/catalog/CartDrawer";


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
  const { isAdmin, loading: authLoading } = useAuth();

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
           {!authLoading && isAdmin && (
             <Link to="/admin" className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors" title="Painel Administrativo">
               <ShieldCheck className="h-5 w-5" />
             </Link>
           )}
           <Link to="/minha-conta" className="flex h-9 w-9 items-center justify-center rounded-full glass text-muted-foreground hover:text-foreground transition-colors" title="Minha Conta">
             <User className="h-5 w-5" />
           </Link>
           <button onClick={() => window.dispatchEvent(new CustomEvent("auravit:open-cart"))} className="relative rounded-full glass px-3.5 py-2 text-sm font-medium transition hover:bg-white">
             <ShoppingBag className="mr-1.5 inline h-4 w-4" />
             <span className="hidden sm:inline">Carrinho</span>
             {cartCount > 0 && (
               <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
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
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#1683F7] via-[#0060c0] to-[#00c0a0] p-8 sm:p-12 md:p-16 shadow-[0_20px_50px_-20px_rgba(22,131,247,0.5)]">
          <div className="relative z-10 max-w-2xl">
            <span className="inline-block rounded-full bg-white/10 px-4 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase  mb-6">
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
        <aside className="w-full md:w-64 shrink-0 space-y-6">
          <div className="rounded-3xl border border-white/60 bg-white/70 p-6 shadow-sm ">
            <div className="flex items-center gap-2 mb-6">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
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
                        ? "bg-primary text-white font-semibold shadow-md shadow-primary/20" 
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
              <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-white/60 bg-white/70 px-4 py-2 text-xs ">
                <span className="text-muted-foreground">Exibindo {filteredProducts.length} de {products.length}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground whitespace-nowrap">Ordenar por</span>
                <select className="rounded-xl border border-white/60 bg-white/70 px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20">
                  <option>Relevância</option>
                  <option>Preço: Menor para Maior</option>
                  <option>Preço: Maior para Menor</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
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
    <div className="flex min-h-screen flex-col bg-background selection:bg-primary/20">
      <HeaderComponent />
      <main className="flex-1">
        <CatalogHero />
        <ProductGridComponent />
      </main>
      <FooterComponent />
      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );
}


