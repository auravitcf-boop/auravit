import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Heart, LogIn, Package, Search, ShoppingBag, UserRound } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { ProductCard } from "@/components/catalog/ProductCard";
import { CartDrawer } from "@/components/catalog/CartDrawer";
import { Input } from "@/components/ui/input";
import { cartStorage } from "@/services/storage";
import { useMyClient, useProducts } from "@/hooks/useDb";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/")({
  component: CatalogPage,
});


function CatalogPage() {
  const [cartOpen, setCartOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Todos");
  const [cartCount, setCartCount] = useState(0);
  const { session, isAdmin } = useAuth();
  const { data: client } = useMyClient();

  const { data: products = [] } = useProducts(true);


  useEffect(() => {
    const refresh = () => {
      const c = cartStorage.get();
      setCartCount(Object.values(c).reduce((s, n) => s + n, 0));
    };
    refresh();
    window.addEventListener("auravit:auravit:cart", refresh as EventListener);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("auravit:auravit:cart", refresh as EventListener);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const visible = useMemo(() => products.filter((p) => p.publicVisible), [products]);
  const categories = useMemo(
    () => ["Todos", ...Array.from(new Set(visible.map((p) => p.category)))],
    [visible],
  );
  const filtered = useMemo(() => {
    return visible.filter((p) => {
      const matchCat = category === "Todos" || p.category === category;
      const matchQ = query.trim().length === 0 ? true
        : `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(query.toLowerCase());
      return matchCat && matchQ;
    });
  }, [visible, category, query]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/40 glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <a href="#catalogo" className="hidden text-sm font-medium text-muted-foreground transition hover:text-foreground md:inline">Catálogo</a>
          <div className="flex items-center gap-2">
            <button onClick={() => setCartOpen(true)}
              className="relative rounded-full glass px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-white">
              <ShoppingBag className="mr-1.5 inline h-4 w-4" />
              <span className="hidden sm:inline">Carrinho</span>
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {cartCount}
                </span>
              )}
            </button>
            {session ? (
              <>
                <Link to="/minha-conta" search={{ tab: "favorites" }}
                  className="hidden rounded-full glass px-3 py-2 text-sm font-medium text-foreground transition hover:bg-white sm:inline-flex"
                  aria-label="Favoritos">
                  <Heart className="h-4 w-4" />
                </Link>
                <Link to="/minha-conta" search={{ tab: "orders" }}
                  className="rounded-full glass px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-white">
                  <Package className="mr-1.5 inline h-4 w-4" />
                  <span className="hidden sm:inline">Meus pedidos</span>
                </Link>
                <Link to="/minha-conta" search={{ tab: "profile" }}
                  className="rounded-full glass px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-white">
                  <UserRound className="mr-1.5 inline h-4 w-4" />
                  <span className="hidden sm:inline">Minha conta</span>
                </Link>
                {isAdmin && (
                  <Link to="/admin"
                    className="hidden rounded-full glass px-3 py-2 text-xs font-medium text-muted-foreground transition hover:text-foreground sm:inline-flex">
                    Admin
                  </Link>
                )}
              </>
            ) : (
              <Link to="/auth"
                className="rounded-full glass px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-white">
                <LogIn className="mr-1.5 inline h-4 w-4" />
                <span className="hidden sm:inline">Entrar</span>
              </Link>
            )}
          </div>
        </div>
      </header>


      <section className="relative overflow-hidden border-b border-border/40">
        <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-[420px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 animate-fade-in">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
            Auravit
          </p>
          <h1 className="mt-2 font-display text-2xl leading-tight tracking-tight text-foreground sm:text-3xl">
            <Greeting name={client?.name ?? null} />
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Confira os produtos disponíveis logo abaixo.
          </p>
        </div>
      </section>


      <section id="catalogo" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-3xl">Catálogo</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {visible.length} {visible.length === 1 ? "produto" : "produtos"} disponíveis
            </p>
          </div>
          <div className="relative w-full md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar..." className="h-10 border-border/60 bg-white/70 pl-9" />
          </div>
        </div>

        {categories.length > 2 && (
          <div className="mb-8 -mx-1 flex flex-wrap gap-1.5">
            {categories.map((c) => {
              const active = category === c;
              return (
                <button key={c} onClick={() => setCategory(c)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active ? "bg-primary text-primary-foreground"
                      : "border border-border/60 bg-white/60 text-muted-foreground hover:border-primary/30 hover:text-foreground"}`}>
                  {c}
                </button>
              );
            })}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 p-12 text-center">
            <p className="font-display text-lg">Nada encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">Tente outros termos ou categorias.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p) => (<ProductCard key={p.id} product={p} />))}
          </div>
        )}
      </section>

      <footer className="border-t border-white/40 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <Logo size={32} />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Auravit. Todos os direitos reservados.
          </p>
        </div>
      </footer>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}

function Greeting({ name }: { name: string | null }) {
  const [saudacao, setSaudacao] = useState<string | null>(null);
  useEffect(() => {
    const h = new Date().getHours();
    setSaudacao(h < 12 ? "bom dia" : h < 18 ? "boa tarde" : "boa noite");
  }, []);
  const first = name?.trim().split(" ")[0];
  if (!saudacao) return <>Olá, seja bem-vindo!</>;
  return <>Olá{first ? `, ${first}` : ""}, {saudacao}!</>;
}

