import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/auth/AuthScreen";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { mode?: "login" | "signup" } => ({
    mode: (search.mode as "login" | "signup") || undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — Auravit" },
      { name: "description", content: "Acesse sua conta Auravit para acompanhar pedidos e favoritos." },
      { property: "og:title", content: "Entrar — Auravit" },
      { property: "og:description", content: "Acesse sua conta Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://sunny-loops-hub.lovable.app/auth" }],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode } = Route.useSearch();
  return <AuthScreen initialMode={mode} />;
}
