import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { AuthCard, AuthHeader, AuthLegal, AuthPromo, AuthShell } from "@/components/auth/AuthCard";
import heroGirlStanding from "@/assets/hero-girl-standing.png";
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

  return (
    <AuthShell wide>
      <AuthCard aside={<AuthPromo girlSrc={heroGirlStanding} className="hidden lg:flex" />}>
        <img
          src={heroGirlStanding}
          alt=""
          width={857}
          height={1184}
          className="mx-auto mb-2 h-40 w-auto object-contain drop-shadow-xl lg:hidden"
        />
        <AuthHeader
          title="Crie sua conta para acessar"
          subtitle="Para explorar o catálogo, favoritar produtos e enviar pedidos, é preciso ter uma conta Auravit. Leva menos de 1 minuto."
        />

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            className="brand-cta inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-7 text-[15px] font-bold sm:w-auto"
          >
            <UserPlus className="h-4 w-4" />
            Criar conta
          </Link>
          <Link
            to="/auth"
            search={{ mode: "login" }}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-card px-7 text-[15px] font-semibold text-foreground transition-all hover:border-primary/50 hover:bg-[#f2f7fc] active:scale-[0.99] sm:w-auto"
          >
            <LogIn className="h-4 w-4 text-primary" />
            Já tenho conta
          </Link>

        </div>

        <AuthLegal>
          Ao criar sua conta você concorda com o tratamento dos seus dados conforme a{" "}
          <span className="font-semibold text-primary">LGPD</span>.
        </AuthLegal>
      </AuthCard>
    </AuthShell>
  );
}
