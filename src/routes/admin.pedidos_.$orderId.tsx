import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const OrdersTab = lazy(() => import("@/components/admin/OrdersTab").then((m) => ({ default: m.OrdersTab })));

export const Route = createFileRoute("/admin/pedidos_/$orderId")({
  head: () => ({ meta: [
    { title: "Detalhes do pedido · Auravit" },
    { name: "description", content: "Confira os itens, entrega e pagamento de um pedido Auravit." },
    { property: "og:title", content: "Detalhes do pedido · Auravit" },
    { property: "og:description", content: "Confira os itens, entrega e pagamento de um pedido Auravit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Page,
});

function Page() {
  const { orderId } = Route.useParams();
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <OrdersTab selectedId={orderId} />
    </Suspense>
  );
}
