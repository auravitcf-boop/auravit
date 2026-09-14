import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const FeeCalculatorTab = lazy(() =>
  import("@/components/admin/FeeCalculatorTab").then((m) => ({ default: m.FeeCalculatorTab })),
);

export const Route = createFileRoute("/admin/calculadora")({
  loader: async () => {
    await import("@/components/admin/FeeCalculatorTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <FeeCalculatorTab />
    </Suspense>
  );
}
