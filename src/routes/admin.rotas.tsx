import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const ExpeditionView = lazy(() =>
  import("@/components/admin/orders/ProductCatalog").then((m) => ({ default: m.ExpeditionView })),
);

export const Route = createFileRoute("/admin/rotas")({
  head: () => ({
    meta: [
      { title: "Expedição — Auravit" },
      { name: "description", content: "Separação, envio e rotas de entrega da Auravit." },
      { property: "og:title", content: "Expedição — Auravit" },
      { property: "og:description", content: "Separação, envio e rotas de entrega da Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: async () => {
    await import("@/components/admin/orders/ProductCatalog");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-[40vh] place-items-center">
          <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" />
        </div>
      }
    >
      <ExpeditionView />
    </Suspense>
  );
}
