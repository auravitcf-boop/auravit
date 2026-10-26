import { describe, it, expect } from "vitest";
import { splitCardPix } from "./split-payment";
import { calculateCreditCharge } from "./payment-fees";

describe("splitCardPix", () => {
  it("cartão = total − Pix", () => expect(splitCardPix(1000, 300)).toEqual({ card: 700, pix: 300 }));
  it("Pix não passa do total", () => expect(splitCardPix(500, 800)).toEqual({ card: 0, pix: 500 }));
  it("taxa incide só sobre a parte do cartão", () => {
    const fees = { feeCredit3x: 10 };
    const { card } = splitCardPix(1000, 300);
    expect(calculateCreditCharge(card, 3, fees).charge).toBeCloseTo(calculateCreditCharge(700, 3, fees).charge);
    expect(calculateCreditCharge(card, 3, fees).charge).toBeLessThan(calculateCreditCharge(1000, 3, fees).charge);
  });
});
