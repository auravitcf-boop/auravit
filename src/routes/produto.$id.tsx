import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Clock, MessageCircle, Minus, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useState, lazy, Suspense } from "react";

import { SiteFooter, SiteHeader, TRUST_POINTS } from "@/components/brand/Logo";
import { CompreJunto, compreJuntoItems } from "@/components/catalog/CompreJunto";
const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));
import { STORE_WHATSAPP } from "@/config/store";
import { cartStorage } from "@/services/storage";
import { variantLabel,
  cartKey,
  effectivePrice,
  hasAmpouleVariant,
  isRestrictedProduct,
  stockHint,
  stockRoom,
  type Product,
} from "@/types";
import { ProductCard, regularListPrice } from "@/components/catalog/ProductCard";
import { brl, waLink } from "@/utils/format";
import { useProducts, useShopProducts, useShowLowStock } from "@/hooks/useDb";
import { useCart, useCartCount } from "@/hooks/useCart";
import { RichText } from "@/components/RichText";
import { plainText } from "@/lib/rich-text";
import { productHref, slugify } from "@/utils/product-url";
import { ShareProduct } from "@/components/catalog/ShareProduct";
import { ProductGallery, productImages } from "@/components/catalog/ProductGallery";

/**
 * Endereço antigo (/produto/<código>): leva para o novo, /categoria/subcategoria/nome.
 * Se o produto não existe mais, mostra "Produto indisponível" como antes.
 */
export const Route = createFileRoute("/produto/$id")({
  loader: async ({ params, context }) => {
    const qc = context.queryClient;
    const { getPublicProduct, listCatalogCategories } = await import("@/services/db");
    const cached = qc.getQueryData<Product[]>(["products", "public"]);
    const found = cached?.find((p) => p.id === params.id && p.publicVisible) ?? (await getPublicProduct(params.id));
    if (found) {
      const cats = await qc.ensureQueryData({ queryKey: ["catalog-categories"], queryFn: listCatalogCategories }).catch(() => []);
      throw redirect({ href: productHref(found, cats), statusCode: 301 });
    }
    return null;
  },
  head: ({ params, loaderData }) => productHead(loaderData ?? null, `https://auravit.site/produto/${params.id}`),
  component: function OldProductRoute() {
    const { id } = Route.useParams();
    return <ProductPage id={id} loaded={Route.useLoaderData()} />;
  },
});

