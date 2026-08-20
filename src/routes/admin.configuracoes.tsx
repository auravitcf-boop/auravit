import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const SettingsTab = lazy(() => import("@/components/admin/SettingsTab").then((m) => ({ default: m.SettingsTab })));

export const Route = createFileRoute("/admin/configuracoes")({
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
