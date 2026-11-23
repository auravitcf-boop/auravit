import { describe, expect, it } from "vitest";
import { HISTORY_MESSAGE_LABEL, historyOrigin } from "./order-history";
describe("Resultados reais do histórico", () => {
  it("não apresenta mensagem na fila como enviada", () => {
    expect(HISTORY_MESSAGE_LABEL.queued).toBe("Na fila");
    expect(HISTORY_MESSAGE_LABEL.sent).toBe("Enviada");
  });
  it("não inventa origem ausente", () => {
    expect(historyOrigin("unknown")).toBe("Origem não registrada");
  });
});