import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Admin: gera o código de acesso de um cliente com conta. O código só é devolvido aqui, uma vez. */
export const createPasswordResetCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ clientId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Sem permissão");
    const { issueResetCode } = await import("./password-reset.server");
    return issueResetCode(data.clientId, context.userId);
  });

/** Público: troca a senha com e-mail + código do admin + CPF/telefone do cadastro. */
export const resetPasswordWithCode = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        email: z.string().trim().min(3).max(255),
        code: z.string().min(1).max(20),
        identity: z.string().min(1).max(30),
        password: z.string().min(6).max(72),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { resetPassword } = await import("./password-reset.server");
    return resetPassword(data);
  });
