import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const ClientsTab = lazy(() => import("@/components/admin/ClientsTab").then((m) => ({ default: m.ClientsTab })));

export const Route = createFileRoute("/admin/clientes")({
  head: () => ({ meta: [
    { title: "Clientes — Auravit" },
    { name: "description", content: "Gerencie clientes e seus históricos na Auravit." },
    { property: "og:title", content: "Clientes — Auravit" },
    { property: "og:description", content: "Gerencie clientes e seus históricos na Auravit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: async () => {
    await import("@/components/admin/ClientsTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <ClientsTab />
    </Suspense>
  );
}
