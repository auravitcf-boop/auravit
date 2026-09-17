import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const RoutesTab = lazy(() => import("@/components/admin/RoutesTab").then((m) => ({ default: m.RoutesTab })));

export const Route = createFileRoute("/admin/rotas")({
  head: () => ({
    meta: [
      { title: "Rotas de Entrega — Auravit" },
      { name: "description", content: "Operação diária e gestão das rotas de entrega da Auravit." },
      { property: "og:title", content: "Rotas de Entrega — Auravit" },
      { property: "og:description", content: "Operação diária e gestão das rotas de entrega da Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: async () => {
    await import("@/components/admin/RoutesTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <RoutesTab />
    </Suspense>
  );
}
