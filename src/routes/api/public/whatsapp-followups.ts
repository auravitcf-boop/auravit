import { createFileRoute } from "@tanstack/react-router";

/** External trigger for the daily follow-up run, verified by the WhatsApp hook token. */
export const Route = createFileRoute("/api/public/whatsapp-followups")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: s } = await supabaseAdmin.from("whatsapp_settings").select("hook_token").eq("id", 1).single();
        const token = request.headers.get("x-hook-token");
        if (!s || !token || token !== s.hook_token) return new Response(null, { status: 401 });
        // Conferência automática dos Pix aguardando (a cada minuto).
        if (new URL(request.url).searchParams.get("tipo") === "pix") {
          const { conferirPixPendentes } = await import("@/lib/tracking.functions");
          return Response.json(await conferirPixPendentes());
        }
        if (new URL(request.url).searchParams.get("tipo") === "rastreio") {
          const { runTrackingUpdates } = await import("@/lib/whatsapp.server");
          return Response.json(await runTrackingUpdates(supabaseAdmin));
        }
        const { runFollowupsOncePerDay } = await import("@/lib/whatsapp-followups.server");
        return Response.json((await runFollowupsOncePerDay(supabaseAdmin)) ?? { skipped: true });
      },
    },
  },
});
