import { describe, it, expect } from "vitest";
import { formatPersonName } from "./format";

describe("formatPersonName", () => {
  it("capitaliza a primeira letra de cada nome", () => {
    expect(formatPersonName("ana FREITAS")).toBe("Ana Freitas");
  });
  it("mantém partículas em minúsculo", () => {
    expect(formatPersonName("RITA DE CASSIA dos santos")).toBe("Rita de Cassia dos Santos");
  });
});
