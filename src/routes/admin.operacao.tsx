import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const OperationTab = lazy(() => import("@/components/admin/OperationTab").then((m) => ({ default: m.OperationTab })));

export const Route = createFileRoute("/admin/operacao")({
  loader: async () => {
    await import("@/components/admin/OperationTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <OperationTab />
    </Suspense>
  );
}
