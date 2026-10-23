import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const createPaymentLink = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createLinkForOrder } = await import("./infinitepay.server");
    try {
      return { url: await createLinkForOrder(supabaseAdmin, data.orderId), error: null as string | null };
    } catch (e: any) {
      return { url: null as string | null, error: String(e?.message ?? "Falha ao gerar pagamento") };
    }
  });

export const checkPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      order_nsu: z.string().uuid(),
      transaction_nsu: z.string().max(200).optional(),
      slug: z.string().max(200).optional(),
      receipt_url: z.string().url().max(500).optional(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { verifyAndMarkPaid } = await import("./infinitepay.server");
    try {
      return { paid: await verifyAndMarkPaid(supabaseAdmin, data) };
    } catch {
      return { paid: false };
    }
  });
