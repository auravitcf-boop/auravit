// Execute esta instrucao no projeto: Você adicionou a forma de pagamento e mudou o catalogo. O catalogo deve ser como estava, só adicionar a forma de pagamento igual está.
import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";
import { ShoppingBag } from "lucide-react";
import { Link } from "@tanstack/react-router";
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
           <Link to="/minha-conta" className="text-sm font-medium text-muted-foreground hover:text-foreground">Minha Conta</Link>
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

function HeroComponent() {
  return (
    <section className="relative overflow-hidden py-20 sm:py-32">
      <div className="container relative z-10 mx-auto px-4 text-center">
        <h1 className="font-display text-5xl font-bold tracking-tight text-foreground sm:text-7xl">
          Sua saúde, <span className="text-primary">nossa tecnologia.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          Produtos de alta performance para quem busca o máximo em bem-estar e resultados.
        </p>
      </div>
      <div className="absolute inset-0 -z-10 [background:radial-gradient(1000px_600px_at_50%_-20%,rgba(22,131,247,0.1),transparent)]" />
    </section>
  );
}

function ProductGridComponent() {
  const { data: products = [], isLoading } = useProducts(true);
  
  if (isLoading) {
    return <div className="py-20 text-center text-muted-foreground">Carregando catálogo...</div>;
  }

  return (
    <section className="container mx-auto px-4 py-20">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

function FooterComponent() {
  return (
    <footer className="border-t border-border bg-secondary/30 py-12">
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
        <HeroComponent />
        <ProductGridComponent />
      </main>
      <FooterComponent />
      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );
}

