import { describe, it, expect } from "vitest";
import { missingOrderLinkFields } from "./order-link-validation";

const full = { name: "Ana Souza", whatsapp: "(22) 99999-0000", cep: "28000-000", street: "Rua A", number: "10", neighborhood: "Centro", city: "Campos", state: "RJ" };

describe("missingOrderLinkFields", () => {
  it("aceita dados completos", () => expect(missingOrderLinkFields(full)).toEqual([]));
  it("exige endereço quando vazio", () => {
    expect(missingOrderLinkFields({ ...full, cep: "", street: "", number: "", neighborhood: "", city: "", state: "" }))
      .toEqual(["CEP", "Rua", "Número", "Bairro", "Cidade", "Estado"]);
  });
  it("exige WhatsApp com DDD", () => expect(missingOrderLinkFields({ ...full, whatsapp: "9999-0000" })).toEqual(["WhatsApp com DDD"]));
});
