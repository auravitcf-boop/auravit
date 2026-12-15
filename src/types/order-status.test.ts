import { describe, expect, it } from "vitest";
import { ORDER_STATUS_LABEL, orderStatusLabel } from "@/types";

describe("orderStatusLabel", () => {
  it('traduz "separating" como "Separando"', () => {
    expect(orderStatusLabel("separating")).toBe("Separando");
  });

  it("traduz todos os status de pedido existentes no banco", () => {
    expect(ORDER_STATUS_LABEL).toEqual({
      pending: "Pendente",
      waiting_client: "Aguardando",
      confirmed: "Confirmado",
      received: "Recebido",
      separating: "Separando",
      delivering: "Motoboy",
      delivered: "Entregue",
      dispatched: "Despachado",
      completed: "Concluído",
      cancelled: "Cancelado",
    });
  });

  it("mantém o valor original quando não existe tradução", () => {
    expect(orderStatusLabel("status_futuro")).toBe("status_futuro");
  });
});
