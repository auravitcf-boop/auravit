import { describe, expect, it } from "vitest";
import {
  expeditionStage,
  isRouteCandidate,
  labelText,
  matchesDelivery,
  orderAddress,
  pickList,
  pickSignature,
  repeatedCodes,
} from "./delivery-kind";

describe("delivery kind", () => {
  it("pedido de transportadora nunca entra em rota de motoboy", () => {
    expect(isRouteCandidate({ status: "confirmed", deliveryType: "standard" })).toBe(false);
  });
  it("motoboy e sem tipo definido podem entrar na rota", () => {
    expect(isRouteCandidate({ status: "confirmed", deliveryType: "motoboy" })).toBe(true);
    expect(isRouteCandidate({ status: "delivering", deliveryType: null })).toBe(true);
  });
  it("filtro separa motoboy e transportadora", () => {
    expect(matchesDelivery({ status: "confirmed", deliveryType: "motoboy" }, "standard")).toBe(false);
    expect(matchesDelivery({ status: "confirmed", deliveryType: "standard" }, "standard")).toBe(true);
    expect(matchesDelivery({ status: "confirmed", deliveryType: null }, "all")).toBe(true);
  });
});

describe("expedição", () => {
  const box = { productId: "p1", name: "Produto exemplo · Caixa", quantity: 1, variant: "box" as const };
  const amp = { productId: "p1", name: "Produto exemplo · Ampola", quantity: 2, variant: "unit" as const };
  const base = { status: "confirmed", deliveryType: "standard", items: [box, amp] };
  it("pedido confirmado e não separado vai para Separar", () => {
    expect(expeditionStage(base, false)).toBe("pick");
    expect(expeditionStage({ ...base, status: "pending" }, false)).toBe(null);
    expect(expeditionStage({ ...base, status: "cancelled" }, false)).toBe(null);
    expect(expeditionStage({ ...base, items: [] }, false)).toBe(null);
  });
  it("separado segue pelo tipo de entrega", () => {
    const pickedItems = pickSignature(base.items);
    expect(expeditionStage({ ...base, pickedItems }, false)).toBe("carrier");
    expect(expeditionStage({ ...base, pickedItems, deliveryType: "motoboy" }, false)).toBe("motoboy");
    expect(expeditionStage({ ...base, pickedItems, deliveryType: null }, false)).toBe("motoboy");
    expect(expeditionStage({ ...base, pickedItems, deliveryType: "motoboy" }, true)).toBe("route");
  });
  it("mudou item, volta para Separar; ordem e linhas repetidas não importam", () => {
    const pickedItems = pickSignature(base.items);
    expect(expeditionStage({ ...base, pickedItems, items: [amp, box] }, false)).toBe("carrier");
    expect(expeditionStage({ ...base, pickedItems, items: [box, { ...amp, quantity: 3 }] }, false)).toBe("pick");
    expect(
      pickSignature([
        { ...amp, quantity: 1 },
        { ...amp, quantity: 1 },
      ]),
    ).toBe(pickSignature([amp]));
  });
  it("lista de separação soma por produto e formato", () => {
    const l = pickList([{ items: [box, amp] }, { items: [box] }]);
    expect(l.map((x) => [x.name, x.kind, x.quantity])).toEqual([
      ["Produto exemplo", "Ampola", 2],
      ["Produto exemplo", "Caixa", 2],
    ]);
  });
  it("rastreio repetido é achado sem ligar para maiúsculas", () => {
    expect([...repeatedCodes(["br1", " BR1 ", "", "", "BR2"])]).toEqual(["BR1"]);
  });
  it("endereço do pedido vem antes da ficha", () => {
    const c = { street: "Rua da ficha", number: "9", city: "Niterói" };
    expect(orderAddress({ deliveryStreet: "Rua do pedido", deliveryNumber: "1" }, c)).toContain("Rua do pedido, 1");
    expect(orderAddress({ notes: "Endereço: Rua da nota" }, c)).toBe("Rua da nota");
    expect(orderAddress({}, c)).toContain("Rua da ficha, 9");
  });
  it("etiqueta usa o ponto de retirada quando existe", () => {
    const o = {
      clientName: "Maria Exemplo",
      clientPhone: "21999990000",
      deliveryStreet: "Rua Exemplo",
      deliveryNumber: "100",
      deliveryCity: "Niterói",
      deliveryState: "RJ",
      deliveryCep: "24000000",
    };
    expect(labelText(o)).toBe("Maria Exemplo\n(21) 99999-0000\nRua Exemplo, 100\nNiterói - RJ\nCEP 24000-000");
    const p = labelText({ ...o, pickupPoint: { nome: "Ponto", endereco: "Av. Exemplo, 2", cep: "24000001" } });
    expect(p).toContain("Ponto\nAv. Exemplo, 2\nCEP 24000-001");
    expect(p).not.toContain("Rua Exemplo");
  });
});
