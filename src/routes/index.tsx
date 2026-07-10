import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { LockKeyhole, Search, ShoppingBag } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { ProductCard } from "@/components/catalog/ProductCard";
import { CartDrawer } from "@/components/catalog/CartDrawer";
import { Input } from "@/components/ui/input";
import { storage, seedIfEmpty } from "@/services/storage";
import { useHydrated, useLocalValue } from "@/hooks/useLocalState";

export const Route = createFileRoute("/")({
  component: CatalogPage,
});

function CatalogPage() {
  const hydrated = useHydrated();
  const [cartOpen, setCartOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Todos");

  useEffect(() => {
    seedIfEmpty();
  }, []);

  const products = useLocalValue("auravit:products", storage.getProducts);
  const cart = useLocalValue("auravit:cart", storage.getCart);
  const cartCount = Object.values(cart).reduce((s, n) => s + n, 0);

  const visible = useMemo(
    () => products.filter((p) => p.publicVisible),
    [products],
  );
  const categories = useMemo(
    () => ["Todos", ...Array.from(new Set(visible.map((p) => p.category)))],
    [visible],
  );
  const filtered = useMemo(() => {
    return visible.filter((p) => {
      const matchCat = category === "Todos" || p.category === category;
      const matchQ = query.trim().length === 0
        ? true
        : `${p.name} ${p.description} ${p.category}`
            .toLowerCase()
            .includes(query.toLowerCase());
      return matchCat && matchQ;
    });
  }, [visible, category, query]);

  const featured = visible.filter((p) => p.featured).slice(0, 3);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/40 glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#catalogo" className="hover:text-foreground">Catálogo</a>
            <a href="#destaques" className="hover:text-foreground">Destaques</a>
            <a href="#sobre" className="hover:text-foreground">Nossa marca</a>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCartOpen(true)}
              className="relative rounded-full glass px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-white"
            >
              <ShoppingBag className="mr-1.5 inline h-4 w-4" />
              <span className="hidden sm:inline">Carrinho</span>
              {hydrated && cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {cartCount}
                </span>
              )}
            </button>
            <Link
              to="/admin"
              aria-label="Admin"
              className="rounded-full glass p-2 text-muted-foreground transition hover:text-foreground"
            >
              <LockKeyhole className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 md:grid-cols-[1.05fr_1fr] md:py-28">
          <div className="flex flex-col justify-center animate-fade-in">
            <span className="inline-flex w-fit items-center gap-2 rounded-full glass px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              Auravit · Saúde &amp; Performance
            </span>
            <h1 className="mt-6 font-display text-[2.75rem] leading-[1.02] tracking-tight text-foreground sm:text-5xl md:text-[3.75rem]">
              Protocolos premium, <br className="hidden sm:block" />
              <span className="italic text-primary">acompanhamento próximo.</span>
            </h1>
            <div className="mt-5 h-px w-24 gold-underline" />
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
              Tirzepatida, peptídeos e suplementação de alta performance com curadoria clínica
              e atendimento direto pelo WhatsApp — do primeiro contato ao follow-up de tratamento.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a
                href="#catalogo"
                className="rounded-full gradient-brand px-7 py-3.5 text-sm font-semibold tracking-wide text-primary-foreground shadow-elegant transition hover:brightness-110"
              >
                Ver catálogo completo
              </a>
              <a
                href="#sobre"
                className="rounded-full border border-border/70 bg-white/50 px-7 py-3.5 text-sm font-semibold text-foreground transition hover:bg-white"
              >
                Como funciona
              </a>
            </div>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-4 text-center">
              {[
                { k: "100%", v: "Procedência verificada" },
                { k: "1:1", v: "Atendimento consultivo" },
                { k: "24h", v: "Resposta pelo WhatsApp" },
              ].map((s) => (
                <div key={s.v} className="rounded-2xl border border-border/60 bg-white/50 p-3">
                  <div className="font-display text-lg text-primary">{s.k}</div>
                  <div className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    {s.v}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative animate-fade-in">
            <div className="absolute -left-10 -top-10 h-48 w-48 rounded-full bg-primary/25 blur-3xl" />
            <div className="absolute -bottom-10 -right-8 h-56 w-56 rounded-full bg-gold/25 blur-3xl" />
            <div className="glass-strong relative overflow-hidden rounded-[2rem] p-2">
              <img
                src="https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?w=1200&auto=format&fit=crop"
                alt="Coleção Auravit"
                className="h-[440px] w-full rounded-[1.6rem] object-cover"
              />
              <div className="pointer-events-none absolute inset-2 rounded-[1.6rem] ring-1 ring-white/40" />
            </div>
            <div className="glass absolute -bottom-6 left-6 hidden items-center gap-3 rounded-2xl px-4 py-3 sm:flex">
              <div className="grid h-9 w-9 place-items-center rounded-full gradient-gold text-[13px] font-bold text-foreground">A+</div>
              <div>
                <div className="text-xs font-semibold text-foreground">Follow-up clínico</div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Alerta na 5ª semana</div>
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* Featured */}
      {featured.length > 0 && (
        <section id="destaques" className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="font-display text-3xl">Destaques da temporada</h2>
              <p className="text-sm text-muted-foreground">Nossas escolhas do momento.</p>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Catalog */}
      <section id="catalogo" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-3xl">Catálogo completo</h2>
            <p className="text-sm text-muted-foreground">
              {visible.length} {visible.length === 1 ? "produto disponível" : "produtos disponíveis"}
            </p>
          </div>
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar produtos, categorias..."
              className="glass border-white/60 pl-9"
            />
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                category === c
                  ? "gradient-brand text-primary-foreground shadow-md"
                  : "glass text-foreground hover:bg-white"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="glass mt-8 rounded-3xl p-12 text-center">
            <p className="font-display text-xl">Nada encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tente outros termos ou categorias.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      <section id="sobre" className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="glass-strong grid gap-10 rounded-[2rem] p-10 md:grid-cols-3 md:p-14">
          <div className="md:col-span-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-primary">
              A metodologia Auravit
            </span>
            <h3 className="mt-3 font-display text-3xl md:text-4xl">
              Ciência, curadoria e acompanhamento contínuo.
            </h3>
            <div className="mt-4 h-px w-24 gold-underline" />
          </div>
          {[
            {
              t: "Curadoria clínica",
              d: "Peptídeos, tirzepatida e suplementação selecionados por procedência, pureza e evidência.",
            },
            {
              t: "Protocolo personalizado",
              d: "Dosagem, frequência e duração alinhadas ao objetivo — do emagrecimento à performance.",
            },
            {
              t: "Follow-up dedicado",
              d: "Nossa equipe acompanha cada ciclo e aciona o cliente antes da próxima etapa.",
            },
          ].map((b, i) => (
            <div key={b.t}>
              <div className="mb-3 grid h-9 w-9 place-items-center rounded-full bg-secondary font-mono text-xs text-primary">
                0{i + 1}
              </div>
              <h4 className="font-display text-lg">{b.t}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{b.d}</p>
            </div>
          ))}
        </div>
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
