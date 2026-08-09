import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, ShieldCheck, ShoppingCart } from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations } from "@/hooks/useDb";

type Badge = { label: string; tone: "premium" | "novo" | "exclusivo" | "off" };

function pickBadges(product: Product, variant: "unit" | "box", activePrice: number): Badge[] {
  const b: Badge[] = [];
  if ((product as any).featured) b.push({ label: "PREMIUM", tone: "premium" });
  
  const listPrice = variant === "box" ? product.boxListPrice : product.listPrice;
  if (listPrice && listPrice > activePrice) {
    const off = Math.round((1 - activePrice / listPrice) * 100);
    if (off > 0) b.push({ label: `-${off}%`, tone: "off" });
  }
  return b.slice(0, 2);
}

function ProductCardComponent({ product, priority = false }: { product: Product; priority?: boolean }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const withBox = hasBoxVariant(product);
  const [variant, setVariant] = useState<"unit" | "box">("unit");
  const activePrice = variant === "box" && withBox ? product.boxPrice! : product.price;
  const listPrice = variant === "box" ? product.boxListPrice : product.listPrice;

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const badges = pickBadges(product, variant, activePrice);

  const boxUnavailable = variant === "box" && !withBox;
  const add = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!product.available || boxUnavailable) return;
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    // toast.success removed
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
      className="group flex flex-col"
    >
      {/* Media */}
      <div className="relative aspect-[3/4] overflow-hidden bg-secondary">
        {badges.length > 0 && (
          <div className="absolute left-3 top-3 z-10 flex flex-col gap-1">
            {badges.map((b) => (
              <span
                key={b.label}
                className={`bg-card px-2 py-1 text-[9px] font-bold uppercase tracking-[0.16em] ${
                  b.tone === "off" ? "text-destructive" : "text-primary"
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
          className={`absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center bg-card/80 transition hover:bg-card ${
            isFav ? "text-rose-500" : "text-foreground/60"
          }`}
        >
          <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
        </button>

        <img
          src={product.image}
          alt={product.name}
          width={640}
          height={853}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          sizes="(min-width: 1280px) 22vw, (min-width: 640px) 33vw, 50vw"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/45">
            <span className="bg-card px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-foreground">
              Indisponível
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-3 pt-5">
        <div className="min-w-0">
          <span className="block truncate text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {product.brand || product.subcategory || "Auravit"}
          </span>
          <h3 className="mt-1 line-clamp-2 min-h-[2.4em] font-display text-[17px] font-medium leading-tight text-foreground transition-colors group-hover:text-primary">
            {product.name}
          </h3>
        </div>

        {/* Variant toggle */}
        <div className="flex w-fit bg-secondary p-1">
          <button
            onClick={(e) => pick(e, "unit")}
            className={`px-3 py-1 text-[9px] font-bold uppercase tracking-wider transition ${
              variant === "unit" ? "bg-card text-foreground shadow-sm" : "text-foreground/45 hover:text-foreground"
            }`}
          >
            Ampola
          </button>
          <button
            onClick={(e) => pick(e, "box")}
            className={`px-3 py-1 text-[9px] font-bold uppercase tracking-wider transition ${
              variant === "box" ? "bg-card text-foreground shadow-sm" : "text-foreground/45 hover:text-foreground"
            }`}
          >
            Caixa{withBox && product.unitsPerBox ? ` ${product.unitsPerBox}x` : ""}
          </button>
        </div>

        {/* Price */}
        <div className="mt-auto space-y-2">
          <div className="flex items-baseline gap-2">
            {boxUnavailable ? (
              <span className="font-display text-xl font-medium tracking-tight text-muted-foreground">
                Indisponível
              </span>
            ) : (
              <>
                {listPrice && listPrice > activePrice && (
                  <span className="text-xs font-light tabular-nums text-muted-foreground line-through">
                    {brl(listPrice)}
                  </span>
                )}
                <span className="font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {brl(activePrice)}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-medium tracking-tight text-muted-foreground">
              Lote verificado · Lacrado
            </span>
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={add}
          disabled={!product.available || boxUnavailable}
          className="mt-1 inline-flex w-full items-center justify-center gap-2 bg-foreground py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] text-background transition-colors hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          {!product.available ? "Indisponível" : boxUnavailable ? "Caixa indisponível" : "Adicionar"}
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
  prev.product.boxPrice === next.product.boxPrice &&
  prev.product.boxListPrice === next.product.boxListPrice &&
  prev.product.available === next.product.available &&
  prev.product.stock === next.product.stock &&
  prev.product.stockQuantity === next.product.stockQuantity &&
  prev.product.image === next.product.image &&
  prev.product.name === next.product.name &&
  prev.product.description === next.product.description,
);