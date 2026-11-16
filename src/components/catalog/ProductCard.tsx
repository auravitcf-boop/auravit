import { useNavigate } from "@tanstack/react-router";
import { Heart, Plus } from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, effectivePrice, hasAmpouleVariant, stockHint, stockOf, stockRoom, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations } from "@/hooks/useDb";
import { useCart } from "@/hooks/useCart";

type Badge = { label: string; tone: "premium" | "novo" | "exclusivo" | "off" };

function pickBadges(product: Product, variant: "unit" | "box", activePrice: number): Badge[] {
  const b: Badge[] = [];
  if ((product as any).featured) b.push({ label: "PREMIUM", tone: "premium" });

  const listPrice = regularListPrice(product, variant);
  if (listPrice && listPrice > activePrice) {
    const off = Math.round((1 - activePrice / listPrice) * 100);
    if (off > 0) b.push({ label: `-${off}%`, tone: "off" });
  }
  return b.slice(0, 2);
}

/** Valor "De": preço normal quando há promoção, senão o preço de lista. */
function regularListPrice(product: Product, variant: "unit" | "box") {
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
  const activePrice =
    variant === "unit" && withAmpoule
      ? effectivePrice(product.ampoulePrice, product.ampoulePromoPrice)
      : effectivePrice(product.price, product.promoPrice);
  const listPrice = regularListPrice(product, variant);

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const badges = pickBadges(product, variant, activePrice);

  const variantSoldOut = stockOf(product, variant) === 0;
  const variantUnavailable = (variant === "unit" && !withAmpoule) || variantSoldOut;
  const room = stockRoom(product, cart, variant);
  const hint = stockHint(product, variant);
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
    window.dispatchEvent(new CustomEvent("auravit:open-cart"));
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

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Adicionar ${product.name} ao carrinho`}
      onClick={add}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") add(e as unknown as React.MouseEvent);
      }}
      className="group cursor-pointer relative flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card transition hover:-translate-y-0.5"
    >
      {/* Media */}
      <div className="relative m-2 aspect-square overflow-hidden rounded-[1.25rem] bg-card">
        {/* Badges */}
        {badges.length > 0 && (
          <div className="absolute left-2 top-2 z-10 flex flex-col gap-1">
            {badges.map((b) => (
              <span
                key={b.label}
                className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-sm ${
                  b.tone === "premium"
                    ? "bg-primary"
                    : b.tone === "novo"
                      ? "bg-primary"
                      : b.tone === "exclusivo"
                        ? "bg-foreground"
                        : "bg-rose-500"
                }`}
              >
                {b.label}
              </span>
            ))}
          </div>
        )}

        <button
          onClick={toggleFav}
          aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
          aria-pressed={isFav}
          className={`absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-card/90 shadow-sm transition hover:bg-card ${
            isFav ? "text-rose-500" : "text-muted-foreground"
          }`}
        >
          <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
        </button>

        <img
          src={product.image}
          alt={product.name}
          width={640}
          height={640}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-[1.04]"
        />

        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[2px]">
            <span className="rounded-md bg-card border border-border px-3 py-1 text-[11px] font-semibold text-foreground">
              Indisponível
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {product.brand && (
          <p className="line-clamp-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            {product.brand}
          </p>
        )}
        <h3 className="mt-1 line-clamp-2 font-display text-[15px] sm:text-[17px] font-bold leading-tight text-foreground">
          {product.name}
        </h3>

        <div className="mt-3 flex w-full rounded-full bg-primary/10 p-1 text-[11px] sm:text-[12.5px] font-semibold">
          <button
            onClick={(e) => pick(e, "box")}
            className={`flex-1 rounded-full px-2 py-1.5 transition ${variant === "box" ? "bg-primary text-primary-foreground shadow-sm" : "text-primary"} ${stockOf(product, "box") === 0 ? "opacity-50 line-through" : ""}`}
          >
            Caixa{product.unitsPerBox ? ` ${product.unitsPerBox}x` : ""}
          </button>
          {withAmpoule && (
            <button
              onClick={(e) => pick(e, "unit")}
              className={`flex-1 rounded-full px-2 py-1.5 transition ${variant === "unit" ? "bg-primary text-primary-foreground shadow-sm" : "text-primary"} ${stockOf(product, "unit") === 0 ? "opacity-50 line-through" : ""}`}
            >
              Ampola
            </button>
          )}
        </div>
        {product.available && hint && (
          <p
            className={`mt-1.5 text-[11px] font-semibold ${variantSoldOut ? "text-muted-foreground" : "text-amber-600"}`}
          >
            {hint}
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <div className="min-w-0">
            {listPrice && listPrice > activePrice && !variantUnavailable && (
              <span className="block text-[11px] font-medium tabular-nums text-muted-foreground line-through">
                {brl(listPrice)}
              </span>
            )}
            <span className="font-display text-[18px] sm:text-[22px] font-bold leading-none tracking-tight tabular-nums text-primary">
              {!product.available ? "Indisponível" : brl(activePrice)}
            </span>
          </div>
          <button
            onClick={add}
            disabled={!product.available || variantUnavailable}
            aria-label="Adicionar ao carrinho"
            className="inline-flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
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
