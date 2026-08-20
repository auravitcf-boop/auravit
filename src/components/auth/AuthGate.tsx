import { Link, useRouterState } from "@tanstack/react-router";
import { LogIn, ShieldCheck, UserPlus } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/Logo";
import { useAuth } from "@/hooks/useAuth";

const PUBLIC_PATHS_PREFIXES = ["/pedido/"];
const PUBLIC_PATHS = new Set<string>(["/auth", "/privacidade", "/rotas"]);

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const isPublic = PUBLIC_PATHS.has(pathname) || PUBLIC_PATHS_PREFIXES.some(prefix => pathname.startsWith(prefix));

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="glass rounded-3xl px-6 py-4 text-sm text-muted-foreground">Carregando…</div>
      </div>
    );
  }

  if (session || isPublic) return <>{children}</>;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="glass-strong w-full max-w-md rounded-3xl p-8 text-center animate-fade-in">
        <div className="mb-5 flex flex-col items-center gap-3">
          <Logo size={44} />
          <div className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-primary">
            <ShieldCheck className="h-3 w-3" /> Área exclusiva para clientes
          </div>
        </div>
        <h1 className="font-display text-2xl">Crie sua conta para acessar</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Para explorar o catálogo, favoritar produtos e enviar pedidos, é preciso ter uma conta Auravit.
          Leva menos de 1 minuto.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            to="/auth"
            className="inline-flex items-center justify-center gap-1.5 rounded-full gradient-brand px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-md transition hover:opacity-95"
          >
            <UserPlus className="h-4 w-4" /> Criar conta
          </Link>
          <Link
            to="/auth"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-white/70 px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-white"
          >
            <LogIn className="h-4 w-4" /> Já tenho conta
          </Link>
        </div>
        <p className="mt-5 text-[11px] leading-snug text-muted-foreground">
          Ao criar sua conta você concorda com a nossa{" "}
          <Link to="/privacidade" className="font-medium text-primary hover:underline">
            Política de Privacidade
          </Link>{" "}
          (LGPD).
        </p>
      </div>
    </div>
  );
}
