import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, ShieldCheck, ShoppingCart } from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, hasAmpouleVariant, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations } from "@/hooks/useDb";

type Badge = { label: string; tone: "premium" | "novo" | "exclusivo" | "off" };

function pickBadges(product: Product, variant: "unit" | "box", activePrice: number): Badge[] {
  const b: Badge[] = [];
  if ((product as any).featured) b.push({ label: "PREMIUM", tone: "premium" });

  const listPrice = variant === "unit" ? product.ampouleListPrice : product.listPrice;
  if (listPrice && listPrice > activePrice) {
    const off = Math.round((1 - activePrice / listPrice) * 100);
    if (off > 0) b.push({ label: `-${off}%`, tone: "off" });
  }
  return b.slice(0, 2);
}

function ProductCardComponent({ product, priority = false }: { product: Product; priority?: boolean }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const withAmpoule = hasAmpouleVariant(product);
  const [variant, setVariant] = useState<"unit" | "box">("box");
  const activePrice = variant === "unit" && withAmpoule ? product.ampoulePrice! : product.price;
  const listPrice = variant === "unit" ? product.ampouleListPrice : product.listPrice;

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const badges = pickBadges(product, variant, activePrice);

  const variantUnavailable = variant === "unit" && !withAmpoule;
  const add = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!product.available || variantUnavailable) return;
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    window.dispatchEvent(new CustomEvent("auravit:open-cart"));
  };


  const pick = (e: React.MouseEvent, v: "unit" | "box") => {
    e.preventDefault(); e.stopPropagation();
    setVariant(v);
  };

  const toggleFav = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!session) {
      navigate({ to: "/auth" });
      return;
    }
    if (isFav) rmFav.mutate(product.id);
    else addFav.mutate(product.id);
  };

  return (
    <Link
      to="/produto/$id"
      params={{ id: product.id }}
      className="group glass-surface glass-hover relative flex flex-col overflow-hidden rounded-3xl"
    >
      {/* Media */}
      <div className="relative aspect-square overflow-hidden bg-muted/30">
        {/* Badges */}
        {badges.length > 0 && (
          <div className="absolute left-2 top-2 z-10 flex flex-col gap-1">
            {badges.map((b) => (
              <span
                key={b.label}
                className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-sm ${
                  b.tone === "premium" ? "bg-primary" :
                  b.tone === "novo" ? "bg-primary" :
                  b.tone === "exclusivo" ? "bg-foreground" :
                  "bg-rose-500"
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
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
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
      <div className="flex flex-1 flex-col p-2.5 sm:p-3.5">
        <h3 className="line-clamp-2 min-h-[2.4em] font-display text-[14px] sm:text-[15px] font-semibold leading-tight text-foreground">
          {product.name}
        </h3>
        <p className="mt-0.5 line-clamp-1 text-[11px] sm:text-[12px] text-muted-foreground">
          {[product.brand, product.subcategory].filter(Boolean).join(" · ") || product.description}
        </p>

        {/* Variant toggle - caixa é o padrão; ampola só quando disponível */}
        <div className="mt-2 min-h-[24px]">
          <div className="inline-flex self-start rounded-md border border-border bg-muted/50 p-0.5 text-[10.5px] font-medium">
            <button
              onClick={(e) => pick(e, "box")}
              className={`rounded-md px-2.5 py-0.5 transition ${variant === "box" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Caixa{product.unitsPerBox ? ` ${product.unitsPerBox}x` : ""}
            </button>
            {withAmpoule && (
              <button
                onClick={(e) => pick(e, "unit")}
                className={`rounded-md px-2.5 py-0.5 transition ${variant === "unit" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                Ampola
              </button>
            )}
          </div>
        </div>


        {/* Price - pinned to bottom for consistent alignment */}
        <div className="mt-auto pt-2.5">
          <div className="flex items-baseline gap-2">
            {variantUnavailable ? (
              <span className="font-display text-[18px] font-semibold leading-none tracking-tight text-muted-foreground">
                Indisponível
              </span>
            ) : (
              <>
                <span className="font-display text-[18px] sm:text-[20px] font-bold leading-none tracking-tight tabular-nums text-foreground">{brl(activePrice)}</span>
                {listPrice && listPrice > activePrice && (
                  <span className="text-[11px] sm:text-[12px] font-medium tabular-nums text-muted-foreground line-through">{brl(listPrice)}</span>
                )}
              </>
            )}
          </div>

          <div className="mt-1 flex items-center gap-1 text-[10.5px] text-muted-foreground">
            <ShieldCheck className="h-3 w-3 text-primary" /> Lote verificado · Lacrado
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={add}
          disabled={!product.available || variantUnavailable}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-primary text-[12px] sm:text-[13px] font-semibold text-primary-foreground shadow-[0_12px_26px_-14px_rgba(8,112,201,0.95)] transition hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none"
        >
          <ShoppingCart className="h-4 w-4" />
          {!product.available ? "Indisponível" : variantUnavailable ? "Ampola indisponível" : "Adicionar"}
        </button>




      </div>
    </Link>
  );
}

export const ProductCard = memo(ProductCardComponent, (prev, next) =>
  prev.priority === next.priority &&
  prev.product.id === next.product.id &&
  prev.product.price === next.product.price &&
  prev.product.listPrice === next.product.listPrice &&
  prev.product.ampoulePrice === next.product.ampoulePrice &&
  prev.product.ampouleListPrice === next.product.ampouleListPrice &&
  prev.product.available === next.product.available &&
  prev.product.stock === next.product.stock &&
  prev.product.stockQuantity === next.product.stockQuantity &&
  prev.product.image === next.product.image &&
  prev.product.name === next.product.name &&
  prev.product.description === next.product.description,
);