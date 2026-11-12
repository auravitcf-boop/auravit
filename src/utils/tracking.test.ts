import { describe, it, expect } from "vitest";
import { normalizeOrderNumber, canHaveTracking } from "./tracking";
describe("tracking", () => {
  it("aceita #AV876C6B", () => expect(normalizeOrderNumber("#AV876C6B")).toBe("876C6B"));
  it("aceita minúsculas", () => expect(normalizeOrderNumber("av876c6b")).toBe("876C6B"));
  it("rejeita curto", () => expect(normalizeOrderNumber("AV12")).toBeNull());
  it("motoboy sem rastreio", () => expect(canHaveTracking("motoboy")).toBe(false));
  it("transportadora com rastreio", () => expect(canHaveTracking("standard")).toBe(true));
});
