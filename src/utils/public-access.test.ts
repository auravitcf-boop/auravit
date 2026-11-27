import { describe, expect, it } from "vitest";
import { isPublicPath } from "./public-access";

describe("public tracking access", () => {
  it("allows customers to track without an account", () => {
    expect(isPublicPath("/rastreio")).toBe(true);
    expect(isPublicPath("/rastreio/")).toBe(true);
    expect(isPublicPath("/r/AV876C6B")).toBe(true);
    expect(isPublicPath("/p/K7m2Qx9a")).toBe(true);
    expect(isPublicPath("/e/K7m2Qx9a")).toBe(true);
  });
  it("opens the catalog without an account", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/produto/abc")).toBe(true);
    expect(isPublicPath("/checkout")).toBe(false);
    expect(isPublicPath("/minha-conta")).toBe(false);
  });
  it("keeps admin pages protected", () => {
    expect(isPublicPath("/admin")).toBe(false);
    expect(isPublicPath("/admin/pedidos")).toBe(false);
  });
});
