import { digitsOnly } from "@/utils/format";

/**
 * Mesmo WhatsApp em outro cadastro não bloqueia mais a edição de um pedido.
 * Decidimos aqui se o conflito merece aparecer para quem salva.
 *
 * Quando o telefone não foi alterado, o cadastro duplicado já existia antes
 * desta edição (e está listado em Clientes › duplicados), então não avisamos
 * a cada salvamento.
 */
export function clientDuplicateNotice(input: {
  duplicateName?: string | null;
  typedPhone?: string | null;
  storedPhone?: string | null;
}): string | null {
  const name = (input.duplicateName ?? "").trim();
  if (!name) return null;
  const typed = digitsOnly(input.typedPhone ?? "");
  const stored = digitsOnly(input.storedPhone ?? "");
  if (typed && stored && typed.slice(-8) === stored.slice(-8)) return null;
  return `Este WhatsApp também está no cadastro de ${name}. Una os dois em Clientes › duplicados.`;
}
