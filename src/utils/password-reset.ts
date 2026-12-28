/** Regras do código de acesso (troca de senha sem e-mail), sem dependências: usadas no servidor e nos testes. */

export const RESET_CODE_LENGTH = 6;
export const RESET_CODE_TTL_MINUTES = 30;
export const RESET_MAX_ATTEMPTS = 5;
/** Mesma frase para qualquer falha, para não revelar se o e-mail tem conta ou qual dado está errado. */
export const RESET_GENERIC_ERROR = "Dados não conferem. Confira as informações ou peça um novo código.";

/** Sem 0/O e 1/I/L, que se confundem ao digitar; 31 símbolos. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Gera o código a partir de bytes aleatórios, descartando valores que causariam viés. */
export function generateResetCode(randomBytes: (n: number) => Uint8Array): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = "";
  while (out.length < RESET_CODE_LENGTH) {
    for (const b of randomBytes(RESET_CODE_LENGTH * 2)) {
      if (b >= limit) continue;
      out += ALPHABET[b % ALPHABET.length] ?? "";
      if (out.length === RESET_CODE_LENGTH) break;
    }
  }
  return out;
}

/** Aceita o código com espaços, traços ou minúsculas, como a pessoa costuma digitar. */
export function normalizeResetCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export type ResetCodeState = {
  expiresAt: number;
  usedAt: number | null;
  failedAttempts: number;
};

/** O código ainda pode ser tentado: não usado, dentro da validade e abaixo do limite de erros. */
export function isResetCodeUsable(code: ResetCodeState, now: number): boolean {
  return code.usedAt === null && now < code.expiresAt && code.failedAttempts < RESET_MAX_ATTEMPTS;
}

const digits = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

/** Telefone nacional (DDD + número), sem o 55 do país. */
function nationalPhone(v: string | null | undefined): string {
  const d = digits(v);
  return (d.length === 12 || d.length === 13) && d.startsWith("55") ? d.slice(2) : d;
}

/**
 * Conferência extra de identidade: o CPF do cadastro; o telefone só vale quando o cadastro não tem CPF.
 * O telefone compara DDD e os 8 últimos dígitos, para aceitar números com ou sem o nono dígito.
 */
export function identityMatches(
  input: string,
  record: { cpf?: string | null; whatsapp?: string | null },
): boolean {
  const typed = digits(input);
  const cpf = digits(record.cpf);
  if (cpf.length === 11) return typed === cpf;
  const phone = nationalPhone(record.whatsapp);
  const typedPhone = nationalPhone(input);
  if (phone.length < 10 || typedPhone.length < 10) return false;
  return phone.slice(0, 2) === typedPhone.slice(0, 2) && phone.slice(-8) === typedPhone.slice(-8);
}
