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
      throw new Error("Telefone inválido.");
    }

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      const { data: deliverer, error: dError } = await supabaseAdmin
        .from("deliverers")
        .select("id, name, active, user_id")
        .eq("phone", phone)
        .maybeSingle();

      // Mensagem genérica para não revelar existência de telefone
      if (dError || !deliverer || !deliverer.active) {
        throw new Error("Acesso não autorizado ou entregador inativo.");
      }

      const email = `${phone}@auravit.internal`;

      if (!deliverer.user_id) {
        // Tenta buscar se o usuário já existe no auth mas não está vinculado
        const { data: existingUser } = await supabaseAdmin.auth.admin.getUserById(email).catch(() => ({ data: null }));
        
        let userId = (existingUser as any)?.user?.id;

        if (!userId) {
          const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password: phone,
            email_confirm: true,
            user_metadata: { name: deliverer.name, whatsapp: phone, role: "deliverer" },
          });

          if (createError) {
            // Se já existe, tentamos prosseguir
            if (!createError.message.toLowerCase().includes("already")) {
              console.error("Auth Create Error:", createError);
              throw new Error("Erro ao configurar acesso de segurança.");
            }
          }
          userId = created?.user?.id;
        }

        if (userId) {
          await supabaseAdmin
            .from("deliverers")
            .update({ user_id: userId })
            .eq("id", deliverer.id);
        } else {
          // Se ainda não temos userId, o usuário provavelmente já existia, tentamos login direto
          console.warn("User already exists or ID not returned for phone:", phone);
        }
      }

      return { email };
    } catch (e: any) {
      console.error("loginDeliverer critical failure:", e);
      throw new Error(e.message || "Falha na validação de acesso.");
    }
  });
