import { describe, it, expect } from "vitest";
import { formatPersonName } from "./format";
describe("formatPersonName", () => {
  it("tudo maiúsculo", () => expect(formatPersonName("JOÃO DE SILVA")).toBe("João de Silva"));
  it("tudo minúsculo", () => expect(formatPersonName("maria de antonio")).toBe("Maria de Antonio"));
  it("ligações", () => expect(formatPersonName("ANA DOS SANTOS E SILVA")).toBe("Ana dos Santos e Silva"));
  it("espaços", () => expect(formatPersonName("  valéria   almeida ")).toBe("Valéria Almeida"));
});
