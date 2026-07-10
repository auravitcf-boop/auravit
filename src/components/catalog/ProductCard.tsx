import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { storage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";

export function ProductCard({ product }: { product: Product }) {
  const withBox = hasBoxVariant(product);

  const add = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.available) return;
    const c = { ...storage.getCart() };
    const key = cartKey(product.id, "unit");
    c[key] = (c[key] ?? 0) + 1;
    storage.setCart(c);
    toast.success(`${product.name} adicionado`);
  };

  return (
    <Link
      to="/produto/$id"
      params={{ id: product.id }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-white/70 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elegant"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary/40">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 backdrop-blur-[2px]">
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-foreground">
              Indisponível
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-[1.05rem] leading-snug text-foreground">
          {product.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {product.description}
        </p>

        <div className="mt-5 flex items-end justify-between">
          <div className="flex flex-col">
            <span className="font-mono text-lg font-semibold text-foreground">
              {brl(product.price)}
            </span>
            {withBox && (
              <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Caixa {brl(product.boxPrice!)}
              </span>
            )}
          </div>
          <button
            onClick={add}
            disabled={!product.available}
            aria-label={`Adicionar ${product.name}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full gradient-brand text-primary-foreground shadow-elegant transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Link>
  );
}
