/** Regras de validação e mensagens de erro compartilhadas pela loja e pelo painel. */

/** Mesma regra de e-mail no cadastro, no checkout e no painel. */
const EMAIL_RE = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9-]*\.)+[A-Z]{2,}$/i;

export function isValidEmail(email: string): boolean {
  const e = email.trim();
  return e.length <= 255 && EMAIL_RE.test(e);
}

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

export function isValidUF(uf: string): boolean {
  return (UFS as readonly string[]).includes(uf.trim().toUpperCase());
}

/** Senha mínima exigida pelo login (o servidor recusa menos que isso). */
export const MIN_PASSWORD = 6;

/**
 * Traduz um erro do servidor/banco para uma frase clara em português.
 * O detalhe técnico vai só para o console; a pessoa vê `fallback` quando não há tradução.
 */
export function friendlyError(err: unknown, fallback = "Não foi possível concluir. Tente de novo."): string {
  const raw =
    typeof err === "string"
      ? err
      : err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message ?? "")
        : "";
  if (raw) console.error(raw);
  const m = raw.toLowerCase();
  if (!m) return fallback;
  if (m.includes("failed to fetch") || m.includes("networkerror") || m.includes("network request failed") || m.includes("load failed"))
    return "Sem conexão com a internet. Confira a rede e tente de novo.";
  if (m.includes("duplicate key") || m.includes("already exists") || m.includes("unique constraint"))
    return "Já existe um cadastro com esses dados.";
  if (m.includes("violates foreign key") || m.includes("still referenced"))
    return "Não dá para excluir: este item está ligado a pedidos ou outros cadastros.";
  if (m.includes("row-level security") || m.includes("permission denied") || m.includes("not authorized") || m.includes("jwt"))
    return "Sua sessão não tem permissão para isso. Entre de novo e tente outra vez.";
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("user already registered")) return "Este e-mail já tem cadastro. Faça login.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (m.includes("password should be at least") || m.includes("weak password") || m.includes("weak_password"))
    return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres, misturando letras e números.`;
  if (m.includes("rate limit") || m.includes("too many requests") || m.includes("security purposes"))
    return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
  if (m.includes("unable to validate email") || m.includes("invalid email")) return "E-mail inválido.";
  if (m.includes("timeout") || m.includes("timed out")) return "O servidor demorou para responder. Tente de novo.";
  // Mensagens que já vêm em português (regras do próprio banco, ex.: cupom) seguem como estão.
  if (/[ãõçáéíóúâêô]/i.test(raw) || /\b(não|pedido|cupom|produto|cliente|estoque)\b/i.test(raw)) return raw;
  return fallback;
}
