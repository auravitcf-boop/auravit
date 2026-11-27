import { describe, expect, it } from "vitest";
import { clientDuplicateNotice } from "./client-duplicates";

describe("clientDuplicateNotice", () => {
  it("silencia quando não há outro cadastro com o mesmo WhatsApp", () => {
    expect(clientDuplicateNotice({ typedPhone: "22988455863", storedPhone: "22988455863" })).toBeNull();
  });

  it("não avisa ao salvar pedido sem alterar o telefone (duplicado pré-existente)", () => {
    expect(
      clientDuplicateNotice({
        duplicateName: "Flávia de Oliveira Monsotes",
        typedPhone: "(22) 98845-5863",
        storedPhone: "5522988455863",
      }),
    ).toBeNull();
  });

  it("avisa quando o telefone digitado pertence a outro cadastro", () => {
    const msg = clientDuplicateNotice({
      duplicateName: "Flávia de Oliveira Monsotes",
      typedPhone: "2298845-5863",
      storedPhone: "22992865226",
    });
    expect(msg).toContain("Flávia de Oliveira Monsotes");
    expect(msg).toContain("Clientes › duplicados");
  });

  it("avisa quando o pedido ainda não tinha telefone salvo", () => {
    expect(
      clientDuplicateNotice({ duplicateName: "Flavia Monsores", typedPhone: "22988455863", storedPhone: "" }),
    ).toContain("Flavia Monsores");
  });
});
