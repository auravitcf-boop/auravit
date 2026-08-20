import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const ComparatorTab = lazy(() => import("@/components/admin/ComparatorTab").then((m) => ({ default: m.ComparatorTab })));

export const Route = createFileRoute("/admin/comparador")({
  loader: async () => {
    await import("@/components/admin/ComparatorTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <ComparatorTab />
    </Suspense>
  );
}
