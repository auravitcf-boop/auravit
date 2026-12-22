import { STORAGE_GUARD_SCRIPT } from "@/lib/storage-fallback";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { errorCode, sendClientError } from "../lib/client-error-beacon";
import { SiteFooter, SiteHeader } from "@/components/brand/Logo";
import { AuthGate } from "@/components/auth/AuthGate";
import { AlertProvider } from "@/components/ui/AlertProvider";
import { useAuth } from "@/hooks/useAuth";
import { useContentShield } from "@/hooks/useContentShield";
import { useCartCount } from "@/hooks/useCart";

/** Fonte Manrope (Google). Carregada sem bloquear a primeira pintura da tela. */
const FONT_CSS_URL = "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap";
// Cria o <link> da fonte fora do React (assim nenhuma navegação o remove ou recria).
const FONT_LOADER_SCRIPT = `(function(){try{if(document.querySelector('link[data-font="manrope"]'))return;var l=document.createElement('link');l.rel='stylesheet';l.href=${JSON.stringify(FONT_CSS_URL)};l.setAttribute('data-font','manrope');document.head.appendChild(l);}catch(e){}})();`;

/**
 * Antes de desenhar a página: se há sessão salva, marca <html data-session> e esconde a
 * tela de entrada que vem do servidor (evita o login "piscar" para quem já está logado).
 */
/** No painel (/admin) o tema escuro entra antes de desenhar a página, sem piscar a tela clara. */
const ADMIN_THEME_SCRIPT = `(function(){try{if(location.pathname.indexOf('/admin')===0){document.documentElement.classList.add('dark');}}catch(e){}})();`;

const SESSION_HINT_SCRIPT = `(function(){try{var d=document.documentElement;for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&/^sb-.+-auth-token$/.test(k)){d.setAttribute('data-session','1');break;}}var s=document.createElement('style');s.textContent='html[data-session] .ssr-auth>*{visibility:hidden}';document.head.appendChild(s);}catch(e){}})();`;

const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));

function NotFoundComponent() {
  const cartCount = useCartCount();
  const [isCartOpen, setIsCartOpen] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans text-foreground">
      <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} />
      <main className="grid flex-1 place-content-center justify-items-center px-5 py-16 text-center">
        <p className="text-[64px] font-extrabold leading-tight tracking-tight text-primary">404</p>
        <h1 className="text-[22px] font-extrabold text-foreground">Não encontramos esta página</h1>
        <p className="mb-5 mt-2 text-sm text-muted-foreground">Confira o endereço ou volte para a loja.</p>
        <Link
          to="/"
          className="inline-flex h-[46px] items-center justify-center rounded-full bg-primary px-6 text-sm font-extrabold text-primary-foreground transition hover:bg-primary/90"
        >
          Voltar à loja
        </Link>
      </main>
      <SiteFooter />
      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

const STALE_RELOAD_KEY = "auravit:stale-reload";

function isStaleChunkError(error: unknown) {
  const msg = String((error as Error)?.message ?? error ?? "");
  return /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch|ChunkLoadError|Unable to preload CSS/i.test(
    msg,
  );
}

function reloadOnce() {
  if (typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem(STALE_RELOAD_KEY)) return false;
    sessionStorage.setItem(STALE_RELOAD_KEY, "1");
  } catch {}
  window.location.reload();
  return true;
}

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    reloadOnce();
  });
  window.addEventListener("error", (event) => {
    sendClientError(event.error ?? event.message, "onerror");
  });
  window.addEventListener("unhandledrejection", (event) => {
    sendClientError(event.reason, "unhandledrejection");
  });
  window.setTimeout(() => {
    try {
      sessionStorage.removeItem(STALE_RELOAD_KEY);
    } catch {}
  }, 10000);
}

async function clearSiteDataAndReload() {
  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      const keys: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && (k.startsWith("auravit:") || k.startsWith("sb-"))) keys.push(k);
      }
      keys.forEach((k) => store.removeItem(k));
    }
  } catch {
    /* storage blocked */
  }
  try {
    if ("caches" in window) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
    }
  } catch {
    /* noop */
  }
  try {
    if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    /* noop */
  }
  window.location.reload();
}

function ErrorComponent({ error }: ErrorComponentProps) {
  console.error(error);
  useRouter();
  useEffect(() => {
    console.error("[root-error]", window.location.pathname, error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    sendClientError(error, "error_boundary");
    if (isStaleChunkError(error)) reloadOnce();
  }, [error]);

  const detail = String((error as Error)?.message ?? error ?? "").slice(0, 160);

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
              try {
                sessionStorage.removeItem(STALE_RELOAD_KEY);
              } catch {}
              window.location.reload();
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
        <button
          type="button"
          onClick={() => {
            void clearSiteDataAndReload();
          }}
          className="mt-3 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Limpar e recarregar
        </button>
        {detail && (
          <p className="mt-5 break-words rounded-lg bg-muted px-3 py-2 text-left font-mono text-[11px] leading-snug text-muted-foreground">
            Detalhe ({errorCode(error)}): {detail}
          </p>
        )}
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
      { name: "theme-color", content: "#0870C9" },
      { name: "format-detection", content: "telephone=no" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // O SVG é branco na aba escura e azul na clara; o PNG fica para navegadores sem suporte.
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon.png?v=2" },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "preconnect", href: import.meta.env.VITE_SUPABASE_URL as string },
      { rel: "dns-prefetch", href: import.meta.env.VITE_SUPABASE_URL as string },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Fonte sem travar a tela: o preload baixa cedo e o script abaixo aplica (veja FONT_LOADER_SCRIPT).
      { rel: "preload", as: "style", href: FONT_CSS_URL },
    ],
    scripts: [
      { children: STORAGE_GUARD_SCRIPT },
      { children: FONT_LOADER_SCRIPT },
      { children: ADMIN_THEME_SCRIPT },
      { children: SESSION_HINT_SCRIPT },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Auravit",
          url: "https://auravit.site/",
          logo: "https://auravit.site/favicon.png",
          slogan: "Produtos originais, do Paraguai à sua porta",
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
    <html lang="pt-BR" suppressHydrationWarning>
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

  // Tema "Vidro Âmbar" em todo o site, exceto /rotas.
  const isDarkTheme = useMemo(() => {
    const path = router.state.location.pathname;
    // Tema escuro "Vidro" só no painel; demais páginas mantêm fundo claro.
    return path.startsWith("/admin");
  }, [router.state.location.pathname, session, loading]);

  // No painel o botão direito continua livre (é a sua ferramenta de trabalho).
  useContentShield(!isDarkTheme);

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
        <Toaster />
      </AlertProvider>
    </QueryClientProvider>
  );
}
