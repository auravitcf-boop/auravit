import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { digitsOnly } from "@/utils/format";

const loginSchema = z.object({
  phone: z.string().trim().min(10, "Telefone inválido").max(20, "Telefone inválido"),
});

/**
 * Valida se o telefone pertence a um entregador ativo e garante que exista
 * um acesso interno correspondente. Nenhum dado de outros entregadores é
 * exposto: retorna apenas o e-mail interno para o login do próprio usuário.
 */
export const loginDeliverer = createServerFn({ method: "POST" })
  .inputValidator((data) => loginSchema.parse(data))
  .handler(async ({ data }) => {
    const phone = digitsOnly(data.phone);
    if (phone.length < 10 || phone.length > 15) {
      throw new Error("Não foi possível validar o acesso.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: deliverer, error: dError } = await supabaseAdmin
      .from("deliverers")
      .select("id, name, active, user_id")
      .eq("phone", phone)
      .maybeSingle();

    // Mensagem genérica: não revela se o telefone existe no cadastro.
    if (dError || !deliverer || !deliverer.active) {
      throw new Error("Não foi possível validar o acesso.");
    }

    const email = `${phone}@auravit.internal`;

    if (!deliverer.user_id) {
      const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: phone,
        email_confirm: true,
        user_metadata: { name: deliverer.name, whatsapp: phone, role: "deliverer" },
      });

      if (createError && !createError.message.toLowerCase().includes("already")) {
        throw new Error("Não foi possível validar o acesso.");
      }

      if (created?.user?.id) {
        await supabaseAdmin
          .from("deliverers")
          .update({ user_id: created.user.id })
          .eq("id", deliverer.id);
      }
    }

    return { email };
  });
