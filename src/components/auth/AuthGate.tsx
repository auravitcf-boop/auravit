import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { useAuth } from "@/hooks/useAuth";

const PUBLIC_PATHS_PREFIXES = ["/pedido/"];
const PUBLIC_PATHS = new Set<string>(["/auth", "/rotas"]);

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isPublic = PUBLIC_PATHS.has(pathname) || PUBLIC_PATHS_PREFIXES.some(prefix => pathname.startsWith(prefix));

  if (isPublic) return <>{children}</>;
  if (loading) return <div className="page-aurora min-h-screen" />;
  if (session) return <>{children}</>;

  return <AuthScreen redirectOnLogin={false} />;
}
