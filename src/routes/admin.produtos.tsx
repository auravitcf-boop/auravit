import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const ProductsTab = lazy(() => import("@/components/admin/ProductsTab").then((m) => ({ default: m.ProductsTab })));

export const Route = createFileRoute("/admin/produtos")({
  head: () => ({ meta: [
    { title: "Produtos — Auravit" },
    { name: "description", content: "Gerencie produtos e estoque Auravit." },
    { property: "og:title", content: "Produtos — Auravit" },
    { property: "og:description", content: "Gerencie produtos e estoque Auravit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: async () => {
    await import("@/components/admin/ProductsTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <ProductsTab />
    </Suspense>
  );
}
