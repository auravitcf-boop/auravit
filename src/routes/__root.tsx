import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthGate } from "@/components/auth/AuthGate";
import { AlertProvider } from "@/components/ui/AlertProvider";

const LgpdBanner = lazy(() =>
  import("@/components/lgpd/LgpdBanner").then((m) => ({ default: m.LgpdBanner })),
);


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="glass max-w-md rounded-3xl p-10 text-center">
        <h1 className="font-display text-6xl font-semibold text-foreground">404</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Não encontramos a página que você procurava.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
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
      <div className="glass max-w-md rounded-3xl p-10 text-center">
        <h1 className="font-display text-2xl">Algo deu errado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tente novamente ou retorne à tela inicial.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="rounded-full border border-border bg-white/60 px-5 py-2 text-sm font-medium text-foreground transition hover:bg-white"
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
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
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

  return (
    <QueryClientProvider client={queryClient}>
      <AlertProvider>
        <AuthGate>
          <Outlet />
        </AuthGate>
        <Toaster
          position="top-center"
          offset={16}
          mobileOffset={{ top: 84, left: 12, right: 12 }}
          gap={10}
          expand
          visibleToasts={3}
          toastOptions={{
            duration: 3600,
            unstyled: true,
            classNames: {
              toast:
                "pointer-events-auto relative w-full sm:w-[380px] overflow-hidden rounded-xl border border-white/10 bg-[#0b1220]/95 pl-3 pr-10 py-3 shadow-[0_24px_60px_-20px_rgba(2,6,23,0.7),0_2px_10px_-2px_rgba(2,6,23,0.35)] backdrop-blur-xl flex items-start gap-3 text-white",
              title: "font-display text-[13.5px] font-semibold leading-tight tracking-tight text-white",
              description: "mt-0.5 text-[12px] leading-snug text-white/65",
              icon: "grid h-8 w-8 shrink-0 place-items-center rounded-lg [&>svg]:h-[16px] [&>svg]:w-[16px]",
              closeButton:
                "!absolute !top-2.5 !right-2.5 !left-auto !translate-x-0 !translate-y-0 grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:bg-white/10 hover:text-white",
              success:
                "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-gradient-to-b before:from-emerald-300 before:to-emerald-500 [&_[data-icon]]:bg-emerald-500/15 [&_[data-icon]>svg]:text-emerald-300",
              error:
                "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-gradient-to-b before:from-rose-300 before:to-rose-500 [&_[data-icon]]:bg-rose-500/15 [&_[data-icon]>svg]:text-rose-300",
              info:
                "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-gradient-to-b before:from-sky-300 before:to-sky-500 [&_[data-icon]]:bg-sky-500/15 [&_[data-icon]>svg]:text-sky-300",
              warning:
                "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-gradient-to-b before:from-amber-300 before:to-amber-500 [&_[data-icon]]:bg-amber-500/15 [&_[data-icon]>svg]:text-amber-300",
              default:
                "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-gradient-to-b before:from-brand before:to-primary [&_[data-icon]]:bg-brand/20 [&_[data-icon]>svg]:text-brand",
            },
          }}
          icons={undefined}
          richColors={false}
          closeButton
        />
        <Suspense fallback={null}><LgpdBanner /></Suspense>
      </AlertProvider>
    </QueryClientProvider>
  );
}
