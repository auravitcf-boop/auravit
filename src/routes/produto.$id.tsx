import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  FlaskConical,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Syringe,
} from "lucide-react";
import { useState, lazy, Suspense } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/brand/Logo";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));
import { cartStorage } from "@/services/storage";
import { cartKey, effectivePrice, hasAmpouleVariant, stockHint, stockRoom, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useProducts } from "@/hooks/useDb";
import { useCart, useCartCount } from "@/hooks/useCart";

export const Route = createFileRoute("/produto/$id")({
  loader: async ({ params, context }) => {
    const cached = context.queryClient.getQueryData<Product[]>(["products", "public"]);
    const found = cached?.find((p) => p.id === params.id && p.publicVisible);
    if (found) return found;
    const { getPublicProduct } = await import("@/services/db");
    return getPublicProduct(params.id);
  },
  head: ({ params, loaderData }) => {
    const url = `https://auravit.site/produto/${params.id}`;
    const p = loaderData;
    if (!p) {
      return {
        meta: [
          { title: "Produto indisponível — Auravit" },
          { name: "description", content: "Este produto não está disponível no catálogo Auravit." },
          { property: "og:title", content: "Produto indisponível — Auravit" },
          { property: "og:description", content: "Este produto não está disponível no catálogo Auravit." },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary" },
          { name: "robots", content: "noindex" },
        ],
        links: [{ rel: "canonical", href: url }],
      };
    }
    const title = `${p.name} — Auravit`;
    const description = (p.description || `${p.name} disponível no catálogo Auravit. Peça pelo WhatsApp.`).slice(
      0,
      155,
    );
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
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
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
              availability: p.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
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
  const [qty, setQty] = useState(1);
  const cartCount = useCartCount();
  const cart = useCart();

  const { data: products = [], isLoading } = useProducts(true);
  const loaded = Route.useLoaderData();
  const product = products.find((p) => p.id === id && p.publicVisible) ?? loaded ?? undefined;

  if (isLoading && !product) {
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
          <button
            onClick={() => navigate({ to: "/" })}
            className="mt-8 inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium transition hover:bg-muted shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar ao catálogo
          </button>
        </div>
      </div>
    );
  }

  const withAmpoule = hasAmpouleVariant(product);
  const activePrice =
    variant === "unit" && withAmpoule
      ? effectivePrice(product.ampoulePrice, product.ampoulePromoPrice)
      : effectivePrice(product.price, product.promoPrice);

  const room = stockRoom(product, cart, variant);
  const hint = stockHint(product, variant);
  const add = () => {
    if (!product.available) return;
    if (room === 0) {
      toast.error("Você já colocou todo o estoque no carrinho");
      return;
    }
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    const n = room == null ? qty : Math.min(qty, room);
    if (n < qty) toast(`Só tinha mais ${n} — adicionamos ${n}`);
    c[key] = (c[key] ?? 0) + n;
    cartStorage.set(c);
    setQty(1);
    setCartOpen(true);
  };

  return (
    <div className="min-h-screen">
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />

      <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Catálogo
        </Link>

        <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-primary/15 via-primary/5 to-background">
            <div className="pointer-events-none absolute inset-0 opacity-50 [background-image:radial-gradient(var(--primary)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-2/3 w-2/3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-3xl" />
            <div className="relative flex aspect-square items-center justify-center p-8 sm:p-12">
              <img
                src={product.image}
                alt={product.name}
                fetchPriority="high"
                decoding="async"
                className="max-h-full max-w-full rounded-2xl object-contain drop-shadow-2xl"
              />
            </div>
            {!product.available && (
              <div className="absolute inset-0 flex items-center justify-center bg-foreground/40">
                <span className="rounded-full bg-card/95 px-4 py-1.5 text-xs font-medium">Indisponível</span>
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <span className="w-fit rounded-full bg-primary/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
              {product.category}
            </span>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">
              {product.name}
            </h1>
            {product.description && (
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">{product.description}</p>
            )}

            {withAmpoule ? (
              <div className="mt-7 grid grid-cols-2 gap-3">
                <VariantOption
                  active={variant === "box"}
                  onClick={() => setVariant("box")}
                  icon={Package}
                  label={`Caixa${product.unitsPerBox ? ` (${product.unitsPerBox}x)` : ""}`}
                  sub={product.unitsPerBox ? `${product.unitsPerBox} ampolas` : "Caixa completa"}
                  price={brl(effectivePrice(product.price, product.promoPrice))}
                />
                <VariantOption
                  active={variant === "unit"}
                  onClick={() => setVariant("unit")}
                  icon={FlaskConical}
                  label="Ampola"
                  sub="1 ampola"
                  price={brl(effectivePrice(product.ampoulePrice, product.ampoulePromoPrice))}
                />
              </div>
            ) : (
              <p className="mt-7 font-display text-4xl font-extrabold tabular-nums text-foreground">
                {brl(activePrice)}
              </p>
            )}

            <p className="mt-6 text-sm font-medium text-foreground">
              Quantidade
              {product.available && hint && <span className="ml-2 text-xs font-semibold text-amber-600">{hint}</span>}
            </p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <div className="flex h-14 items-center justify-between rounded-2xl border border-border bg-card px-2 shadow-sm sm:w-40">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir"
                  className="grid h-10 w-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="num text-base font-semibold text-foreground">{qty}</span>
                <button
                  onClick={() => setQty((q) => (room != null && q >= room ? q : q + 1))}
                  aria-label="Aumentar"
                  className="grid h-10 w-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                onClick={add}
                disabled={!product.available || room === 0}
                className="inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-base font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ShoppingCart className="h-5 w-5" /> Adicionar ao carrinho · {brl(activePrice * qty)}
              </button>
            </div>

            {(product.dosesPerUnit > 0 || product.weeksPerDose > 0) && (
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {product.dosesPerUnit > 0 && (
                  <InfoCard icon={Syringe} title={`Até ${product.dosesPerUnit} doses`} sub="por ampola" />
                )}
                {product.weeksPerDose > 0 && (
                  <InfoCard
                    icon={CalendarDays}
                    title={`${product.weeksPerDose} semana${product.weeksPerDose > 1 ? "s" : ""}`}
                    sub="entre doses"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {cartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

function InfoCard({ icon: Icon, title, sub }: { icon: typeof Package; title: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card/70 p-4 shadow-sm">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <span>
        <span className="block text-sm font-bold text-foreground">{title}</span>
        <span className="block text-sm text-muted-foreground">{sub}</span>
      </span>
    </div>
  );
}

function VariantOption({
  active,
  onClick,
  label,
  sub,
  price,
  icon: Icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  sub: string;
  price: string;
  icon: typeof Package;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-start rounded-2xl border-2 p-4 text-left transition sm:p-5 ${
        active ? "border-primary bg-card shadow-md" : "border-border bg-card/70 hover:border-primary/30"
      }`}
    >
      <span
        className={`absolute right-4 top-4 grid h-6 w-6 place-items-center rounded-full border-2 ${active ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
      >
        {active && <Check className="h-3.5 w-3.5" />}
      </span>
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <span className="mt-3 text-base font-bold text-foreground">{label}</span>
      <span className="text-xs text-muted-foreground">{sub}</span>
      <span className="mt-2 font-display text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">{price}</span>
    </button>
  );
}

function Header({ cartCount, onOpenCart }: { cartCount: number; onOpenCart: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link to="/">
          <Logo />
        </Link>
        <button
          onClick={onOpenCart}
          aria-label={cartCount > 0 ? `Abrir carrinho — ${cartCount} itens` : "Abrir carrinho"}
          className="relative rounded-full border border-border bg-background px-3.5 py-2 text-sm font-medium transition hover:bg-muted shadow-sm"
        >
          <ShoppingBag className="mr-1.5 inline h-4 w-4" />
          <span className="hidden sm:inline">Carrinho</span>
          {cartCount > 0 && (
            <span
              key={cartCount}
              className="absolute -right-1 -top-1 flex h-5 min-w-5 animate-in zoom-in-50 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground"
            >
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
