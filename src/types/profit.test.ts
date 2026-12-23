import { describe, it, expect } from "vitest";
import { computeOrderProfit, priceFromProfit, type Product } from "./index";

describe("lucro congelado no pedido", () => {
  it("mudar o custo do produto depois não altera o lucro do pedido", () => {
    const order = { total: 990, deliveryFee: 0, items: [{ productId: "p1", name: "X", price: 990, quantity: 1, dosesPerUnit: 1, weeksPerDose: 1, variant: "box" as const, unitCost: 600 }] };
    const product = { id: "p1", costPrice: 900, shippingCost: 0 } as Product;
    expect(computeOrderProfit(order, [product]).profit).toBe(390);
  });
});

describe("preço de venda pela margem ou pelo lucro", () => {
  it("margem é sobre o preço de venda, não sobre o custo", () => {
    expect(priceFromProfit(545, "margin", 50)).toBe(1090);
    expect(priceFromProfit(100, "margin", 20)).toBe(125);
  });
  it("lucro em reais soma no custo", () => {
    expect(priceFromProfit(545, "money", 414.92)).toBeCloseTo(959.92, 2);
  });
  it("não calcula sem custo, sem alvo ou com margem de 100% para cima", () => {
    expect(priceFromProfit(0, "margin", 40)).toBeNull();
    expect(priceFromProfit(100, "margin", 0)).toBeNull();
    expect(priceFromProfit(100, "margin", 100)).toBeNull();
    expect(priceFromProfit(100, "money", NaN)).toBeNull();
  });
});
