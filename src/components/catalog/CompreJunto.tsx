import { Check, Plus } from "lucide-react";
import { toast } from "sonner";

import { cartStorage } from "@/services/storage";
import { cartKey, effectivePrice, isSoldOut, stockRoom, variantLabel, type Product } from "@/types";
import { brl } from "@/utils/format";

/**
 * Produtos do "Compre junto" que ainda podem ser vendidos, na ordem escolhida no cadastro.
 * Podem estar ocultos na loja: basta estarem ativos e com estoque (a lista vem de useShopProducts).
 * `ids` pode juntar as sugestões de vários produtos (no checkout); repetidos e os de `exclude` saem.
 */
export function compreJuntoItems(ids: string[], products: Product[], exclude: string[] = []): Product[] {
  const seen = new Set(exclude);
  const out: Product[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const p = products.find((x) => x.id === id);
    if (p && p.available && !isSoldOut(p)) out.push(p);
  }
  return out;
}

/** Já está no carrinho (caixa ou ampola)? */
export const inCart = (cart: Record<string, number>, id: string) =>
  (cart[cartKey(id, "box")] ?? 0) > 0 || (cart[cartKey(id, "unit")] ?? 0) > 0;

/** Põe 1 unidade (a caixa, quando houver ampola) no carrinho. Devolve false se não couber no estoque. */
export function addOneToCart(p: Product, cart: Record<string, number>): boolean {
  const room = stockRoom(p, cart, "box");
  if (room === 0) {
    toast.error("Você já colocou todo o estoque no carrinho");
    return false;
  }
  const c = { ...cartStorage.get() };
  const key = cartKey(p.id, "box");
  c[key] = (c[key] ?? 0) + 1;
  cartStorage.set(c);
  return true;
}

/** "Aproveite e leve junto": cada item entra no carrinho separado, com o próprio botão. */
export function CompreJunto({
  items,
  cart,
  onAdded,
  className = "",
  bare = false,
}: {
  items: Product[];
  cart: Record<string, number>;
  onAdded?: (p: Product) => void;
  className?: string;
  /** Sem caixa própria (quando já fica dentro de outra caixa, como o Resumo do checkout). */
  bare?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section className={`${bare ? "" : "p-5 card-soft sm:p-6"} ${className}`} aria-label="Aproveite e leve junto">
      <h2 className="text-[17px] font-extrabold text-foreground">
        Aproveite e leve junto
      </h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((p) => {
          const added = inCart(cart, p.id);
          const label = variantLabel(p, "box");
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-2.5">
              <img
                src={p.image}
                alt=""
                loading="lazy"
                className="h-14 w-14 shrink-0 rounded-xl object-contain mix-blend-multiply photo-soft"
              />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-bold leading-snug text-foreground">{p.name}</span>
                <span className="text-[13px] font-extrabold tabular-nums text-primary">
                  {brl(effectivePrice(p.price, p.promoPrice))}
                  {label && <span className="ml-1 text-[11px] font-bold text-muted-foreground">· {label}</span>}
                </span>
              </span>
              {added ? (
                <span className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 text-[13px] font-extrabold text-emerald-700">
                  <Check className="h-4 w-4" /> No carrinho
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (addOneToCart(p, cart)) onAdded?.(p);
                  }}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-[13px] font-extrabold text-primary transition hover:bg-primary hover:text-primary-foreground"
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
