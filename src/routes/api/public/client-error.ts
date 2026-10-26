import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Schema = z.object({
  kind: z.string().max(40),
  message: z.string().max(500),
  stack: z.string().max(2000).optional().default(""),
  path: z.string().max(200),
  userAgent: z.string().max(300),
  code: z.string().max(12),
});

export const Route = createFileRoute("/api/public/client-error")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const text = await request.text();
        if (text.length > 4000) return new Response(null, { status: 413 });
        let parsed;
        try {
          parsed = Schema.safeParse(JSON.parse(text));
        } catch {
          return new Response(null, { status: 400 });
        }
        if (!parsed.success) return new Response(null, { status: 400 });
        console.error("[client-error]", JSON.stringify(parsed.data));
        return new Response(null, { status: 204 });
      },
    },
  },
});
