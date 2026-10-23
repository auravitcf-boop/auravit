import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  order_nsu: z.string().uuid(),
  transaction_nsu: z.string().max(200).optional(),
  invoice_slug: z.string().max(200).optional(),
  receipt_url: z.string().max(500).optional(),
});

export const Route = createFileRoute("/api/public/infinitepay/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("invalid", { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { verifyAndMarkPaid } = await import("@/lib/infinitepay.server");
        try {
          // Pagamento é confirmado consultando a InfinitePay, não pelo corpo recebido.
          const ok = await verifyAndMarkPaid(supabaseAdmin, {
            order_nsu: parsed.data.order_nsu,
            transaction_nsu: parsed.data.transaction_nsu,
            slug: parsed.data.invoice_slug,
            receipt_url: parsed.data.receipt_url,
          });
          return new Response(ok ? "ok" : "not paid", { status: ok ? 200 : 400 });
        } catch {
          return new Response("error", { status: 400 });
        }
      },
    },
  },
});
