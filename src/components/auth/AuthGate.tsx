import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { useAuth } from "@/hooks/useAuth";

const PUBLIC_PATHS_PREFIXES = ["/pedido/"];
const PUBLIC_PATHS = new Set<string>(["/auth", "/privacidade", "/rotas"]);

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isPublic = PUBLIC_PATHS.has(pathname) || PUBLIC_PATHS_PREFIXES.some(prefix => pathname.startsWith(prefix));

  if (loading) return <div>Carregando...</div>;
  if (session || isPublic) return <>{children}</>;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center space-y-6">
      <Logo size={48} />
      <h1 className="text-2xl font-bold">Área Exclusiva</h1>
      <p>Crie sua conta para acessar o catálogo e fazer pedidos.</p>
      <div className="flex gap-4">
        <Link to="/auth" className="bg-primary text-primary-foreground px-6 py-2 rounded">Entrar / Criar Conta</Link>
      </div>
    </div>
  );
}
