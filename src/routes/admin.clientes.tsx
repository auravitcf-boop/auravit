import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const ClientsTab = lazy(() => import("@/components/admin/ClientsTab").then((m) => ({ default: m.ClientsTab })));

export const Route = createFileRoute("/admin/clientes")({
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
