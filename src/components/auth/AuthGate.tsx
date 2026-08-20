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

  if (loading) return <div className="page-aurora min-h-screen" />;
  if (session || isPublic) return <>{children}</>;

  return (
    <div className="page-aurora flex min-h-screen items-center justify-center p-4">
      <div className="glass-strong flex w-full max-w-[490px] flex-col items-center rounded-[32px] p-8 text-center sm:p-14">
        <Logo size={48} />
        <h1 className="mt-8 font-display text-2xl font-bold tracking-tight text-foreground">Área Exclusiva</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          Crie sua conta para acessar o catálogo e fazer pedidos.
        </p>
        <Link
          to="/auth"
          className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-primary px-8 text-sm font-bold text-primary-foreground shadow-[0_16px_34px_-18px_rgba(8,112,201,0.95)] transition hover:opacity-95 active:scale-[0.98]"
        >
          Entrar / Criar Conta
        </Link>
      </div>
    </div>
  );
}

