import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  generateResetCode,
  identityMatches,
  isResetCodeUsable,
  normalizeResetCode,
  RESET_CODE_TTL_MINUTES,
  RESET_GENERIC_ERROR,
} from "@/utils/password-reset";

async function hashCode(userId: string, code: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${userId}:${code}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Gera um código novo para a conta do cliente e cancela os anteriores. O chamador já confirmou que é admin. */
export async function issueResetCode(clientId: string, adminId: string) {
  const { data: client } = await supabaseAdmin
    .from("clients")
    .select("user_id")
    .eq("id", clientId)
    .maybeSingle();
  const userId = client?.user_id;
  if (!userId) throw new Error("Este cliente ainda não tem conta na loja.");

  const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  if ((roles ?? []).some((r) => r.role === "admin"))
    throw new Error("Contas da equipe não usam código de acesso.");

  const { data: profile } = await supabaseAdmin.from("profiles").select("email").eq("id", userId).maybeSingle();
  if (!profile?.email) throw new Error("Não encontramos o e-mail de acesso desta conta.");

  const code = generateResetCode((n) => crypto.getRandomValues(new Uint8Array(n)));
  const now = Date.now();
  const expiresAt = new Date(now + RESET_CODE_TTL_MINUTES * 60_000).toISOString();

  await supabaseAdmin
    .from("password_reset_codes")
    .update({ used_at: new Date(now).toISOString() })
    .eq("user_id", userId)
    .is("used_at", null);

  const { error } = await supabaseAdmin.from("password_reset_codes").insert({
    user_id: userId,
    code_hash: await hashCode(userId, code),
    expires_at: expiresAt,
    created_by: adminId,
  });
  if (error) {
    console.error("[password-reset] insert failed", error.message);
    throw new Error("Não foi possível gerar o código. Tente de novo.");
  }

  return { code, expiresAt, email: profile.email };
}

export type ResetResult = { ok: true } | { ok: false; error: string };
const denied: ResetResult = { ok: false, error: RESET_GENERIC_ERROR };

/** Troca a senha quando e-mail, código e CPF/telefone conferem. Cada tentativa consome uma das cinco. */
export async function resetPassword(input: {
  email: string;
  code: string;
  identity: string;
  password: string;
}): Promise<ResetResult> {
  const email = input.email.trim().toLowerCase();
  const { data: profile } = await supabaseAdmin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!profile) return denied;
  const userId = profile.id;

  const { data: row } = await supabaseAdmin
    .from("password_reset_codes")
    .select("id, code_hash, expires_at, used_at, failed_attempts")
    .eq("user_id", userId)
    .is("used_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!row) return denied;

  const usable = isResetCodeUsable(
    { expiresAt: Date.parse(row.expires_at), usedAt: null, failedAttempts: row.failed_attempts },
    Date.now(),
  );
  if (!usable) return denied;

  // Reserva a tentativa antes de conferir: pedidos simultâneos não testam mais palpites que o limite.
  const { data: claimed } = await supabaseAdmin
    .from("password_reset_codes")
    .update({ failed_attempts: row.failed_attempts + 1 })
    .eq("id", row.id)
    .eq("failed_attempts", row.failed_attempts)
    .is("used_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) return denied;

  const { data: client } = await supabaseAdmin
    .from("clients")
    .select("cpf, whatsapp")
    .eq("user_id", userId)
    .maybeSingle();
  const codeOk = (await hashCode(userId, normalizeResetCode(input.code))) === row.code_hash;
  if (!codeOk || !client || !identityMatches(input.identity, client)) return denied;

  const { data: used } = await supabaseAdmin
    .from("password_reset_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("used_at", null)
    .select("id")
    .maybeSingle();
  if (!used) return denied;

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password: input.password });
  if (error) {
    console.error("[password-reset] password update failed", error.message);
    // A senha foi recusada (fraca ou já exposta): devolve a tentativa para a pessoa escolher outra.
    await supabaseAdmin
      .from("password_reset_codes")
      .update({ used_at: null, failed_attempts: row.failed_attempts })
      .eq("id", row.id);
    return { ok: false, error: "Essa senha não foi aceita. Escolha uma senha diferente e mais forte." };
  }
  return { ok: true };
}
