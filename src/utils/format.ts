export const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const digitsOnly = (v: string) => v.replace(/\D/g, "");

/**
 * Normaliza um telefone brasileiro para o formato aceito pelo wa.me:
 * apenas dígitos, com DDI 55, sem zeros à esquerda, sem espaços ou símbolos.
 * Retorna null quando o número é inválido (menos de 10 dígitos nacionais).
 */
export function waNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = phone.replace(/\D/g, "");
  // Remove zeros à esquerda (ex.: 011 98888-7777, 0055...)
  d = d.replace(/^0+/, "");
  // Se já vem com DDI 55, isola o número nacional
  let national = d.startsWith("55") ? d.slice(2) : d;
  // Alguns cadastros podem ter zero interno após o 55 (ex.: 55011...)
  national = national.replace(/^0+/, "");
  if (national.length < 10 || national.length > 11) return null;
  return `55${national}`;
}

/** Monta um link wa.me válido, com mensagem opcional. Retorna null se inválido. */
export function waLink(phone: string | null | undefined, message?: string): string | null {
  const n = waNumber(phone);
  if (!n) return null;
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}


export function formatDate(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
