import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, ChevronLeft, MessageCircle, Minus, Plus, ShoppingCart, Truck } from "lucide-react";
import { useState, lazy, Suspense } from "react";
import { toast } from "sonner";

import { announceCartAdd, SiteFooter, SiteHeader } from "@/components/brand/Logo";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));
import { STORE_WHATSAPP } from "@/config/store";
import { cartStorage } from "@/services/storage";
import {
  cartKey,
  effectivePrice,
  hasAmpouleVariant,
  isRestrictedProduct,
  stockHint,
  stockRoom,
  type Product,
} from "@/types";
import { regularListPrice } from "@/components/catalog/ProductCard";
import { brl, waLink } from "@/utils/format";
import { useProducts, useShowLowStock } from "@/hooks/useDb";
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
        // Tirzepatidas: a página abre normalmente, mas não aparece no Google.
        ...(isRestrictedProduct(p) ? [{ name: "robots", content: "noindex, nofollow" }] : []),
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
  const showLow = useShowLowStock();

  const { data: products = [], isLoading } = useProducts(true);
  const loaded = Route.useLoaderData();
  const product = products.find((p) => p.id === id && p.publicVisible) ?? loaded ?? undefined;

  const shell = (children: React.ReactNode, withBar = false) => (
    <div className={`flex min-h-screen flex-col bg-background ${withBar ? "pb-[76px] md:pb-0" : ""}`}>
      <SiteHeader cartCount={cartCount} onOpenCart={() => setCartOpen(true)} current="loja" />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      {cartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );

  if (isLoading && !product) {
    return shell(
      <div className="mx-auto max-w-3xl px-4 py-24 text-center text-sm text-muted-foreground">Carregando…</div>,
    );
  }

  if (!product) {
    return shell(
      <div className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
        <p className="font-display text-2xl font-extrabold">Produto não encontrado</p>
        <p className="mt-2 text-sm text-muted-foreground">O produto pode ter sido removido.</p>
        <button
          onClick={() => navigate({ to: "/" })}
          className="mt-8 inline-flex h-11 items-center gap-2 rounded-[10px] border border-border bg-card px-5 text-sm font-bold transition hover:bg-muted"
        >
          <ChevronLeft className="h-4 w-4" /> Voltar à loja
        </button>
      </div>,
    );
  }

  const withAmpoule = hasAmpouleVariant(product);
  const boxPrice = effectivePrice(product.price, product.promoPrice);
  const unitPrice = effectivePrice(product.ampoulePrice, product.ampoulePromoPrice);
  const activePrice = variant === "unit" && withAmpoule ? unitPrice : boxPrice;

  const listPrice = regularListPrice(product, variant);

  const room = stockRoom(product, cart, variant);
  const hint = stockHint(product, variant, showLow);
  const variantName = variant === "unit" && withAmpoule ? "Ampola" : "Caixa";
  const atMax = room != null && room > 0 && qty >= room;
  // Caixa x ampolas avulsas: preço por ampola e quanto economiza (só se a caixa sai mais barato).
  const upb = product.unitsPerBox ?? 0;
  const boxSaving = withAmpoule && upb > 1 && unitPrice > 0 ? unitPrice * upb - boxPrice : 0;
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
    // Aviso pequeno embaixo do carrinho (o carrinho inteiro só abre em "Ver carrinho").
    announceCartAdd({
      name: n > 1 ? `${n}× ${product.name}` : product.name,
      variant: variantName,
      price: brl(activePrice * n),
      image: product.image,
    });
  };

  const soldOutLink =
    waLink(STORE_WHATSAPP, `Olá! Quero saber quando o ${product.name} volta ao estoque.`) ?? undefined;

  const qtyBox = (
    <div className="shrink-0">
      <div className="flex h-12 w-[132px] items-center justify-between rounded-[10px] border border-border bg-card px-1.5">
        <button
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          aria-label="Diminuir"
          className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="num text-base font-bold text-foreground">{qty}</span>
        <button
          onClick={() => setQty((q) => (room != null && q >= room ? q : q + 1))}
          disabled={atMax}
          aria-label="Aumentar"
          className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {atMax && <p className="mt-1.5 text-[12.5px] font-bold text-amber-700">Máximo em estoque: {room}</p>}
    </div>
  );

  const buyButton = (label: string) =>
    product.available ? (
      <button
        onClick={add}
        disabled={room === 0}
        className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-[15px] font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ShoppingCart className="h-[18px] w-[18px]" /> {label}
      </button>
    ) : (
      <a
        href={soldOutLink}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-emerald-600 px-5 text-[15px] font-bold text-white transition hover:bg-emerald-700"
      >
        <MessageCircle className="h-[18px] w-[18px]" /> Esgotado · avisar pelo WhatsApp
      </a>
    );

  const specs: [string, string][] = [];
  if (product.dosesPerUnit > 0) specs.push(["Doses", `Até ${product.dosesPerUnit} por ampola`]);
  if (product.weeksPerDose > 0)
    specs.push(["Intervalo", `${product.weeksPerDose} semana${product.weeksPerDose > 1 ? "s" : ""} entre doses`]);
  if (withAmpoule && product.unitsPerBox) specs.push(["Caixa", `${product.unitsPerBox} ampolas`]);

  return shell(
    <>
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <nav className="flex flex-wrap items-center gap-1.5 py-5 text-[13px] font-semibold text-muted-foreground">
          <Link to="/" className="transition hover:text-foreground">
            Início
          </Link>
          {product.category && (
            <>
              <span>/</span>
              <span>{product.category}</span>
            </>
          )}
          <span>/</span>
          <b className="text-foreground">{product.name}</b>
        </nav>

        <div className="grid items-start gap-5 md:grid-cols-2 md:gap-8">
          <div className="relative flex h-[260px] items-center justify-center rounded-[18px] border border-border bg-card p-6 sm:h-[460px] sm:p-10">
            <img
              src={product.image}
              alt={product.name}
              fetchPriority="high"
              decoding="async"
              className={`max-h-full max-w-full object-contain ${product.available ? "" : "opacity-60 grayscale"}`}
            />
            {!product.available && (
              <span className="absolute left-3 top-3 rounded-lg bg-secondary px-2.5 py-1 text-xs font-extrabold text-muted-foreground">
                Esgotado
              </span>
            )}
          </div>

          <div className="flex flex-col">
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-foreground">{product.name}</h1>

            {product.available && (
              <>
                <p
                  className={`mb-3 mt-2 flex items-center gap-1.5 text-sm font-bold ${hint ? "text-amber-700" : "text-emerald-700"}`}
                >
                  {!hint && <Check className="h-[18px] w-[18px]" />}
                  {hint || "Em estoque"}
                </p>
                {listPrice && listPrice > activePrice ? (
                  <s className="text-sm tabular-nums text-muted-foreground">{brl(listPrice)}</s>
                ) : null}
                <p className="flex flex-wrap items-center gap-2 text-[30px] font-extrabold leading-tight tabular-nums text-primary">
                  {brl(activePrice)}
                  <span className="rounded-full bg-primary px-2.5 py-1 text-xs leading-none text-primary-foreground">
                    no Pix
                  </span>
                </p>
              </>
            )}

            {withAmpoule && (
              <div className="mt-[18px] grid grid-cols-2 gap-2.5">
                {(
                  [
                    ["box", "Caixa", boxPrice],
                    ["unit", "Ampola", unitPrice],
                  ] as const
                ).map(([v, label, price]) => (
                  <button
                    key={v}
                    onClick={() => setVariant(v)}
                    aria-pressed={variant === v}
                    className={`rounded-[12px] border-[1.5px] px-3.5 py-3 text-left text-sm font-bold text-foreground transition ${
                      variant === v ? "border-primary bg-[#eef6fe]" : "border-border bg-card hover:border-primary/50"
                    }`}
                  >
                    {label}
                    <span className="mt-0.5 block text-xs font-semibold tabular-nums text-muted-foreground">
                      {brl(price)}
                      {v === "box" && boxSaving >= 1 ? ` · ${brl(boxPrice / upb)} por ampola` : ""}
                    </span>
                    {v === "box" && boxSaving >= 1 && (
                      <span className="mt-1.5 inline-block rounded-full bg-emerald-50 px-2.5 py-[3px] text-[11.5px] font-extrabold tabular-nums text-emerald-700">
                        Economize {brl(boxSaving)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-[18px] hidden gap-2.5 md:flex">
              {product.available && qtyBox}
              {buyButton("Adicionar ao carrinho")}
            </div>
            {product.available && <div className="mt-[18px] md:hidden">{qtyBox}</div>}

            <ul className="mt-4 grid gap-[11px] rounded-[14px] border border-border bg-card p-[17px] text-sm font-bold text-foreground">
              <li className="flex items-center gap-2.5">
                <Check className="h-[19px] w-[19px]" /> Original e lacrado
              </li>
              <li className="flex items-center gap-2.5">
                <Truck className="h-[19px] w-[19px]" /> Entrega com rastreio
              </li>
            </ul>

            {product.description && (
              <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            )}
            {specs.length > 0 && (
              <dl className="mt-6 border-t border-border">
                {specs.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-border py-3 text-sm">
                    <dt className="font-semibold text-muted-foreground">{k}</dt>
                    <dd className="text-right font-bold text-foreground">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </div>

      {/* Celular: preço e botão presos no pé da tela */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-border bg-card px-4 pb-4 pt-3 md:hidden">
        {product.available && (
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold text-muted-foreground">
              {qty}× {variantName}
            </p>
            <p className="text-lg font-extrabold tabular-nums text-foreground">{brl(activePrice * qty)}</p>
          </div>
        )}
        {buyButton("Adicionar")}
      </div>
    </>,
    true,
  );
}

// Mantido para o tipo Product continuar importado (usado pelo loader).
export type { Product };
