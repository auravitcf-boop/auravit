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
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/60 bg-white/70 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.45)] ring-1 ring-black/[0.03] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:bg-white/85 hover:shadow-[0_22px_50px_-20px_rgba(15,23,42,0.45)]"
    >
      {/* Media */}
      <div className="relative aspect-square overflow-hidden bg-secondary/30">
        {/* Badges */}
        {badges.length > 0 && (
          <div className="absolute left-2 top-2 z-10 flex flex-col gap-1">
            {badges.map((b) => (
              <span
                key={b.label}
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm ${
                  b.tone === "premium" ? "bg-brand-strong" :
                  b.tone === "novo" ? "bg-brand" :
                  b.tone === "exclusivo" ? "bg-foreground" :
                  "bg-alert"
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
          className={`absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm backdrop-blur transition hover:bg-white ${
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
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/45 backdrop-blur-[1px]">
            <span className="rounded-md bg-white/95 px-3 py-1 text-[11px] font-semibold text-foreground">
              Indisponível no momento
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
          <div className="inline-flex self-start rounded-full border border-border/60 bg-secondary/40 p-0.5 text-[10.5px] font-medium">
            <button
              onClick={(e) => pick(e, "box")}
              className={`rounded-full px-2.5 py-0.5 transition ${variant === "box" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Caixa{product.unitsPerBox ? ` ${product.unitsPerBox}x` : ""}
            </button>
            {withAmpoule && (
              <button
                onClick={(e) => pick(e, "unit")}
                className={`rounded-full px-2.5 py-0.5 transition ${variant === "unit" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"}`}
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
            <ShieldCheck className="h-3 w-3 text-brand" /> Lote verificado · Lacrado
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={add}
          disabled={!product.available || variantUnavailable}
          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-brand text-[12px] sm:text-[13px] font-semibold text-white shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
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