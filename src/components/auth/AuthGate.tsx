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
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-white font-sans selection:bg-[#0870C9]/10">
      <div className="flex flex-col items-center text-center max-w-[400px] animate-in fade-in zoom-in-95 duration-700">
        {/* Logo Container */}
        <div className="flex items-center gap-3 mb-10">
          <div className="flex items-center justify-center bg-white rounded-full w-[44px] h-[44px] shadow-[0_4px_12px_rgba(0,0,0,0.05)] border border-[#f1f5f9] overflow-hidden p-2">
            <Logo size={28} tagline={false} className="!gap-0 !p-0" />
          </div>
          <span className="text-[20px] font-bold text-[#0f172a] tracking-tight">Auravit</span>
        </div>

        {/* Title */}
        <h1 className="text-[24px] font-bold text-[#1e293b] tracking-tight mb-4">
          Área Exclusiva
        </h1>

        {/* Description */}
        <p className="text-[14px] leading-relaxed text-[#64748b] font-medium mb-10 px-4">
          Crie sua conta para acessar o catálogo e fazer pedidos.
        </p>

        {/* Action Button */}
        <Link 
          to="/auth" 
          className="inline-flex items-center justify-center h-[46px] px-8 rounded-[8px] bg-[#0870C9] text-white font-bold text-[14px] hover:bg-[#065da8] active:scale-[0.98] transition-all duration-200 shadow-[0_8px_20px_rgba(8,112,201,0.2)]"
        >
          Entrar / Criar Conta
        </Link>
      </div>
    </div>
  );
}
