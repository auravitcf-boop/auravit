import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, ShieldCheck, ShoppingCart } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations } from "@/hooks/useDb";

type Badge = { label: string; tone: "premium" | "novo" | "exclusivo" | "off" };

function pickBadges(product: Product): Badge[] {
  const b: Badge[] = [];
  // Naive heuristics; safe defaults based on existing product fields.
  if ((product as any).featured) b.push({ label: "PREMIUM", tone: "premium" });
  const list = (product as any).listPrice as number | undefined;
  if (list && list > product.price) {
    const off = Math.round((1 - product.price / list) * 100);
    if (off > 0) b.push({ label: `-${off}%`, tone: "off" });
  }
  return b.slice(0, 2);
}

function ProductCardComponent({ product, priority = false }: { product: Product; priority?: boolean }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const withBox = hasBoxVariant(product);
  const [variant, setVariant] = useState<"unit" | "box">("unit");
  const [switching, setSwitching] = useState(false);
  const revertTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (revertTimer.current) clearTimeout(revertTimer.current);
    if (switchTimer.current) clearTimeout(switchTimer.current);
  }, []);

  const activePrice = variant === "box" && withBox ? product.boxPrice! : product.price;
  const listPrice = (product as any).listPrice as number | undefined;

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const badges = pickBadges(product);

  const boxUnavailable = variant === "box" && !withBox;
  const add = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (switching || !product.available || boxUnavailable) return;
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    toast.success(`${product.name} • ${variant === "box" ? "Caixa" : "Ampola"} adicionado`);
  };


  const pick = (e: React.MouseEvent, v: "unit" | "box") => {
    e.preventDefault(); e.stopPropagation();
    if (v === variant || switching) return;

    // Case 1: user picks "Caixa" but product has no box → show unavailable state briefly, then revert.
    if (v === "box" && !withBox) {
      setVariant("box");
      setSwitching(true);
      if (revertTimer.current) clearTimeout(revertTimer.current);
      revertTimer.current = setTimeout(() => {
        setVariant("unit");
        setSwitching(false);
        toast.info("Este produto é vendido apenas por ampola");
      }, 900);
      return;
    }

    // Case 2: normal switch → brief skeleton to avoid flicker/inconsistent clicks.
    setSwitching(true);
    setVariant(v);
    if (switchTimer.current) clearTimeout(switchTimer.current);
    switchTimer.current = setTimeout(() => setSwitching(false), 250);
  };


  const toggleFav = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!session) {
      toast.info("Entre para favoritar produtos");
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
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-elegant"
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
      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="line-clamp-2 min-h-[2.4em] font-display text-[15px] font-semibold leading-tight text-foreground">
          {product.name}
        </h3>
        <p className="mt-0.5 line-clamp-1 text-[12px] text-muted-foreground">
          {[product.brand, product.subcategory].filter(Boolean).join(" · ") || product.description}
        </p>

        {/* Variant toggle - always visible; "Caixa" disabled when unavailable */}
        <div className="mt-2 min-h-[24px]">
          <div className="inline-flex self-start rounded-full border border-border/60 bg-secondary/40 p-0.5 text-[10.5px] font-medium">
            <button
              onClick={(e) => pick(e, "unit")}
              className={`rounded-full px-2.5 py-0.5 transition ${variant === "unit" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Ampola
            </button>
            <button
              onClick={(e) => pick(e, "box")}
              className={`rounded-full px-2.5 py-0.5 transition ${variant === "box" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Caixa{withBox && product.unitsPerBox ? ` ${product.unitsPerBox}x` : ""}
            </button>

          </div>
        </div>


        {/* Price - pinned to bottom for consistent alignment */}
        <div className="mt-auto pt-2.5">
          <div className="flex min-h-[20px] items-baseline gap-2" aria-live="polite" aria-busy={switching}>
            {switching ? (
              <>
                <span className="h-5 w-24 animate-pulse rounded-md bg-secondary/70" aria-hidden />
                <span className="h-3 w-12 animate-pulse rounded bg-secondary/50" aria-hidden />
                <span className="sr-only">Atualizando preço…</span>
              </>
            ) : variant === "box" && !withBox ? (
              <span className="font-display text-[18px] font-semibold leading-none tracking-tight text-muted-foreground">
                Indisponível
              </span>
            ) : (
              <>
                <span className="font-display text-[20px] font-bold leading-none tracking-tight tabular-nums text-foreground">{brl(activePrice)}</span>
                {listPrice && listPrice > activePrice && (
                  <span className="text-[12px] font-medium tabular-nums text-muted-foreground line-through">{brl(listPrice)}</span>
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
          disabled={switching || !product.available || boxUnavailable}
          aria-busy={switching}
          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-brand text-[13px] font-semibold text-white shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          {switching ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              <span>Atualizando…</span>
            </>
          ) : (
            <>
              <ShoppingCart className="h-4 w-4" />
              {!product.available ? "Indisponível" : boxUnavailable ? "Caixa indisponível" : "Adicionar"}
            </>
          )}
        </button>




      </div>
    </Link>
  );
}

export const ProductCard = memo(ProductCardComponent, (prev, next) =>
  prev.priority === next.priority &&
  prev.product.id === next.product.id &&
  prev.product.price === next.product.price &&
  prev.product.boxPrice === next.product.boxPrice &&
  prev.product.available === next.product.available &&
  prev.product.stock === next.product.stock &&
  prev.product.stockQuantity === next.product.stockQuantity &&
  prev.product.image === next.product.image &&
  prev.product.name === next.product.name &&
  prev.product.description === next.product.description,
);
