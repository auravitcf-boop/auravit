import { Link, useNavigate } from "@tanstack/react-router";
import { Check, Clock, Heart, ShoppingCart } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";

import { cartStorage } from "@/services/storage";
import { cartKey, effectivePrice, hasAmpouleVariant, stockHint, stockOf, stockRoom, type Product } from "@/types";

/** Pede à página para abrir o carrinho (a página que tem o carrinho escuta este evento). */
export const openCart = () => window.dispatchEvent(new CustomEvent("auravit:open-cart"));
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations, useShowLowStock } from "@/hooks/useDb";
import { useCart } from "@/hooks/useCart";
import { useProductHref } from "@/hooks/useProductHref";
import { regularListPrice } from "@/utils/catalog-sort";

export { regularListPrice };

/** Nome em uma linha: diminui a letra só o necessário para o nome inteiro caber (até 12px; depois, "…"). */
function FitName({ name }: { name: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "";
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth && size > 12) {
        size -= 0.5;
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [name]);
  return (
    <h3
      ref={ref}
      title={name}
      className="mt-0.5 truncate text-sm font-extrabold leading-[1.35] tracking-tight text-foreground sm:text-base sm:leading-[1.3]"
    >
      {name}
    </h3>
  );
}

function ProductCardComponent({ product, priority = false }: { product: Product; priority?: boolean }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const withAmpoule = hasAmpouleVariant(product);
  // começa na caixa; se a caixa acabou e ainda há ampola, começa na ampola
  const [variant, setVariant] = useState<"unit" | "box">(() =>
    withAmpoule && stockOf(product, "box") === 0 && (stockOf(product, "unit") ?? 0) > 0 ? "unit" : "box",
  );
  const cart = useCart();
  const hrefOf = useProductHref();
  const showLow = useShowLowStock();
  const activePrice =
    variant === "unit" && withAmpoule
      ? effectivePrice(product.ampoulePrice, product.ampoulePromoPrice)
      : effectivePrice(product.price, product.promoPrice);
  const listPrice = regularListPrice(product, variant);

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const off = listPrice && listPrice > activePrice ? Math.round((1 - activePrice / listPrice) * 100) : 0;

  const variantSoldOut = stockOf(product, variant) === 0;
  const variantUnavailable = (variant === "unit" && !withAmpoule) || variantSoldOut;
  const room = stockRoom(product, cart, variant);
  const hint = stockHint(product, variant, showLow);
  const soldOut = !product.available || variantUnavailable;
  const preorder = product.stock === "preorder";
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const add = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.available || variantUnavailable) return;
    if (room === 0) {
      // Sem aviso: abre a sacola, onde o cliente já vê o que colocou.
      openCart();
      return;
    }
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    // Sem animação nem aviso: só abre o carrinho e o cliente decide o que fazer.
    openCart();
  };

  const pick = (e: React.MouseEvent, v: "unit" | "box") => {
    e.preventDefault();
    e.stopPropagation();
    setVariant(v);
  };

  const toggleFav = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session) {
      navigate({ to: "/auth" });
      return;
    }
    if (isFav) rmFav.mutate(product.id);
    else addFav.mutate(product.id);
  };

  const tab = (v: "unit" | "box") =>
    `tap -mb-px border-b-2 pb-2 pt-1 transition-colors ${
      variant === v ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
    } ${stockOf(product, v) === 0 ? "line-through opacity-50" : ""}`;

  return (
    // Todos os cartões da fileira têm a mesma altura: nome em 1 linha, linha abaixo do nome
    // (com Caixa / Ampola quando há ampola) e disponibilidade + preço sempre no rodapé.
    <article className="group relative flex h-full flex-col rounded-2xl border border-border bg-card p-2.5">
      {off > 0 && !soldOut && (
        <span className="absolute left-5 top-5 z-10 rounded-full border border-primary/20 bg-card px-2.5 py-1.5 text-[11px] font-extrabold leading-none text-primary">
          −{off}%
        </span>
      )}
      <button
        onClick={toggleFav}
        aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        aria-pressed={isFav}
        className={`tap absolute right-5 top-5 z-10 grid h-8 w-8 place-items-center rounded-full bg-card/80 transition hover:bg-card ${
          isFav ? "text-rose-500" : "text-muted-foreground"
        }`}
      >
        <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
      </button>

      <Link to="/$" params={{ _splat: hrefOf(product).slice(1) }} className="flex flex-col">
        <span className="relative block h-[128px] overflow-hidden rounded-[18px] p-3 photo-soft sm:h-[188px] sm:rounded-[22px] sm:p-[18px]">
          <img
            src={product.image}
            alt={product.name}
            width={640}
            height={640}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "auto"}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`h-full w-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.05] ${
              soldOut ? "opacity-50 grayscale" : ""
            }`}
          />
          {soldOut && (
            <span className="absolute inset-x-0 bottom-2.5 mx-auto w-fit rounded-full bg-foreground/85 px-3 py-1 text-[11.5px] font-extrabold leading-none text-background">
              Esgotado
            </span>
          )}
        </span>
        <span className="block px-1 pt-2.5 sm:pt-3">
          <span className="block min-h-[13px] truncate text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-primary sm:text-[10.5px]">
            {product.category}
          </span>
          <FitName name={product.name} />
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-1">
        {/* Com ampola: Caixa / Ampola. Medicamento só em caixa: etiqueta "Caixa". Perfumes e outros: só a linha. */}
        {withAmpoule ? (
          <div className="mt-1.5 flex gap-4 border-b border-border text-[11.5px] font-bold sm:text-[12.5px]">
            <button onClick={(e) => pick(e, "box")} aria-pressed={variant === "box"} className={tab("box")}>
              Caixa
            </button>
            <button onClick={(e) => pick(e, "unit")} aria-pressed={variant === "unit"} className={tab("unit")}>
              Ampola
            </button>
          </div>
        ) : (product.productType ?? "medicine") === "medicine" ? (
          <div className="mt-1.5 flex border-b border-border text-[11.5px] font-bold sm:text-[12.5px]">
            <span className="-mb-px border-b-2 border-primary pb-2 pt-1 text-primary">Caixa</span>
          </div>
        ) : (
          <div className="mt-2.5 border-b border-border" />
        )}

        <div className="mt-auto pt-2">
          <p
            className={`flex min-h-[17px] items-center gap-1.5 text-[11px] font-bold ${
              soldOut ? "text-muted-foreground" : hint ? "text-amber-700" : preorder ? "text-slate-600" : "text-success"
            }`}
          >
            {!soldOut && !hint && preorder && <Clock aria-hidden className="h-3.5 w-3.5" strokeWidth={2.25} />}
            {!soldOut && !hint && !preorder && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success" />}
            {soldOut ? "Indisponível no momento" : hint || (preorder ? "Por encomenda" : "Em estoque")}
          </p>

          <div className="mt-1 flex items-end justify-between gap-2">
            <p className="min-w-0">
              {/* A linha do "De R$" fica em todos os cartões, para os preços ficarem alinhados. */}
              <s className="block min-h-[15px] text-[11px] tabular-nums text-muted-foreground">
                {off > 0 && !variantUnavailable ? `De ${brl(listPrice ?? 0)}` : ""}
              </s>
              <span className="text-[16px] font-extrabold leading-tight tracking-tight tabular-nums text-foreground sm:text-[21px]">
                {brl(activePrice)}
              </span>{" "}
              <span className="whitespace-nowrap text-[10px] text-muted-foreground sm:text-[11px]">no Pix</span>
            </p>
          <button
            onClick={add}
            disabled={soldOut}
            aria-label={added ? `${product.name} adicionado ao carrinho` : `Adicionar ${product.name} ao carrinho`}
            className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-full transition duration-200 active:scale-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:h-11 sm:w-11 ${
              added
                ? "bg-primary text-primary-foreground shadow-[var(--shadow-soft)]"
                : "bg-primary-soft text-primary hover:bg-primary hover:text-primary-foreground"
            }`}
          >
            {added ? (
              <Check key="ok" className="acct-pop h-[18px] w-[18px]" strokeWidth={3} />
            ) : (
              <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={2} />
            )}
          </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export const ProductCard = memo(
  ProductCardComponent,
  (prev, next) =>
    prev.priority === next.priority &&
    prev.product.id === next.product.id &&
    prev.product.price === next.product.price &&
    prev.product.promoPrice === next.product.promoPrice &&
    prev.product.ampoulePromoPrice === next.product.ampoulePromoPrice &&
    prev.product.listPrice === next.product.listPrice &&
    prev.product.ampoulePrice === next.product.ampoulePrice &&
    prev.product.ampouleListPrice === next.product.ampouleListPrice &&
    prev.product.available === next.product.available &&
    prev.product.stock === next.product.stock &&
    prev.product.stockQuantity === next.product.stockQuantity &&
    prev.product.closedBoxes === next.product.closedBoxes &&
    prev.product.looseAmpoules === next.product.looseAmpoules &&
    prev.product.image === next.product.image &&
    prev.product.name === next.product.name &&
    prev.product.description === next.product.description,
);
