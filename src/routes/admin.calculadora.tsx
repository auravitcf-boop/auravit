import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const FeeCalculatorTab = lazy(() =>
  import("@/components/admin/FeeCalculatorTab").then((m) => ({ default: m.FeeCalculatorTab })),
);

export const Route = createFileRoute("/admin/calculadora")({
  head: () => ({
    meta: [
      { title: "Calculadora de Taxas — Auravit" },
      { name: "description", content: "Calcule o valor a cobrar no cartão de 1x a 12x com as taxas configuradas na Auravit." },
      { property: "og:title", content: "Calculadora de Taxas — Auravit" },
      { property: "og:description", content: "Calcule o valor a cobrar no cartão de 1x a 12x com as taxas configuradas na Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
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
