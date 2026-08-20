import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const RoutesTab = lazy(() => import("@/components/admin/RoutesTab").then((m) => ({ default: m.RoutesTab })));

export const Route = createFileRoute("/admin/rotas")({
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
