import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const SettingsTab = lazy(() => import("@/components/admin/SettingsTab").then((m) => ({ default: m.SettingsTab })));

export const Route = createFileRoute("/admin/configuracoes")({
  head: () => ({ meta: [
    { title: "Configurações — Auravit" },
    { name: "description", content: "Configure entregas e opções da loja Auravit." },
    { property: "og:title", content: "Configurações — Auravit" },
    { property: "og:description", content: "Configure entregas e opções da loja Auravit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: async () => {
    await import("@/components/admin/SettingsTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <SettingsTab />
    </Suspense>
  );
}
