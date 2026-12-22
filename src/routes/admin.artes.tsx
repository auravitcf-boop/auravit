import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const ArtsTab = lazy(() =>
  import("@/components/admin/ArtsTab").then((m) => ({ default: m.ArtsTab })),
);

export const Route = createFileRoute("/admin/artes")({
  head: () => ({
    meta: [
      { title: "Criar artes — Auravit" },
      { name: "description", content: "Crie as artes dos produtos da Auravit." },
      { property: "og:title", content: "Criar artes — Auravit" },
      { property: "og:description", content: "Crie as artes dos produtos da Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: async () => {
    await import("@/components/admin/ArtsTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <ArtsTab />
    </Suspense>
  );
}
