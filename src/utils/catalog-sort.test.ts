import { describe, expect, it } from "vitest";

import type { Product } from "@/types";
import { sortCatalog } from "./catalog-sort";

const base: Product = {
  id: "",
  name: "",
  description: "",
  category: "",
  subcategory: "",
  brand: "",
  price: 0,
  costPrice: 0,
  shippingCost: 0,
  image: "",
  available: true,
  featured: false,
  publicVisible: true,
  dosesPerUnit: 0,
  weeksPerDose: 0,
  createdAt: 0,
};
const product = (o: Partial<Product>): Product => ({ ...base, ...o });

// A: caixa de 1000 em promoção por 800 (20% off). B: caixa 900 e ampola avulsa 300, sem desconto.
// C: 500 com preço "De" 1000 (50% off).
const a = product({ id: "a", price: 1000, promoPrice: 800 });
const b = product({ id: "b", price: 900, ampoulePrice: 300, unitsPerBox: 4 });
const c = product({ id: "c", price: 500, listPrice: 1000 });
const ids = (list: Product[]) => list.map((p) => p.id);

describe("ordenação do catálogo", () => {
  it("Destaques mantém a ordem da vitrine", () => {
    expect(ids(sortCatalog([a, b, c], ""))).toEqual(["a", "b", "c"]);
  });

  it("Menor preço usa o menor valor cobrado, contando promoção e ampola", () => {
    expect(ids(sortCatalog([a, b, c], "menor-preco"))).toEqual(["b", "c", "a"]);
  });

  it("Maior desconto coloca primeiro quem tem o maior percentual de desconto", () => {
    expect(ids(sortCatalog([a, b, c], "maior-desconto"))).toEqual(["c", "a", "b"]);
  });

  it("Mais vendidos segue o ranking de vendas e deixa quem nunca vendeu no fim", () => {
    expect(ids(sortCatalog([a, b, c], "mais-vendidos", ["c", "a"]))).toEqual(["c", "a", "b"]);
  });
});
