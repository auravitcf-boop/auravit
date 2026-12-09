import { describe, it, expect } from "vitest";
import { formatPersonName, shortPersonName } from "./format";
describe("formatPersonName", () => {
  it("tudo maiúsculo", () => expect(formatPersonName("JOÃO DE SILVA")).toBe("João de Silva"));
  it("tudo minúsculo", () => expect(formatPersonName("maria de antonio")).toBe("Maria de Antonio"));
  it("ligações", () => expect(formatPersonName("ANA DOS SANTOS E SILVA")).toBe("Ana dos Santos e Silva"));
  it("espaços", () => expect(formatPersonName("  valéria   almeida ")).toBe("Valéria Almeida"));
});

describe("shortPersonName", () => {
  it("mostra somente o primeiro e o segundo nome sem alterar o nome original", () => {
    const fullName = "Tatiane Martins Berbert";
    expect(shortPersonName(fullName)).toBe("Tatiane Martins");
    expect(fullName).toBe("Tatiane Martins Berbert");
    expect(shortPersonName("Sinailde Conceição Almeida")).toBe("Sinailde Conceição");
  });
  it("aceita um nome só, espaços extras e nome vazio", () => {
    expect(shortPersonName("Ana")).toBe("Ana");
    expect(shortPersonName("  Ana   Maria Silva  ")).toBe("Ana Maria");
    expect(shortPersonName("   ")).toBe("");
  });
});
