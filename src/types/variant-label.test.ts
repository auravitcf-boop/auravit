import { describe, expect, it } from "vitest";
import { variantLabel, type Product } from "@/types";

const product = (ampoulePrice?: number) => ({ ampoulePrice }) as Product;

describe("variantLabel", () => {
  it("mostra Caixa/Ampola só em produtos vendidos nas duas formas", () => {
    expect(variantLabel(product(100), "box")).toBe("Caixa");
    expect(variantLabel(product(100), "unit")).toBe("Ampola");
  });
  it("não rotula produtos sem ampola, como perfumes", () => {
    expect(variantLabel(product(), "box")).toBe("");
    expect(variantLabel(product(0), "unit")).toBe("");
  });
});
