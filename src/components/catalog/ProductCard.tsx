import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { storage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";

export function ProductCard({ product }: { product: Product }) {
  const withBox = hasBoxVariant(product);
  const [variant, setVariant] = useState<"unit" | "box">("unit");
  const activePrice = variant === "box" && withBox ? product.boxPrice! : product.price;

  const add = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.available) return;
    const c = { ...storage.getCart() };
    const key = cartKey(product.id, variant);
    c[key] = (c[key] ?? 0) + 1;
    storage.setCart(c);
    toast.success(
      `${product.name} • ${variant === "box" ? "Caixa" : "Ampola"} adicionado`,
    );
  };

  const pick = (e: React.MouseEvent, v: "unit" | "box") => {
    e.preventDefault();
    e.stopPropagation();
    setVariant(v);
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

        {withBox && (
          <div className="mt-4 inline-flex self-start rounded-full border border-border/60 bg-white/60 p-0.5 text-[11px] font-medium">
            <button
              onClick={(e) => pick(e, "unit")}
              className={`rounded-full px-3 py-1 transition ${
                variant === "unit"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Ampola
            </button>
            <button
              onClick={(e) => pick(e, "box")}
              className={`rounded-full px-3 py-1 transition ${
                variant === "box"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Caixa{product.unitsPerBox ? ` (${product.unitsPerBox}x)` : ""}
            </button>
          </div>
        )}

        <div className="mt-5 flex items-end justify-between">
          <span className="font-mono text-lg font-semibold text-foreground">
            {brl(activePrice)}
          </span>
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
