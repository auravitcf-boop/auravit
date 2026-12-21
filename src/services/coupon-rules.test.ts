import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { couponExtraBlock, couponRuleTags } from "./coupon-rules";

describe("couponExtraBlock", () => {
  const none: { couponCode: string | null }[] = [];
  it("bloqueia antes do início e depois do fim (dias inteiros)", () => {
    expect(couponExtraBlock({ startsOn: "2027-01-10" }, "X", none, "2027-01-09")).toMatch(/começa/);
    expect(couponExtraBlock({ startsOn: "2027-01-10" }, "X", none, "2027-01-10")).toBeNull();
    expect(couponExtraBlock({ endsOn: "2027-01-31" }, "X", none, "2027-01-31")).toBeNull();
    expect(couponExtraBlock({ endsOn: "2027-01-31" }, "X", none, "2027-02-01")).toMatch(/venceu em 31\/01\/2027/);
  });
  it("só na primeira compra", () => {
    expect(couponExtraBlock({ firstPurchase: true }, "X", none)).toBeNull();
    expect(couponExtraBlock({ firstPurchase: true }, "X", [{ couponCode: null }])).toMatch(/primeira compra/);
  });
  it("conta usos por cliente sem diferenciar maiúsculas", () => {
    const hist = [{ couponCode: "bemvindo10" }, { couponCode: null }];
    expect(couponExtraBlock({ perClient: 1 }, "BEMVINDO10", hist)).toMatch(/já usou/);
    expect(couponExtraBlock({ perClient: 2 }, "BEMVINDO10", hist)).toBeNull();
  });
});

describe("couponRuleTags", () => {
  it("mostra validade, limite e 1ª compra", () => {
    expect(couponRuleTags({ endsOn: "2027-01-31", perClient: 1, firstPurchase: true }, "2027-01-05")).toEqual([
      "até 31/01",
      "1 por cliente",
      "só 1ª compra",
    ]);
    expect(couponRuleTags({ endsOn: "2027-01-31" }, "2027-02-02")).toEqual(["venceu 31/01"]);
  });
});
