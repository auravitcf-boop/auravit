import { Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

import { storage } from "@/services/storage";
import { cartKey, hasBoxVariant, type Product } from "@/types";
import { brl } from "@/utils/format";

export function ProductCard({ product }: { product: Product }) {
  const withBox = hasBoxVariant(product);
  const [variant, setVariant] = useState<"unit" | "box">("unit");
  const active = variant === "box" && withBox ? "box" : "unit";
  const price = active === "box" ? product.boxPrice! : product.price;
  const label = active === "box" ? "Caixa" : "Ampola";

  const add = () => {
    if (!product.available) return;
    const c = { ...storage.getCart() };
    const key = cartKey(product.id, active);
    c[key] = (c[key] ?? 0) + 1;
    storage.setCart(c);
    toast.success(`${product.name} · ${withBox ? label : ""} adicionado`.trim());
  };

  return (
    <article className="glass group flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl animate-fade-in">
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary/60">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {product.featured && (
          <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-primary backdrop-blur">
            <Sparkles className="h-3 w-3" /> Destaque
          </span>
        )}
        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 backdrop-blur-[2px]">
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-foreground">
              Indisponível
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-muted-foreground">
          <span>{product.category}</span>
        </div>
        <h3 className="font-display text-lg leading-tight text-foreground">
          {product.name}
        </h3>
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {product.description}
        </p>

        {withBox && (
          <div className="mt-1 grid grid-cols-2 gap-1 rounded-full bg-secondary/60 p-1 text-xs">
            <button
              onClick={() => setVariant("unit")}
              className={`rounded-full px-2 py-1 font-medium transition ${
                variant === "unit" ? "bg-white shadow text-primary" : "text-muted-foreground"
              }`}
            >
              Ampola · {brl(product.price)}
            </button>
            <button
              onClick={() => setVariant("box")}
              className={`rounded-full px-2 py-1 font-medium transition ${
                variant === "box" ? "bg-white shadow text-primary" : "text-muted-foreground"
              }`}
            >
              Caixa · {brl(product.boxPrice!)}
            </button>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-3">
          <span className="font-mono text-lg font-semibold text-foreground">
            {brl(price)}
          </span>
          <button
            onClick={add}
            disabled={!product.available}
            className="inline-flex items-center gap-1.5 rounded-full gradient-brand px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar
          </button>
        </div>
      </div>
    </article>
  );
}
