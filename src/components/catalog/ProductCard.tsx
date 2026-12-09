import { Link, useNavigate } from "@tanstack/react-router";
import { Check, Heart, Plus } from "lucide-react";
import { memo, useRef, useState } from "react";
import { toast } from "sonner";

import { announceCartAdd } from "@/components/brand/Logo";
import { cartStorage } from "@/services/storage";
import { cartKey, effectivePrice, hasAmpouleVariant, stockHint, stockOf, stockRoom, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations, useShowLowStock } from "@/hooks/useDb";
import { useCart } from "@/hooks/useCart";

/** Valor "De": preço normal quando há promoção, senão o preço de lista. */
export function regularListPrice(product: Product, variant: "unit" | "box") {
  if (variant === "unit") {
    return effectivePrice(product.ampoulePrice, product.ampoulePromoPrice) < (product.ampoulePrice ?? 0)
      ? product.ampoulePrice
      : product.ampouleListPrice;
  }
  return effectivePrice(product.price, product.promoPrice) < product.price ? product.price : product.listPrice;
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
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const add = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.available || variantUnavailable) {
      toast.error("Indisponível");
      return;
    }
    if (room === 0) {
      toast.error("Você já colocou todo o estoque no carrinho");
      window.dispatchEvent(new CustomEvent("auravit:open-cart"));
      return;
    }
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    // Aviso pequeno embaixo do carrinho (o carrinho inteiro só abre em "Ver carrinho").
    announceCartAdd({
      name: product.name,
      variant: variant === "unit" && withAmpoule ? "Ampola" : "Caixa",
      price: brl(activePrice),
      image: product.image,
    });
    setAdded(true);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(false), 2000);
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

  const pill = (v: "unit" | "box") =>
    `flex-1 rounded-full px-1.5 transition ${
      variant === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
    } ${stockOf(product, v) === 0 ? "line-through opacity-50" : ""}`;

  return (
    <article className="group relative flex flex-col overflow-hidden card-soft">
      {off > 0 && !variantUnavailable && (
        <span className="absolute left-2.5 top-2.5 z-10 rounded-full bg-primary px-2.5 py-1 text-[11.5px] font-extrabold leading-none text-primary-foreground sm:left-3.5 sm:top-3.5">
          -{off}%
        </span>
      )}
      <button
        onClick={toggleFav}
        aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        aria-pressed={isFav}
        className={`absolute right-2.5 top-2.5 z-10 grid h-8 w-8 place-items-center rounded-full bg-card/90 transition hover:bg-card sm:right-3.5 sm:top-3.5 ${
          isFav ? "text-rose-500" : "text-muted-foreground"
        }`}
      >
        <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
      </button>

      <Link to="/produto/$id" params={{ id: product.id }} className="flex flex-col">
        <span className="block h-[136px] overflow-hidden p-3 photo-soft sm:h-[196px] sm:p-5">
          <img
            src={product.image}
            alt={product.name}
            width={640}
            height={640}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "auto"}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="h-full w-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </span>
        <span className="block px-3 pt-2 sm:px-4">
          <span className="block min-h-[14px] truncate text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-primary">
            {product.category}
          </span>
          <h3 className="mt-0.5 line-clamp-2 min-h-[38px] text-sm font-bold leading-[1.35] text-foreground sm:text-[15.5px] sm:leading-[1.3]">
            {product.name}
          </h3>
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        {withAmpoule ? (
          <div className="mt-2 flex h-9 w-full rounded-full bg-secondary p-[3px] text-[11.5px] font-bold sm:text-[12.5px]">
            <button onClick={(e) => pick(e, "box")} aria-pressed={variant === "box"} className={pill("box")}>
              Caixa
            </button>
            <button onClick={(e) => pick(e, "unit")} aria-pressed={variant === "unit"} className={pill("unit")}>
              Ampola
            </button>
          </div>
        ) : (
          <p className="mt-2 flex h-9 items-center text-[12.5px] text-muted-foreground">Caixa</p>
        )}

        <p
          className={`mb-2 mt-2 flex items-center gap-1.5 text-[12.5px] font-bold ${
            variantUnavailable || !product.available
              ? "text-muted-foreground"
              : hint
                ? "text-amber-700"
                : "text-emerald-700"
          }`}
        >
          {!hint && product.available && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
          {!product.available ? "Indisponível" : hint || "Em estoque"}
        </p>

        <div className="mt-auto">
          <span className="block min-h-[18px] text-xs tabular-nums text-muted-foreground line-through">
            {off > 0 && !variantUnavailable ? `De ${brl(listPrice ?? 0)}` : ""}
          </span>
          <p className="mb-3 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="rounded-full bg-primary-soft px-2.5 py-1.5 text-[14.5px] font-extrabold leading-none tabular-nums text-primary sm:px-3 sm:text-[17px]">
              {brl(activePrice)}
            </span>
            <span className="text-[11px] font-bold text-muted-foreground">no Pix</span>
          </p>
          <button
            onClick={add}
            disabled={!product.available || variantUnavailable}
            className={`inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full px-1 text-[13px] font-extrabold text-primary-foreground transition disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm ${
              added ? "bg-emerald-700 hover:bg-emerald-700" : "bg-primary hover:bg-primary/90"
            }`}
          >
            {variantSoldOut ? (
              "Esgotado"
            ) : added ? (
              <>
                <Check className="h-4 w-4" strokeWidth={3} /> Adicionado
              </>
            ) : (
              <>
                Adicionar <Plus className="h-4 w-4" strokeWidth={2.6} />
              </>
            )}
          </button>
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
