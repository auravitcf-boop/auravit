import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const OrdersTab = lazy(() => import("@/components/admin/OrdersTab").then((m) => ({ default: m.OrdersTab })));

export const Route = createFileRoute("/admin/pedidos")({
  head: () => ({ meta: [
    { title: "Pedidos — Auravit" },
    { name: "description", content: "Gerencie pedidos, entregas e pagamentos Auravit." },
    { property: "og:title", content: "Pedidos — Auravit" },
    { property: "og:description", content: "Gerencie pedidos, entregas e pagamentos Auravit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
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
