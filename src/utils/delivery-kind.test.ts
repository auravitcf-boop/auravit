import { describe, expect, it } from "vitest";
import { isRouteCandidate, matchesDelivery } from "./delivery-kind";

describe("delivery kind", () => {
  it("pedido de transportadora nunca entra em rota de motoboy", () => {
    expect(isRouteCandidate({ status: "confirmed", deliveryType: "standard" })).toBe(false);
  });
  it("motoboy e sem tipo definido podem entrar na rota", () => {
    expect(isRouteCandidate({ status: "confirmed", deliveryType: "motoboy" })).toBe(true);
    expect(isRouteCandidate({ status: "delivering", deliveryType: null })).toBe(true);
  });
  it("filtro separa motoboy e transportadora", () => {
    expect(matchesDelivery({ status: "confirmed", deliveryType: "motoboy" }, "standard")).toBe(false);
    expect(matchesDelivery({ status: "confirmed", deliveryType: "standard" }, "standard")).toBe(true);
    expect(matchesDelivery({ status: "confirmed", deliveryType: null }, "all")).toBe(true);
  });
});
