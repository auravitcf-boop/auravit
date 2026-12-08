import { useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { useAuth } from "@/hooks/useAuth";
import { isPublicPath } from "@/utils/public-access";

/**
 * Enquanto a sessão é lida (e no servidor), a tela de entrada já vem pronta no HTML.
 * Quem já está logado não a vê: o script SESSION_HINT_SCRIPT marca <html data-session>
 * e o CSS `.ssr-auth` a deixa invisível até a sessão ser confirmada.
 * A checagem de admin não segura mais a tela (cada página que precisa dela espera sozinha).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { session, sessionReady } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isPublic = isPublicPath(pathname);

  if (isPublic) return <>{children}</>;
  if (sessionReady && session) return <>{children}</>;

  return (
    <div className={sessionReady ? undefined : "ssr-auth page-aurora min-h-screen"}>
      <AuthScreen redirectOnLogin={false} admin={pathname.startsWith("/admin")} />
    </div>
  );
}
