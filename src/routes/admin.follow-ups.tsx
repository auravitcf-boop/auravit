import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { RefreshCw } from "lucide-react";

const FollowUpsTab = lazy(() => import("@/components/admin/FollowUpsTab").then((m) => ({ default: m.FollowUpsTab })));

export const Route = createFileRoute("/admin/follow-ups")({
  loader: async () => {
    await import("@/components/admin/FollowUpsTab");
  },
  component: Page,
});

function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" /></div>}>
      <FollowUpsTab />
    </Suspense>
  );
}
