import { describe, it, expect } from "vitest";
import { allowedPaymentModes, resolvePaymentMode } from "./payment-modes";

describe("payment modes", () => {
  it("transportadora exige pagamento online", () => {
    expect(allowedPaymentModes("standard")).toEqual(["online"]);
    expect(resolvePaymentMode("standard", "on_delivery")).toBe("online");
  });
  it("motoboy aceita online ou na entrega", () => {
    expect(allowedPaymentModes("motoboy")).toEqual(["online", "on_delivery"]);
    expect(resolvePaymentMode("motoboy", "on_delivery")).toBe("on_delivery");
  });
});
