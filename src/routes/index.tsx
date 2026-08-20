/**
 * Execute esta instrucao no projeto: Você não refez, eu quero que refaça do zero!
 * 
 * Faça agora uma **auditoria visual e estrutural completa** de todas as telas de `/admin` e `/rotas`.
 * 
 * O objetivo é eliminar completamente qualquer componente que ainda esteja utilizando o **visual antigo** e fazer com que toda a interface siga **exatamente o Design System Charcoal Dark já aprovado e existente na aplicação**.
 * 
 * ## REGRA PRINCIPAL — NÃO CRIAR UMA NOVA INTERPRETAÇÃO
 * 
 * **Não redesenhe o Charcoal Dark.**
 * 
 * Não crie uma nova versão, uma variação mais arredondada ou uma interpretação diferente.
 * 
 * Os componentes do Charcoal Dark que **já estão corretos na aplicação são a fonte de verdade**.
 * 
 * Antes de alterar qualquer componente, identifique os componentes que já possuem o visual correto e **reutilize exatamente suas regras de aparência, espaçamento, tipografia, bordas, estados e proporções**.
 * 
 * A interface deve parecer que **todos os componentes foram criados pelo mesmo Design System**.
 * 
 * ---
 * 
 * # 1. AUDITORIA COMPLETA
 * 
 * Percorra TODAS as páginas, componentes e estados existentes em:
 * 
 * * `/admin`
 * * `/rotas`
 * 
 * Procure especificamente por qualquer elemento que ainda tenha aparência do sistema antigo.
 * 
 * Audite:
 * 
 * * Dropdowns
 * * Selects
 * * Combobox
 * * Popovers
 * * Menus de contexto
 * * Menus de ações
 * * Menus de usuário
 * * Menus de notificações
 * * Filtros
 * * Seletores
 * * Menus de modelos
 * * Modais
 * * Dialogs
 * * Command menus
 * * Date pickers
 * * Menus de status
 * * Menus de ordenação
 * * Menus de três pontos
 * * Tooltips quando possuírem container visual
 * * Campos de seleção
 * * Listas suspensas
 * * Componentes de busca
 * * Elementos flutuantes
 * * Menus dentro de tabelas
 * * Menus dentro de cards
 * * Menus dentro de formulários
 * 
 * Não corrija apenas o componente identificado inicialmente.
 * 
 * **Faça uma busca global por componentes equivalentes e corrija todos.**
 * 
 * ---
 * 
 * # 2. PADRÃO VISUAL OBRIGATÓRIO
 * 
 * Todos os componentes devem seguir a mesma linguagem visual do Charcoal Dark.
 * 
 * ### Aplicação
 * 
 * * Fundo principal: `#15171A`
 * 
 * ### Containers / menus / dropdowns
 * 
 * * Fundo: `#1B1E22`
 * * Border: `1px solid rgba(255,255,255,0.05)`
 * * Border-radius: `8px`
 * * Usar `rounded-lg`
 * * Nunca utilizar `rounded-full`
 * * Nunca utilizar formato de pill/cápsula
 * * Sombras inexistentes ou extremamente sutis
 * * Sem glassmorphism
 * * Sem blur excessivo
 * * Sem gradientes
 * * Sem efeitos 3D
 * * Visual flat e profissional
 * 
 * ### Tipografia
 * 
 * Manter exatamente a mesma hierarquia tipográfica já utilizada pelos componentes corretos do Charcoal Dark.
 * 
 * Não criar tamanhos, pesos ou espaçamentos diferentes sem necessidade.
 * 
 * ### Espaçamento
 * 
 * O espaçamento deve ser:
 * 
 * * Compacto
 * * Consistente
 * * Profissional
 * * Sem excesso de padding
 * * Sem aparência de aplicativo mobile
 * 
 * ---
 * 
 * # 3. DROPDOWNS E MENUS
 * 
 * Todos os dropdowns devem possuir aparência de um **painel compacto e retangular**, seguindo o mesmo padrão do restante do sistema.
 * 
 * Não devem parecer:
 * 
 * * Cápsulas
 * * Pills
 * * Cards arredondados
 * * Menus mobile
 * * Componentes "bubbly"
 * * Elementos excessivamente flutuantes
 * 
 * Estrutura padrão:
 * 
 * * Container `#1B1E22`
 * * Border sutil
 * * `rounded-lg`
 * * Espaçamento interno compacto
 * * Itens alinhados
 * * Ícones pequenos
 * * Texto consistente
 * * Hover discreto
 * * Altura dos itens consistente
 * 
 * Cada item deve possuir:
 * 
 * * Ícone pequeno
 * * Texto
 * * Área de clique confortável
 * * Alinhamento vertical perfeito
 * * Hover discreto
 * 
 * ---
 * 
 * # 4. ESTADOS
 * 
 * Padronize também todos os estados.
 * 
 * ### Hover
 * 
 * Deve ser discreto.
 * 
 * Não utilizar:
 * 
 * * Brilho
 * * Glow
 * * Azul intenso
 * * Transformações
 * * Escalas
 * * Animações exageradas
 * 
 * ### Selected / Active
 * 
 * Utilizar o padrão já existente no Charcoal Dark.
 * 
 * ### Primary Action
 * 
 * O azul `#3B82F6` deve aparecer somente quando realmente representar:
 * 
 * * Ação primária
 * * Estado ativo
 * * Seleção
 * * Ação de destaque
 * 
 * Não transformar todos os elementos em azul.
 * 
 * ### Destructive
 * 
 * Manter o padrão de vermelho já utilizado no Design System existente.
 * 
 * ---
 * 
 * # 5. ELIMINAR COMPLETAMENTE O VISUAL ANTIGO
 * 
 * Procure no código por classes e padrões que possam estar causando a aparência antiga.
 * 
 * Especialmente:
 * 
 * * `rounded-full`
 * * `rounded-xl` excessivo
 * * `rounded-2xl`
 * * `rounded-3xl`
 * * pills
 * * badges excessivamente arredondados
 * * sombras fortes
 * * gradientes
 * * glassmorphism
 * * blur
 * * containers com aparência de bolha
 * * dropdowns com padding excessivo
 * * estilos inline diferentes
 * * componentes duplicados
 * * estilos específicos criados apenas para uma página
 * 
 * Quando encontrar esses padrões em componentes que deveriam seguir o Charcoal Dark, substitua pelo padrão correto.
 * 
 * **Não faça apenas uma troca de cor.**
 * 
 * Corrija:
 * 
 * * Estrutura
 * * Border radius
 * * Padding
 * * Margin
 * * Gap
 * * Altura
 * * Tipografia
 * * Border
 * * Shadow
 * * Hover
 * * Active
 * * Selected
 * * Focus
 * * Disabled
 * 
 * ---
 * 
 * # 6. COMPONENTES COMPARTILHADOS
 * 
 * Sempre que existir um componente compartilhado, faça a correção **no componente base**, e não individualmente em cada página.
 * 
 * Exemplo:
 * 
 * Se vários lugares utilizam o mesmo Dropdown, Select ou Popover:
 * 
 * **corrija o componente compartilhado uma única vez.**
 * 
 * A alteração deve refletir automaticamente em todos os lugares que utilizam esse componente.
 * 
 * Evite criar exceções específicas por página.
 * 
 * O objetivo é fortalecer o Design System e eliminar inconsistências.
 * 
 * ---
 * 
 * # 7. "NOVO PEDIDO", "NOVO CADASTRO" E FORMULÁRIOS
 * 
 * Faça uma atenção especial às telas:
 * 
 * * Novo Pedido
 * * Novo Cadastro
 * * Clientes
 * * Produtos
 * * Categorias
 * * Pedidos
 * * Rotas
 * * Qualquer formulário administrativo
 * 
 * Verifique se:
 * 
 * * Inputs
 * * Selects
 * * Combobox
 * * Dropdowns
 * * Botões
 * * Modais
 * * Campos de busca
 * * Seletores
 * 
 * estão utilizando exatamente o mesmo Charcoal Dark.
 * 
 * Não pode existir uma tela com o novo padrão e outra com componentes do sistema antigo.
 * 
 * ---
 * 
 * # 8. NÃO ALTERAR O QUE JÁ ESTÁ CORRETO
 * 
 * Não altere desnecessariamente componentes que já estão seguindo corretamente o Charcoal Dark.
 * 
 * A tarefa é:
 * 
 * **preservar o que já está aprovado + corrigir o que ainda está antigo.**
 * 
 * Não quero uma nova reformulação visual.
 * 
 * Quero **consistência absoluta**.
 * 
 * ---
 * 
 * # 9. CRITÉRIO VISUAL DE APROVAÇÃO
 * 
 * Depois das alterações, faça uma segunda auditoria visual completa.
 * 
 * Pergunte para cada componente:
 * 
 * > "Este componente parece ter sido criado pelo mesmo Design System Charcoal Dark dos componentes que já estão corretos?"
 * 
 * Se a resposta for não, corrija.
 * 
 * Não aceite:
 * 
 * * Um dropdown mais arredondado que outro
 * * Um select com estilo diferente
 * * Um modal com outro padrão
 * * Um popover com outra borda
 * * Um menu com sombra diferente
 * * Um botão com outro raio
 * * Um campo com aparência antiga
 * * Um componente azul que deveria ser neutro
 * * Um componente com aparência de pill
 * * Componentes visualmente inconsistentes entre `/admin` e `/rotas`
 * 
 * ---
 * 
 * # 10. RESULTADO FINAL OBRIGATÓRIO
 * 
 * Ao finalizar, `/admin` e `/rotas` devem apresentar **uma única linguagem visual consistente**.
 * 
 * O usuário não deve conseguir identificar quais componentes foram criados recentemente e quais já existiam anteriormente.
 * 
 * Tudo deve parecer parte do mesmo sistema.
 * 
 * ### Resumo da regra:
 * 
 * **Charcoal Dark existente = fonte de verdade.**
 * 
 * **Não criar nova interpretação.**
 * 
 * **Não apenas trocar cores.**
 * 
 * **Corrigir estrutura + proporção + espaçamento + bordas + tipografia + estados.**
 * 
 * **Eliminar completamente o visual antigo.**
 * 
 * **Corrigir componentes compartilhados sempre que possível.**
 * 
 * **Auditar `/admin` e `/rotas` novamente após a implementação.**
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
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
      <div className="space-y-6 max-w-md">
        <Logo size={64} />
        <h1 className="text-4xl font-display font-bold text-foreground tracking-tight">Estamos em manutenção</h1>
        <p className="text-muted-foreground leading-relaxed">
          Nossa interface está sendo reconstruída para oferecer a melhor experiência possível. 
          Por favor, retorne em breve.
        </p>
      </div>
      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );

}


