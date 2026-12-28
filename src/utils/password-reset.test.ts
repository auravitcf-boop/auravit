import { describe, expect, it } from "vitest";
import {
  generateResetCode,
  identityMatches,
  isResetCodeUsable,
  normalizeResetCode,
  RESET_CODE_TTL_MINUTES,
} from "./password-reset";

const NOW = 1_800_000_000_000;
const fresh = { expiresAt: NOW + RESET_CODE_TTL_MINUTES * 60_000, usedAt: null, failedAttempts: 0 };

describe("código de acesso para trocar a senha", () => {
  it("tem 6 caracteres sem letras e números que se confundem", () => {
    const code = generateResetCode((n) => crypto.getRandomValues(new Uint8Array(n)));
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  });

  it("aceita o código digitado com minúsculas, espaços e traço", () => {
    expect(normalizeResetCode(" abc-2 3d ")).toBe("ABC23D");
  });

  it("vale por 30 minutos", () => {
    expect(isResetCodeUsable(fresh, NOW + 29 * 60_000)).toBe(true);
    expect(isResetCodeUsable(fresh, NOW + 30 * 60_000)).toBe(false);
  });

  it("vale para uma única troca", () => {
    expect(isResetCodeUsable({ ...fresh, usedAt: NOW }, NOW + 1)).toBe(false);
  });

  it("é cancelado depois de cinco tentativas erradas", () => {
    expect(isResetCodeUsable({ ...fresh, failedAttempts: 4 }, NOW)).toBe(true);
    expect(isResetCodeUsable({ ...fresh, failedAttempts: 5 }, NOW)).toBe(false);
  });
});

describe("conferência de CPF ou telefone", () => {
  it("exige o CPF quando o cadastro tem CPF, mesmo com o telefone certo", () => {
    const record = { cpf: "123.456.789-09", whatsapp: "22988367127" };
    expect(identityMatches("12345678909", record)).toBe(true);
    expect(identityMatches("(22) 98836-7127", record)).toBe(false);
    expect(identityMatches("12345678900", record)).toBe(false);
  });

  it("aceita o telefone do cadastro quando não há CPF", () => {
    const record = { cpf: "", whatsapp: "5522988367127" };
    expect(identityMatches("(22) 98836-7127", record)).toBe(true);
    expect(identityMatches("2288367127", record)).toBe(true);
    expect(identityMatches("(21) 98836-7127", record)).toBe(false);
    expect(identityMatches("88367127", record)).toBe(false);
  });

  it("recusa quando o cadastro não tem CPF nem telefone", () => {
    expect(identityMatches("", { cpf: null, whatsapp: "" })).toBe(false);
    expect(identityMatches("22988367127", { cpf: null, whatsapp: "" })).toBe(false);
  });
});
