import { describe, expect, it } from "vitest";
import { resolveLinkFreight } from "./link-freight";

describe("resolveLinkFreight", () => {
  it("mantém a taxa definida pelo admin", () => {
    expect(resolveLinkFreight({ deliveryFee: 15, deliveryType: "motoboy", total: 115 }, null)).toMatchObject({ fee: 15, pending: false, total: 115 });
  });
  it("usa a taxa encontrada pela cidade/bairro e soma ao total", () => {
    expect(resolveLinkFreight({ deliveryFee: 0, deliveryType: null, total: 100 }, { type: "motoboy", fee: 12 })).toMatchObject({ fee: 12, type: "motoboy", pending: false, total: 112 });
  });
  it("sem taxa cadastrada fica a combinar (nunca grátis)", () => {
    expect(resolveLinkFreight({ deliveryFee: 0, deliveryType: null, total: 100 }, null)).toMatchObject({ fee: 0, pending: true, total: 100 });
  });
  it("não usa cotação de outro tipo de entrega", () => {
    expect(resolveLinkFreight({ deliveryFee: 0, deliveryType: "standard", total: 100 }, { type: "motoboy", fee: 12 }).pending).toBe(true);
  });
});
