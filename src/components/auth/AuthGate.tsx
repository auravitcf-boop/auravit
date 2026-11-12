import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { useAuth } from "@/hooks/useAuth";
import { isPublicPath } from "@/utils/public-access";

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isPublic = isPublicPath(pathname);

  if (isPublic) return <>{children}</>;
  if (loading) return <div className="page-aurora min-h-screen" />;
  if (session) return <>{children}</>;

  return <AuthScreen redirectOnLogin={false} />;
}
