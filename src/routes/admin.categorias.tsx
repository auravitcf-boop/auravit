import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const CategoriesTab = lazy(() => import("@/components/admin/CategoriesTab").then((m) => ({ default: m.CategoriesTab })));

export const Route = createFileRoute("/admin/categorias")({
  head: () => ({ meta: [
    { title: "Categorias — Auravit" },
    { name: "description", content: "Organize as categorias do catálogo Auravit." },
    { property: "og:title", content: "Categorias — Auravit" },
    { property: "og:description", content: "Organize as categorias do catálogo Auravit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: async () => {
    await import("@/components/admin/CategoriesTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <CategoriesTab />
    </Suspense>
  );
}
