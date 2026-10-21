import { describe, it, expect } from "vitest";
import { buildPixPayload, crc16 } from "./pix";

describe("pix", () => {
  it("CRC16 do padrão (123456789 = 29B1)", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
  it("inclui o valor fixo da compra", () => {
    const p = buildPixPayload({ key: "teste@auravit.site", name: "Auravit", city: "Rio de Janeiro", amount: 1000 });
    expect(p).toContain("54071000.00");
    expect(p.slice(-8, -4)).toBe("6304");
  });
});
