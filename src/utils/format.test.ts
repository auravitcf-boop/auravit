import { describe, it, expect } from "vitest";
import { formatPersonName, monthYearLabel } from "./format";

describe("formatPersonName", () => {
  it("capitaliza a primeira letra de cada nome", () => {
    expect(formatPersonName("ana FREITAS")).toBe("Ana Freitas");
  });
  it("mantém partículas em minúsculo", () => {
    expect(formatPersonName("RITA DE CASSIA dos santos")).toBe("Rita de Cassia dos Santos");
  });
});

describe("monthYearLabel", () => {
  it("mostra mês e ano sem o 'de' e com inicial maiúscula", () => {
    expect(monthYearLabel(new Date(2026, 10, 23))).toBe("Novembro 2026");
    expect(monthYearLabel(new Date(2026, 0, 5))).toBe("Janeiro 2026");
  });
});
