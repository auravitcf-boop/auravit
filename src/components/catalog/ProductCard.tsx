import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, ShieldCheck, ShoppingCart, Truck } from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations } from "@/hooks/useDb";

const NEW_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

function ProductCardComponent({ product, priority = false }: { product: Product; priority?: boolean }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const withBox = hasBoxVariant(product);
  const [variant, setVariant] = useState<"unit" | "box">("unit");
  const activePrice = variant === "box" && withBox ? product.boxPrice! : product.price;

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const isPreorder = product.stock === "preorder";
  const isNew = !isPreorder && product.createdAt && Date.now() - product.createdAt < NEW_WINDOW_MS;
  const isFeatured = product.featured;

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
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-elegant">
      <button
        onClick={toggleFav}
        aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        aria-pressed={isFav}
        className={`absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-white ${
          isFav ? "text-rose-500" : "text-muted-foreground"
        }`}
      >
        <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
      </button>

      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-secondary/60 to-white">
        <img src={product.image} alt={product.name} width={640} height={480}
          loading={priority ? "eager" : "lazy"} decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />

        {/* Badge principal (canto superior esquerdo) */}
        <div className="absolute left-3 top-3 flex flex-col gap-1">
          {isFeatured && (
            <span className="rounded-md bg-[color-mix(in_oklab,var(--brand)_92%,black)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white shadow-sm">
              Premium
            </span>
          )}
          {isNew && !isFeatured && (
            <span className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground shadow-sm">
              Novo
            </span>
          )}
          {isPreorder && (
            <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white shadow-sm">
              Encomenda
            </span>
          )}
          {product.stockQuantity != null && product.stockQuantity > 0 && product.stockQuantity <= 3 && !isPreorder && (
            <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 shadow-sm">
              Últimas {product.stockQuantity}
            </span>
          )}
        </div>

        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/45 backdrop-blur-[2px]">
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-foreground">Indisponível</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="line-clamp-2 font-display text-[1.02rem] font-semibold leading-snug text-foreground">
          {product.name}
        </h3>
        {(product.brand || product.subcategory) && (
          <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {product.brand || product.subcategory}
          </p>
        )}

        {withBox && (
          <div className="mt-3 inline-flex self-start rounded-full border border-border/60 bg-secondary/40 p-0.5 text-[11px] font-medium">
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

        <div className="mt-3">
          <span className="num text-[1.35rem] font-bold text-foreground">{brl(activePrice)}</span>
        </div>

        {/* Linha de confiança estilo Synedica */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-semibold text-primary">
            <Truck className="h-3 w-3" /> Frete grátis
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" /> Lote verificado
          </span>
        </div>

        {/* CTA amarelo */}
        <button
          onClick={add}
          disabled={!product.available}
          aria-label={`Adicionar ${product.name} ao carrinho`}
          className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--gold)] text-[13px] font-semibold text-foreground shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--gold)_65%,transparent)] transition hover:brightness-[1.04] active:brightness-95 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none"
        >
          <ShoppingCart className="h-4 w-4" />
          {product.available ? "Adicionar" : "Indisponível"}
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
  prev.product.featured === next.product.featured &&
  prev.product.createdAt === next.product.createdAt &&
  prev.product.image === next.product.image &&
  prev.product.name === next.product.name &&
  prev.product.brand === next.product.brand &&
  prev.product.subcategory === next.product.subcategory &&
  prev.product.description === next.product.description,
);
