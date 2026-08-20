import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const DashboardTab = lazy(() => import("@/components/admin/DashboardTab").then((m) => ({ default: m.DashboardTab })));

export const Route = createFileRoute("/admin/")({
  loader: async () => {
    await import("@/components/admin/DashboardTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <DashboardTab />
    </Suspense>
  );
}
