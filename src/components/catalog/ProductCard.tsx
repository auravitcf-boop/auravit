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
    <article className="glass group flex flex-col overflow-hidden rounded-[1.75rem] transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl animate-fade-in">
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary/60">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/30 via-transparent to-transparent opacity-60" />
        {product.featured && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary shadow-sm backdrop-blur">
            <Sparkles className="h-3 w-3 text-gold" /> Destaque
          </span>
        )}
        <span className="absolute right-3 top-3 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-foreground/70 backdrop-blur">
          {product.category}
        </span>
        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/45 backdrop-blur-[2px]">
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-foreground">
              Indisponível
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <div className="flex items-center gap-2">
          {product.stock === "preorder" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground/80">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" /> Sob encomenda
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-leaf">
              <span className="h-1.5 w-1.5 rounded-full bg-leaf" /> Pronta entrega
            </span>
          )}
        </div>
        <h3 className="font-display text-[1.15rem] leading-snug text-foreground">
          {product.name}
        </h3>

        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {product.description}
        </p>

        {withBox && (
          <div className="mt-1 grid grid-cols-2 gap-1 rounded-full bg-secondary/70 p-1 text-xs">
            <button
              onClick={() => setVariant("unit")}
              className={`rounded-full px-2 py-1.5 font-medium transition ${
                variant === "unit" ? "bg-white shadow-sm text-primary" : "text-muted-foreground"
              }`}
            >
              Ampola · {brl(product.price)}
            </button>
            <button
              onClick={() => setVariant("box")}
              className={`rounded-full px-2 py-1.5 font-medium transition ${
                variant === "box" ? "bg-white shadow-sm text-primary" : "text-muted-foreground"
              }`}
            >
              Caixa · {brl(product.boxPrice!)}
            </button>
          </div>
        )}

        <div className="mt-auto flex items-end justify-between pt-4">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {withBox ? label : "Preço"}
            </span>
            <span className="font-mono text-xl font-semibold text-foreground">
              {brl(price)}
            </span>
          </div>
          <button
            onClick={add}
            disabled={!product.available}
            className="inline-flex items-center gap-1.5 rounded-full gradient-brand px-4 py-2.5 text-xs font-semibold tracking-wide text-primary-foreground shadow-elegant transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar
          </button>
        </div>
      </div>
    </article>
  );
}

