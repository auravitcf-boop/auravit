import { describe, expect, it } from "vitest";
import { isPublicPath } from "./public-access";

describe("public tracking access", () => {
  it("allows customers to track without an account", () => {
    expect(isPublicPath("/rastreio")).toBe(true);
    expect(isPublicPath("/rastreio/")).toBe(true);
  });
  it("keeps admin pages protected", () => {
    expect(isPublicPath("/admin")).toBe(false);
    expect(isPublicPath("/admin/pedidos")).toBe(false);
  });
});