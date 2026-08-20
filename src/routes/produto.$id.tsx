import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, Plus, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/brand/Logo";
import { CartDrawer } from "@/components/catalog/CartDrawer";
import { cartStorage } from "@/services/storage";
import { cartKey, hasAmpouleVariant } from "@/types";
import { brl } from "@/utils/format";
import { useProducts } from "@/hooks/useDb";

export const Route = createFileRoute("/produto/$id")({
  loader: async ({ params, context }) => {
    const { listProducts } = await import("@/services/db");
    const products = await context.queryClient.ensureQueryData({
      queryKey: ["products", "public"],
      queryFn: () => listProducts(true),
    });
    return products.find((p) => p.id === params.id && p.publicVisible) ?? null;
  },
  head: ({ params, loaderData }) => {
    const url = `https://sunny-loops-hub.lovable.app/produto/${params.id}`;
    const p = loaderData;
    if (!p) {
      return {
        meta: [
          { title: "Produto — Auravit" },
          { name: "robots", content: "noindex" },
        ],
        links: [{ rel: "canonical", href: url }],
      };
    }
    const title = `${p.name} — Auravit`;
    const description = (p.description || `${p.name} disponível no catálogo Auravit. Peça pelo WhatsApp.`).slice(0, 155);
    const image = p.image?.startsWith("http") ? p.image : undefined;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { property: "og:url", content: url },
        { property: "og:site_name", content: "Auravit" },
        { property: "og:locale", content: "pt_BR" },
        ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
        { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: p.name,
            description,
            ...(image ? { image } : {}),
            category: p.category,
            brand: { "@type": "Brand", name: "Auravit" },
            offers: {
              "@type": "Offer",
              priceCurrency: "BRL",
              price: p.price,
              availability: p.available
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
              url,
            },
          }),
        },
      ],
    };
  },
  component: ProductPage,
});

function ProductPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);
  const [variant, setVariant] = useState<"unit" | "box">("box");
  const [cartCount, setCartCount] = useState(0);

  const { data: products = [], isLoading } = useProducts(true);
  const product = products.find((p) => p.id === id && p.publicVisible);

  useEffect(() => {
    const refresh = () => {
      const c = cartStorage.get();
      setCartCount(Object.values(c).reduce((s, n) => s + n, 0));
    };
    refresh();
    window.addEventListener("auravit:auravit:cart", refresh as EventListener);
    return () => window.removeEventListener("auravit:auravit:cart", refresh as EventListener);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />
        <div className="mx-auto max-w-3xl px-4 py-24 text-center text-sm text-muted-foreground">Carregando…</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen">
        <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />
        <div className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
          <p className="font-display text-2xl">Produto não encontrado</p>
          <p className="mt-2 text-sm text-muted-foreground">O produto pode ter sido removido.</p>
          <button onClick={() => navigate({ to: "/" })}
            className="mt-8 inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium transition hover:bg-muted shadow-sm">
            <ArrowLeft className="h-4 w-4" /> Voltar ao catálogo
          </button>
        </div>
      </div>
    );
  }

  const withAmpoule = hasAmpouleVariant(product);
  const activePrice = variant === "unit" && withAmpoule ? product.ampoulePrice! : product.price;

  const add = () => {
    if (!product.available) return;
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    toast.success(`${product.name} adicionado`);
  };

  return (
    <div className="min-h-screen">
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />

      <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Catálogo
        </Link>

        <div className="mt-6 grid gap-10 md:grid-cols-2 md:gap-14">
          <div className="relative overflow-hidden rounded-lg border border-border bg-muted/20">
            <div className="aspect-square">
              <img src={product.image} alt={product.name} fetchPriority="high" decoding="async" className="h-full w-full object-cover" />
            </div>
            {!product.available && (
              <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 -[2px]">
                <span className="rounded-full bg-white/95 px-4 py-1.5 text-xs font-medium">Indisponível</span>
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">{product.category}</span>
            <h1 className="mt-3 font-display text-4xl leading-tight tracking-tight sm:text-5xl">{product.name}</h1>
            <p className="mt-5 text-base leading-relaxed text-muted-foreground">{product.description || "Sem descrição."}</p>

            {withAmpoule && (
              <div className="mt-8">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Escolha uma opção</p>
                <div className="grid grid-cols-2 gap-2">
                  <VariantOption active={variant === "box"} onClick={() => setVariant("box")}
                    label={`Caixa${product.unitsPerBox ? ` (${product.unitsPerBox}x)` : ""}`}
                    price={brl(product.price)} />
                  <VariantOption active={variant === "unit"} onClick={() => setVariant("unit")}
                    label="Ampola" price={brl(product.ampoulePrice!)} />
                </div>
              </div>
            )}

            <div className="mt-8 flex items-end justify-between border-t border-border pt-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Preço</p>
                <p className="mt-1 font-display text-3xl font-bold leading-none tracking-tight tabular-nums text-foreground">{brl(activePrice)}</p>
              </div>
              <button onClick={add} disabled={!product.available}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40">
                <Plus className="h-4 w-4" /> Adicionar
              </button>
            </div>

            {(product.dosesPerUnit > 0 || product.weeksPerDose > 0) && (
              <ul className="mt-8 grid gap-2 text-sm text-muted-foreground">
                {product.dosesPerUnit > 0 && (
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    {product.dosesPerUnit} dose{product.dosesPerUnit > 1 ? "s" : ""} por unidade
                  </li>
                )}
                {product.weeksPerDose > 0 && (
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    {product.weeksPerDose} semana{product.weeksPerDose > 1 ? "s" : ""} entre doses
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      </div>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}

function VariantOption({ active, onClick, label, price }: { active: boolean; onClick: () => void; label: string; price: string }) {
  return (
    <button onClick={onClick}
      className={`flex flex-col items-start rounded-lg border px-4 py-3 text-left transition ${
        active ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-background hover:border-primary/30 shadow-sm"}`}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="mt-1 font-mono text-base font-semibold">{price}</span>
    </button>
  );
}

function Header({ cartCount, onOpenCart }: { cartCount: number; onOpenCart: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link to="/"><Logo /></Link>
        <button onClick={onOpenCart} className="relative rounded-full border border-border bg-background px-3.5 py-2 text-sm font-medium transition hover:bg-muted shadow-sm">
          <ShoppingBag className="mr-1.5 inline h-4 w-4" />
          <span className="hidden sm:inline">Carrinho</span>
          {cartCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
