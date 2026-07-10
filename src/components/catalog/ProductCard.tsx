import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations } from "@/hooks/useDb";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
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

  const eyebrow = [product.brand, product.category].filter(Boolean).join(" · ");

  return (
    <Link
      to="/produto/$id"
      params={{ id: product.id }}
      className="group relative flex flex-col"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-[color-mix(in_oklab,var(--brand)_5%,white)] ring-1 ring-border/50 transition-all duration-500 group-hover:ring-primary/30">
        <img
          src={product.image}
          alt={product.name}
          width={640}
          height={800}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />

        <button
          onClick={toggleFav}
          aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
          aria-pressed={isFav}
          className={`absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:bg-white ${
            isFav ? "text-rose-500" : "text-foreground/60"
          }`}
        >
          <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
        </button>

        {!product.available && (
          <span className="absolute left-3 top-3 rounded-none bg-foreground px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-background">
            Indisponível
          </span>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-3 items-end justify-end p-3 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            onClick={add}
            disabled={!product.available}
            aria-label={`Adicionar ${product.name}`}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-none bg-foreground px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-background shadow-lg transition hover:bg-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3 w-3" /> Adicionar
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-4">
        {eyebrow && (
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary/80">
            {eyebrow}
          </p>
        )}
        <h3
          className="mt-1.5 text-[1.35rem] leading-[1.15] text-foreground transition-colors group-hover:text-primary"
          style={{ fontFamily: "var(--font-editorial)", fontWeight: 400, letterSpacing: "-0.01em" }}
        >
          {product.name}
        </h3>

        {withBox && (
          <div className="mt-3 inline-flex self-start rounded-none border border-border/60 bg-white/60 p-0.5 text-[10px] font-medium">
            <button
              onClick={(e) => pick(e, "unit")}
              className={`px-2.5 py-1 uppercase tracking-widest transition ${
                variant === "unit" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Ampola
            </button>
            <button
              onClick={(e) => pick(e, "box")}
              className={`px-2.5 py-1 uppercase tracking-widest transition ${
                variant === "box" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Caixa{product.unitsPerBox ? ` ${product.unitsPerBox}x` : ""}
            </button>
          </div>
        )}

        <div className="mt-3 flex items-baseline gap-1">
          <span className="text-[11px] font-medium text-muted-foreground/70">R$</span>
          <span className="num text-lg font-medium text-foreground">
            {brl(activePrice).replace("R$", "").trim()}
          </span>
        </div>
      </div>
    </Link>
  );
}
