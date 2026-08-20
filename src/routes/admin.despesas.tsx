import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const ExpensesTab = lazy(() => import("@/components/admin/ExpensesTab").then((m) => ({ default: m.ExpensesTab })));

export const Route = createFileRoute("/admin/despesas")({
  loader: async () => {
    await import("@/components/admin/ExpensesTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <ExpensesTab />
    </Suspense>
  );
}
