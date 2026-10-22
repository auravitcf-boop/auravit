import { describe, it, expect } from "vitest";
import { itemDurationDays } from "./followup";

const base = { productId: "p", name: "x", price: 0, dosesPerUnit: 1, weeksPerDose: 1 } as any;

describe("duração do follow-up", () => {
  it("uma caixa dura 6 meses (180 dias)", () => {
    expect(itemDurationDays({ ...base, quantity: 1, variant: "box" })).toBe(180);
  });
  it("uma ampola dura 1 mês e meio (45 dias)", () => {
    expect(itemDurationDays({ ...base, quantity: 1, variant: "unit" })).toBe(45);
  });
});
