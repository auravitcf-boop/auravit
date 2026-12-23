import { describe, it, expect } from "vitest";
import { normalizeOrderNumber, canHaveTracking, isDeliveredText, parseSpx, trackStage } from "./tracking";

const rec = (t: string, desc: string, city = "", display = 1) => ({
  actual_time: Math.floor(new Date(t).getTime() / 1000),
  buyer_description: desc,
  display_flag: display,
  current_location: { location_name: city, full_address: city ? `BR ${city}` : "" },
});
const spx = {
  data: {
    sls_tracking_info: {
      records: [
        rec(
          "2026-11-12T10:58:00Z",
          "O pedido está em separação no centro logístico, novas atualizações em até 1 dia.",
          "Duque de Caxias - RJ",
        ),
        rec(
          "2026-11-12T06:51:00Z",
          "O pedido chegou ao centro de : Duque de Caxias - RJ e segue para a próxima etapa.",
          "Duque de Caxias - RJ",
        ),
        rec(
          "2026-11-12T03:25:00Z",
          "Parcel is loaded into truck, to leave first mile hub soon",
          "São Pedro da Aldeia - RJ",
          0,
        ),
        rec(
          "2026-11-12T00:50:00Z",
          "Parcel is packed in FM hub and is ready for transit to next station",
          "São Pedro da Aldeia - RJ",
          0,
        ),
        rec(
          "2026-11-11T23:30:00Z",
          "Seu pedido chegou ao centro logístico:São Pedro da Aldeia - RJ",
          "São Pedro da Aldeia - RJ",
        ),
        rec("2026-11-11T22:51:00Z", "Seu pedido foi coletado"),
        rec("2026-11-11T17:22:00Z", "Pedido postado Cabo Frio - RJ", "Cabo Frio - RJ"),
        rec("2026-11-11T17:01:30Z", "O seu pedido está sendo preparado para envio."),
        rec("2026-11-11T17:01:00Z", "SLSTN has been created, sending request to logistic partners", "", 0),
      ],
    },
  },
};

describe("filtro do rastreio", () => {
  const { events } = parseSpx(spx);
  const texts = events.map((e) => e.description);
  it("mostra só os eventos permitidos, do mais novo ao mais antigo", () =>
    expect(texts).toEqual([
      "Seu pedido está sendo organizado para a próxima etapa. Novas atualizações em até 1 dia.",
      "Seu pedido chegou ao centro de distribuição em Duque de Caxias - RJ.",
      "A transportadora recolheu seu pedido e ele segue para o centro logístico.",
      "Seu pedido foi enviado e já está com a transportadora.",
      "O seu pedido está sendo preparado para envio.",
    ]));
  it("nunca mostra São Pedro da Aldeia", () =>
    expect(
      JSON.stringify(events)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
    ).not.toMatch(/Sao Pedro/i));
  it("não mostra a cidade de postagem", () => expect(JSON.stringify(events)).not.toMatch(/Cabo Frio/i));
  it("esconde mensagens internas em inglês", () => expect(texts.join(" ")).not.toMatch(/SLSTN|Parcel/));
});

describe("tracking", () => {
  it("aceita #AV876C6B", () => expect(normalizeOrderNumber("#AV876C6B")).toBe("876C6B"));
  it("aceita minúsculas", () => expect(normalizeOrderNumber("av876c6b")).toBe("876C6B"));
  it("rejeita curto", () => expect(normalizeOrderNumber("AV12")).toBeNull());
  it("motoboy sem rastreio", () => expect(canHaveTracking("motoboy")).toBe(false));
  it("transportadora com rastreio", () => expect(canHaveTracking("standard")).toBe(true));
});

describe("etapas do rastreio", () => {
  const ok = (current: string, status = "dispatched") =>
    trackStage({ kind: "ok", code: "#AV1", current, events: [], eta: null, status });
  it("pendente envio até a transportadora receber", () => {
    expect(trackStage({ kind: "no_tracking", code: "#AV1", status: "confirmed" })).toBe(0);
    expect(ok("O seu pedido está sendo preparado para envio.")).toBe(0);
  });
  it("em trânsito", () => {
    expect(ok("Seu pedido foi enviado e já está com a transportadora.")).toBe(1);
    expect(ok("Seu pedido chegou ao centro de distribuição em Duque de Caxias - RJ.")).toBe(1);
    expect(trackStage({ kind: "unavailable", code: "#AV1", status: "dispatched" })).toBe(1);
  });
  it("saiu para entrega", () => {
    expect(ok("Seu pedido saiu para entrega.")).toBe(2);
    expect(ok("O pedido está em rota de entrega")).toBe(2);
  });
  it("entregue pelo texto ou pelo status do pedido", () => {
    expect(ok("Pedido entregue")).toBe(3);
    expect(ok("Seu pedido saiu para entrega.", "delivered")).toBe(3);
    expect(trackStage({ kind: "unavailable", code: "#AV1", status: "delivered" })).toBe(3);
  });
  it("tentativa sem sucesso não conta como entregue", () => {
    expect(isDeliveredText("O pedido não foi entregue: destinatário ausente")).toBe(false);
    expect(ok("O pedido não foi entregue: destinatário ausente")).toBe(1);
  });
});
