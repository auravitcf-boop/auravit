import { describe, it, expect } from "vitest";
import { buildInstallmentMessage, calculateCreditCharge } from "./payment-fees";
import { brl } from "./format";

const settings = { feeCredit1x: 0, feeCredit2x: 10, feeCredit3x: 12 };

describe("payment-fees", () => {
  it("uma caixa de regra: cobrança = líquido / (1 - taxa)", () => {
    const r = calculateCreditCharge(900, 2, settings);
    expect(r.rate).toBe(10);
    expect(r.charge).toBeCloseTo(1000);
  });

  it("mensagem copiável lista 1x–12x e termina com a pergunta", () => {
    const msg = buildInstallmentMessage(900, settings, brl);
    const lines = msg.split("\n");
    expect(lines).toHaveLength(14); // 12 opções + linha em branco + pergunta
    expect(lines[0]).toBe(`1x de ${brl(900)}`);
    expect(lines[1]).toBe(`2x de ${brl(500)}`); // parcela de R$ 1.000 em 2x
    expect(lines[2]).toBe(`3x de ${brl(900 / (1 - 0.12) / 3)}`);
    expect(lines[13]).toBe("Qual opção de parcelamento fica melhor?");
  });

  it("usa cabeçalho e rodapé personalizados", () => {
    const msg = buildInstallmentMessage(900, settings, brl, { header: "Olá!", footer: "Qual prefere?" });
    const lines = msg.split("\n");
    expect(lines[0]).toBe("Olá!");
    expect(lines[2]).toBe(`1x de ${brl(900)}`);
    expect(lines[lines.length - 1]).toBe("Qual prefere?");
  });

  it("mensagem vazia quando o valor é inválido", () => {
    expect(buildInstallmentMessage(-1, settings, brl)).toBe("");
  });
});
