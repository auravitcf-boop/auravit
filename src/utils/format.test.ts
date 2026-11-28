import { describe, it, expect } from "vitest";
import { formatPersonName, monthYearLabel, fullDeliveryAddress, isValidCPF } from "./format";

describe("validação de CPF usada no checkout", () => {
  it("não aceita CPF vazio", () => {
    expect(isValidCPF("")).toBe(false);
    expect(isValidCPF("   ")).toBe(false);
  });
  it("aceita CPF completo com dígitos verificadores válidos", () => {
    expect(isValidCPF("529.982.247-25")).toBe(true);
  });
});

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

describe("fullDeliveryAddress", () => {
  it("monta o endereço completo em uma linha", () => {
    expect(
      fullDeliveryAddress({
        deliveryStreet: "Rod. Amaral Peixoto",
        deliveryNumber: "6701",
        deliveryComplement: "Fundos",
        deliveryNeighborhood: "Samburá",
        deliveryCity: "Cabo Frio",
        deliveryState: "RJ",
        deliveryCep: "28922-100",
      }),
    ).toBe("Rod. Amaral Peixoto, 6701 · Fundos · Samburá, Cabo Frio - RJ · CEP 28922-100");
  });

  it("inclui a referência quando há", () => {
    expect(
      fullDeliveryAddress({
        deliveryStreet: "Rua A",
        deliveryNumber: "10",
        deliveryCity: "Cabo Frio",
        deliveryState: "RJ",
        deliveryReference: "Portão azul",
      }),
    ).toBe("Rua A, 10 · Cabo Frio - RJ · Ref.: Portão azul");
  });

  it("retorna null quando não há endereço", () => {
    expect(fullDeliveryAddress({})).toBeNull();
    expect(fullDeliveryAddress({ deliveryStreet: "  " })).toBeNull();
  });

  it("remove espaços sobrando dos campos do cadastro", () => {
    expect(
      fullDeliveryAddress({
        deliveryStreet: "Rod. Amaral Peixoto",
        deliveryNumber: "6701",
        deliveryNeighborhood: "Samburá ",
        deliveryCity: "Cabo Frio",
        deliveryState: "RJ",
      }),
    ).toBe("Rod. Amaral Peixoto, 6701 · Samburá, Cabo Frio - RJ");
  });
});

import { maskPhone as _mp } from "./format";
describe("maskPhone com código do país", () => {
  it("remove o 55 do início", () => {
    expect(_mp("5522992000025")).toBe("(22) 99200-0025");
    expect(_mp("+55 22 2920-0025")).toBe("(22) 2920-0025");
    expect(_mp("22992000025")).toBe("(22) 99200-0025");
  });
});

import { waLink } from "./format";
describe("link do WhatsApp da pílula de telefone", () => {
  it("abre a conversa sem mensagem preenchida", () => {
    const href = waLink("(22) 97401-5824");
    expect(href).toBe("https://wa.me/5522974015824");
    expect(href).not.toContain("?text=");
  });
  it("só anexa texto quando uma mensagem é passada de propósito", () => {
    expect(waLink("(22) 97401-5824", "Olá")?.startsWith("https://wa.me/5522974015824?text=")).toBe(true);
  });
});
