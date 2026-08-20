import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const OrdersTab = lazy(() => import("@/components/admin/OrdersTab").then((m) => ({ default: m.OrdersTab })));

export const Route = createFileRoute("/admin/pedidos")({
  loader: async () => {
    await import("@/components/admin/OrdersTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <OrdersTab />
    </Suspense>
  );
}
