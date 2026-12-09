import { effectivePrice, hasAmpouleVariant, type Product } from "@/types";

/** Valor "De": preço normal quando há promoção, senão o preço de lista. */
export function regularListPrice(product: Product, variant: "unit" | "box") {
  if (variant === "unit") {
    return effectivePrice(product.ampoulePrice, product.ampoulePromoPrice) < (product.ampoulePrice ?? 0)
      ? product.ampoulePrice
      : product.ampouleListPrice;
  }
  return effectivePrice(product.price, product.promoPrice) < product.price ? product.price : product.listPrice;
}

/** Menor preço cobrado do produto (caixa ou ampola). */
export const lowestPrice = (p: Product) => {
  const box = effectivePrice(p.price, p.promoPrice);
  const unit = hasAmpouleVariant(p) ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice) : 0;
  return unit > 0 ? Math.min(box, unit) : box;
};

/** Maior desconto (0 a 1) entre caixa e ampola. */
export const bestDiscount = (p: Product) => {
  const of = (list: number | undefined, price: number) => (list && list > price ? 1 - price / list : 0);
  return Math.max(
    of(regularListPrice(p, "box"), effectivePrice(p.price, p.promoPrice)),
    hasAmpouleVariant(p) ? of(regularListPrice(p, "unit"), effectivePrice(p.ampoulePrice, p.ampoulePromoPrice)) : 0,
  );
};

/**
 * Ordena a vitrine: "" mantém a ordem de destaque; os demais reordenam uma cópia.
 * `bestSellerIds` traz os produtos do mais vendido para o menos vendido; quem nunca
 * vendeu fica no fim, na ordem de destaque.
 */
export function sortCatalog<T extends Product>(list: T[], sort: string, bestSellerIds: string[] = []): T[] {
  if (sort === "mais-vendidos") {
    const rank = (p: T) => {
      const i = bestSellerIds.indexOf(p.id);
      return i < 0 ? Number.POSITIVE_INFINITY : i;
    };
    return list
      .map((p, i) => [p, rank(p), i] as const)
      .sort((x, y) => (x[1] === y[1] ? x[2] - y[2] : x[1] - y[1]))
      .map(([p]) => p);
  }
  if (sort === "menor-preco") return [...list].sort((a, b) => lowestPrice(a) - lowestPrice(b));
  if (sort === "maior-desconto") return [...list].sort((a, b) => bestDiscount(b) - bestDiscount(a));
  return list;
}