/** Título, descrição, imagem e dados para o Google da página do produto. */
export function productHead(p: Product | null, url: string) {
    {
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
    const description = (plainText(p.description) || `${p.name} disponível no catálogo Auravit. Peça pelo WhatsApp.`).slice(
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
  }
}

export function ProductPage({ id, loaded }: { id: string; loaded: Product | null | undefined }) {
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);
  const [variant, setVariant] = useState<"unit" | "box">("box");
  const [qty, setQty] = useState(1);
  const cartCount = useCartCount();
  const cart = useCart();
  const showLow = useShowLowStock();

  // Os cartões de "Você também pode gostar" pedem para abrir o carrinho por este evento.
  useEffect(() => {
    const handler = () => setCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  const { data: products = [], isLoading } = useProducts(true);
  // Lista de compra (visíveis + ocultos do "Compre junto"): só para o "Aproveite e leve junto".
  const { data: shopProducts = [] } = useShopProducts();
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
          className="mt-8 inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-bold transition hover:bg-muted"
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
  const variantName = variantLabel(product, variant);
  const atMax = room != null && room > 0 && qty >= room;
  // Caixa x ampolas avulsas: preço por ampola e quanto economiza (só se a caixa sai mais barato).
  const upb = product.unitsPerBox ?? 0;
  const boxSaving = withAmpoule && upb > 1 && unitPrice > 0 ? unitPrice * upb - boxPrice : 0;
  const add = () => {
    if (!product.available) return;
    if (room === 0) {
      setCartOpen(true);
      return;
    }
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    const n = room == null ? qty : Math.min(qty, room);
    c[key] = (c[key] ?? 0) + n;
    cartStorage.set(c);
    setQty(1);
    // Sem animação nem aviso: só abre o carrinho e o cliente decide o que fazer.
    setCartOpen(true);
  };

  const soldOutLink =
    waLink(STORE_WHATSAPP, `Olá! Quero saber quando o ${product.name} volta ao estoque.`) ?? undefined;

  const qtyBox = (
    <div className="shrink-0">
      <div className="flex h-12 w-[132px] items-center justify-between rounded-full border border-border bg-card px-1.5">
        <button
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          aria-label="Diminuir"
          className="tap grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="num text-base font-bold text-foreground">{qty}</span>
        <button
          onClick={() => setQty((q) => (room != null && q >= room ? q : q + 1))}
          disabled={atMax}
          aria-label="Aumentar"
          className="tap grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  const buyButton = (label: string) =>
    product.available ? (
      <button
        onClick={add}
        disabled={room === 0}
        className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 text-[15px] font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ShoppingCart className="h-[18px] w-[18px]" /> {label}
      </button>
    ) : (
      <a
        href={soldOutLink}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 text-[15px] font-bold text-white transition hover:bg-emerald-700"
      >
        <MessageCircle className="h-[18px] w-[18px]" /> Esgotado · avisar pelo WhatsApp
      </a>
    );

  const askLink =
    waLink(STORE_WHATSAPP, `Olá! Tenho uma dúvida sobre o ${product.name}.`) ?? undefined;

  // Mesma categoria primeiro; se não houver, outros produtos disponíveis.
  const others = products.filter((p) => p.id !== product.id && p.available && p.publicVisible);
  const sameCategory = others.filter((p) => p.category && p.category === product.category);
  const related = (sameCategory.length > 0 ? sameCategory : others).slice(0, 4);

  // "Aproveite e leve junto": os produtos escolhidos no cadastro que ainda estão à venda.
  const leveJunto = compreJuntoItems(product.relatedProductIds ?? [], shopProducts, [product.id]);

  // Ficha montada só com o que está preenchido, para servir a qualquer tipo de item.
  const type = product.productType ?? "medicine";
  const specs: [string, string][] = [];
  if (product.brand) specs.push(["Marca", product.brand]);
  if (product.subcategory)
    specs.push([type === "perfume" ? "Volume" : type === "medicine" ? "Dosagem" : "Versão", product.subcategory]);
  if (type === "perfume") {
    if (product.details?.concentration) specs.push(["Concentração", product.details.concentration]);
    if (product.details?.family) specs.push(["Família olfativa", product.details.family]);
    if (product.details?.gender) specs.push(["Gênero", product.details.gender]);
  }
  if (type === "medicine") {
    if (product.dosesPerUnit > 0) specs.push(["Doses", `Até ${product.dosesPerUnit} por ampola`]);
    if (product.weeksPerDose > 0)
      specs.push(["Intervalo", `${product.weeksPerDose} semana${product.weeksPerDose > 1 ? "s" : ""} entre doses`]);
  }
  if (withAmpoule && product.unitsPerBox) specs.push(["Caixa", `${product.unitsPerBox} ampolas`]);
  const preorder = product.stock === "preorder";

  return shell(
    <>
      {/* Faixa azul com o caminho; os cartões flutuam sobre ela. */}
      <div className="rounded-b-[26px] pb-[92px] hero-blue sm:rounded-b-[36px] sm:pb-[120px]">
        <nav
          aria-label="Você está em"
          className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-1.5 px-4 pt-4 text-[13px] font-semibold text-primary-foreground/75 sm:px-6 sm:pt-6"
        >
          <Link to="/" className="tap transition hover:text-primary-foreground">
            Início
          </Link>
          {product.category && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              <Link to="/$" params={{ _splat: slugify(product.category) }} className="tap transition hover:text-primary-foreground">
                {product.category}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <b className="text-primary-foreground">{product.name}</b>
        </nav>
      </div>

      <div className="mx-auto -mt-[72px] max-w-[1200px] px-4 sm:-mt-[92px] sm:px-6">
        <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
          {productImages(product).length > 1 ? (
            // Com fotos extras: galeria com setas e miniaturas embaixo.
            <ProductGallery images={productImages(product)} name={product.name} available={product.available} />
          ) : (
            <div className="relative flex h-[280px] items-center justify-center p-6 card-float sm:h-[480px] sm:p-10 md:sticky md:top-6">
              <img
                src={product.image}
                alt={product.name}
                fetchPriority="high"
                decoding="async"
                className={`max-h-full max-w-full object-contain ${product.available ? "" : "opacity-60 grayscale"}`}
              />
              {!product.available && (
                <span className="absolute left-4 top-4 rounded-full bg-foreground/85 px-3 py-1.5 text-xs font-extrabold leading-none text-background">
                  Esgotado
                </span>
              )}
            </div>
          )}

          <div className="flex flex-col gap-4">
            <div className="flex flex-col p-5 card-float sm:p-7">
              {product.category && (
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-primary">
                  {product.category}
                </p>
              )}
              <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-foreground sm:text-[30px]">
                {product.name}
              </h1>

              {product.available && (
                <>
                  <p
                    className={`mb-3 mt-2 flex items-center gap-1.5 text-sm font-bold ${
                      hint ? "text-amber-700" : preorder ? "text-slate-600" : "text-emerald-700"
                    }`}
                  >
                    {!hint && !preorder && <Check className="h-[18px] w-[18px]" />}
                    {!hint && preorder && <Clock aria-hidden className="h-[18px] w-[18px]" />}
                    {hint || (preorder ? "Por encomenda" : "Em estoque")}
                  </p>
                  <p className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full bg-primary-soft px-4 py-2 text-[26px] font-extrabold leading-none tabular-nums text-primary sm:text-[30px]">
                      {brl(activePrice)}
                    </span>
                    {listPrice && listPrice > activePrice ? (
                      <s className="text-sm tabular-nums text-muted-foreground">{brl(listPrice)}</s>
                    ) : null}
                    <span className="text-xs font-bold text-muted-foreground">no Pix</span>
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
                      className={`relative flex min-h-[96px] flex-col items-start rounded-[16px] border-[1.5px] px-4 py-3.5 text-left text-foreground transition ${
                        variant === v ? "border-primary bg-primary-soft" : "border-border bg-card hover:border-primary/50"
                      }`}
                    >
                      {v === "box" && boxSaving >= 1 && (
                        <span className="absolute -top-2.5 right-2 whitespace-nowrap rounded-full bg-primary px-2 py-1 text-[10.5px] sm:right-2.5 sm:px-2.5 sm:text-[11px] font-extrabold leading-none tabular-nums text-primary-foreground">
                          Economize {brl(boxSaving)}
                        </span>
                      )}
                      <span className="text-[12.5px] font-bold text-muted-foreground">{label}</span>
                      <span className="mt-1 text-[19px] font-extrabold leading-tight tracking-tight tabular-nums sm:text-[22px]">
                        {brl(price)}
                      </span>
                      <span className="mt-auto pt-1 text-xs font-semibold text-muted-foreground">
                        {v === "box" ? `${upb} ampolas` : "1 unidade"}
                      </span>
                    </button>
                  ))}
                </div>
              )}


              <div className="mt-[18px] hidden gap-2.5 md:flex">
                {product.available && qtyBox}
                {buyButton("Adicionar ao carrinho")}
              </div>
              {product.available && <div className="mt-[18px] md:hidden">{qtyBox}</div>}

              <a
                href={askLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary-soft px-5 text-sm font-extrabold text-primary transition hover:bg-primary/15"
              >
                <MessageCircle className="h-[18px] w-[18px]" /> Tirar dúvida sobre este produto
              </a>
              <ShareProduct name={product.name} />
            </div>

            <CompreJunto items={leveJunto} cart={cart} onAdded={() => setCartOpen(true)} />

            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" aria-label="Garantias da loja">
              {TRUST_POINTS.map(({ icon: Icon, title, text }) => (
                <li
                  key={title}
                  className="flex items-center gap-3 rounded-full border border-primary/20 bg-card py-2 pl-2 pr-4 shadow-[var(--shadow-soft)]"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 text-[13px] font-bold leading-tight text-foreground">
                    {title}
                    <span className="mt-0.5 block text-[11.5px] font-medium leading-snug text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>

            {product.description && (
              <section className="p-5 card-soft sm:p-6" aria-labelledby="sobre-produto">
                <h2 id="sobre-produto" className="text-[17px] font-extrabold text-foreground">
                  Sobre o produto
                </h2>
                <RichText
                  text={product.description}
                  className="mt-2 text-[15px] leading-relaxed text-muted-foreground"
                />
              </section>
            )}
            {specs.length > 0 && (
              <section className="px-5 py-2 card-soft sm:px-6" aria-label="Detalhes do produto">
                <dl>
                  {specs.map(([k, v], i) => (
                    <div
                      key={k}
                      className={`flex justify-between gap-4 py-3 text-sm ${i > 0 ? "border-t border-border" : ""}`}
                    >
                      <dt className="font-semibold text-muted-foreground">{k}</dt>
                      <dd className="text-right font-bold text-foreground">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>
        </div>

        {related.length > 0 && (
          <section className="pb-10 pt-10 sm:pt-14" aria-labelledby="relacionados">
            <h2 id="relacionados" className="text-[21px] font-extrabold tracking-tight text-foreground sm:text-[26px]">
              Você também pode gostar
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-[18px] lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Celular: preço e botão presos no pé da tela */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-border bg-card px-4 pb-4 pt-3 md:hidden">
        {product.available && (
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold text-muted-foreground">
              {variantName ? `${qty}× ${variantName}` : qty > 1 ? `${qty} unidades` : "1 unidade"}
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
