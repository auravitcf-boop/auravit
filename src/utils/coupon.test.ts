import { describe, it, expect } from "vitest";
import { applyCoupon, resolveCarrierFee } from "./coupon";

describe("applyCoupon", () => {
  it("frete grátis zera o frete", () => {
    expect(applyCoupon(100, 50, { code: "F", type: "free_shipping", value: 0 })).toEqual({ discount: 0, shipping: 0, total: 100 });
  });
  it("desconto em R$", () => {
    expect(applyCoupon(100, 50, { code: "A", type: "amount", value: 30 }).total).toBe(120);
  });
  it("desconto em %", () => {
    expect(applyCoupon(200, 20, { code: "P", type: "percent", value: 10 }).discount).toBe(20);
  });
  it("nunca fica negativo", () => {
    expect(applyCoupon(40, 0, { code: "A", type: "amount", value: 100 }).total).toBe(0);
  });
});

describe("resolveCarrierFee", () => {
  it("usa valor da cidade (Búzios R$ 20)", () => expect(resolveCarrierFee(20, 50)).toBe(20));
  it("sem valor da cidade usa transportadora R$ 50", () => expect(resolveCarrierFee(null, 50)).toBe(50));
  it("sem transportadora = a consultar", () => expect(resolveCarrierFee(null, null)).toBeNull());
});

import { couponEligibility } from "./coupon";
describe("couponEligibility", () => {
  it("bloqueia abaixo do mínimo de R$ 500", () => {
    expect(couponEligibility(499.99, "standard", { minSubtotal: 500 })).toMatch(/a partir de/);
  });
  it("aceita exatamente R$ 500", () => {
    expect(couponEligibility(500, "standard", { minSubtotal: 500 })).toBeNull();
  });
  it("só transportadora recusa motoboy", () => {
    expect(couponEligibility(900, "motoboy", { deliveryScope: "carrier" })).toMatch(/transportadora/);
    expect(couponEligibility(900, "standard", { deliveryScope: "carrier" })).toBeNull();
  });
  it("sem regra aceita qualquer pedido", () => {
    expect(couponEligibility(10, "motoboy", { minSubtotal: null, deliveryScope: "any" })).toBeNull();
  });
});
