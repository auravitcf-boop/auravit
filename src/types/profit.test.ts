import { describe, it, expect } from "vitest";
import { computeOrderProfit, type Product } from "./index";

describe("lucro congelado no pedido", () => {
  it("mudar o custo do produto depois não altera o lucro do pedido", () => {
    const order = { total: 990, deliveryFee: 0, items: [{ productId: "p1", name: "X", price: 990, quantity: 1, dosesPerUnit: 1, weeksPerDose: 1, variant: "box" as const, unitCost: 600 }] };
    const product = { id: "p1", costPrice: 900, shippingCost: 0 } as Product;
    expect(computeOrderProfit(order, [product]).profit).toBe(390);
  });
});
