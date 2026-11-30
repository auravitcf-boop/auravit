import { createFileRoute } from "@tanstack/react-router";

// Página de teste antiga desativada: o endereço responde "não encontrado".
// (O editor do Lovable não apaga arquivos; apagar este arquivo quando sair do Lovable.)
export const Route = createFileRoute("/api/public/test-route")({
  server: {
    handlers: {
      GET: () => new Response("Not found", { status: 404 }),
    },
  },
});
