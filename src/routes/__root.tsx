import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useMemo, type ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthGate } from "@/components/auth/AuthGate";
import { AlertProvider } from "@/components/ui/AlertProvider";
import { useAuth } from "@/hooks/useAuth";



function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="bg-card max-w-md rounded-2xl border border-border p-10 text-center shadow-lg">
        <h1 className="font-display text-6xl font-bold text-foreground tracking-tight">404</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Não encontramos a página que você procurava.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:opacity-90 active:scale-95 shadow-md shadow-primary/20"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="bg-card max-w-md rounded-2xl border border-border p-10 text-center shadow-lg">
        <h1 className="font-display text-2xl font-bold whitespace-pre-line tracking-tight">Algo deu errado</h1>
        <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
          Tente novamente ou retorne à tela inicial.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:opacity-90 active:scale-95 shadow-md shadow-primary/20"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-all hover:bg-accent active:scale-95"
          >
            Início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Auravit — Catálogo premium e pedidos por WhatsApp" },
      {
        name: "description",
        content:
          "Auravit é uma plataforma elegante para apresentar seu catálogo, receber pedidos pelo WhatsApp e gerenciar clientes, produtos e pedidos em um só lugar.",
      },
      { property: "og:title", content: "Auravit — Catálogo premium e pedidos por WhatsApp" },
      {
        property: "og:description",
        content:
          "Catálogo público, carrinho e pedidos pelo WhatsApp, com painel administrativo para clientes, produtos e pedidos.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Auravit" },
      { property: "og:locale", content: "pt_BR" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#0060c0" },
      { name: "format-detection", content: "telephone=no" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "preconnect", href: import.meta.env.VITE_SUPABASE_URL as string },
      { rel: "dns-prefetch", href: import.meta.env.VITE_SUPABASE_URL as string },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700&family=Poppins:wght@400;500&family=JetBrains+Mono:wght@500&display=swap",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Auravit",
          url: "https://sunny-loops-hub.lovable.app/",
          logo: "https://sunny-loops-hub.lovable.app/favicon.ico",
          slogan: "Saúde & Performance",
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const { session, loading } = useAuth();

  // Determine theme based on current route (o gate de login sempre usa tema claro)
  const isDarkTheme = useMemo(() => {
    const path = router.state.location.pathname;
    const isAdminArea = path.startsWith("/admin") || path.startsWith("/rotas");
    if (!isAdminArea) return false;
    if (path.startsWith("/rotas")) return true;
    return Boolean(session) && !loading;
  }, [router.state.location.pathname, session, loading]);

  useEffect(() => {
    if (isDarkTheme) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkTheme]);


  return (
    <QueryClientProvider client={queryClient}>
      <AlertProvider>
        <AuthGate>
          <Outlet />
        </AuthGate>
        {/* Sonner remains present but its calls are intercepted by AlertProvider's useSonnerInterceptor */}
        <Toaster 
          position="top-center"
          className="hidden" // Hiding it visually as we use the central Alert Dialog
        />
      </AlertProvider>
    </QueryClientProvider>
  );
}
