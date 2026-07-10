import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, Plus } from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations } from "@/hooks/useDb";

function ProductCardComponent({ product, priority = false }: { product: Product; priority?: boolean }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const withBox = hasBoxVariant(product);
  const [variant, setVariant] = useState<"unit" | "box">("unit");
  const activePrice = variant === "box" && withBox ? product.boxPrice! : product.price;

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const add = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!product.available) return;
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    toast.success(`${product.name} • ${variant === "box" ? "Caixa" : "Ampola"} adicionado`);
  };

  const pick = (e: React.MouseEvent, v: "unit" | "box") => {
    e.preventDefault(); e.stopPropagation();
    setVariant(v);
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
    <Link to="/produto/$id" params={{ id: product.id }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-white/70 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elegant">
      <button
        onClick={toggleFav}
        aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        aria-pressed={isFav}
        className={`absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/85 backdrop-blur transition hover:bg-white ${
          isFav ? "text-rose-500" : "text-muted-foreground"
        }`}
      >
        <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
      </button>

      <div className="relative aspect-[4/3] overflow-hidden bg-secondary/40">
        <img src={product.image} alt={product.name} width={640} height={480}
          loading={priority ? "eager" : "lazy"} decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1">
          {product.stock === "preorder" ? (
            <span className="rounded-md bg-amber-500/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">
              Encomenda
            </span>
          ) : product.stockQuantity != null && product.stockQuantity > 0 && product.stockQuantity <= 3 ? (
            <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 backdrop-blur">
              Últimas {product.stockQuantity}
            </span>
          ) : null}
        </div>
        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 backdrop-blur-[2px]">
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-foreground">Indisponível</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-[1.05rem] leading-snug text-foreground">{product.name}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{product.description}</p>

        {withBox && (
          <div className="mt-4 inline-flex self-start rounded-full border border-border/60 bg-white/60 p-0.5 text-[11px] font-medium">
            <button onClick={(e) => pick(e, "unit")}
              className={`rounded-full px-3 py-1 transition ${variant === "unit" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              Ampola
            </button>
            <button onClick={(e) => pick(e, "box")}
              className={`rounded-full px-3 py-1 transition ${variant === "box" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              Caixa{product.unitsPerBox ? ` (${product.unitsPerBox}x)` : ""}
            </button>
          </div>
        )}

        <div className="mt-5 flex items-end justify-between">
          <span className="font-mono text-lg font-semibold text-foreground">{brl(activePrice)}</span>
          <button onClick={add} disabled={!product.available} aria-label={`Adicionar ${product.name}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full gradient-brand text-primary-foreground shadow-elegant transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
            <Plus className="h-4 w-4" />
          </button>
        </div>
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
