import "@/lib/storage-fallback";
import { QueryClient } from "@tanstack/react-query";
import { createRoute, createRouter, lazyRouteComponent } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { preloadOrderByCode } from "@/services/order-links";

// Link curto do pedido: auravit.site/p/K7m2Qx9a (mesma página de /pedido/<token>).
// Fica aqui porque o editor do Lovable não cria arquivos novos em src/routes.
const ORDER_META = "Confira seu pedido, informe os dados de entrega e escolha o pagamento.";
const ShortOrderRoute = createRoute({
  getParentRoute: () => routeTree,
  path: "/p/$code",
  head: () => ({
    meta: [
      { title: "Confirmar pedido — Auravit" },
      { name: "description", content: ORDER_META },
      { property: "og:title", content: "Confirmar pedido — Auravit" },
      { property: "og:description", content: ORDER_META },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  // Busca o pedido já no servidor: a página chega pronta, sem "Carregando pedido…".
  loader: ({ params }) => preloadOrderByCode((params as { code: string }).code),
  component: lazyRouteComponent(() => import("./routes/pedido.$token"), "ShortOrderLink"),
});
if (!(routeTree.children as unknown as Record<string, unknown> | undefined)?.ShortOrderRoute) {
  routeTree.addChildren({ ...(routeTree.children as object), ShortOrderRoute } as never);
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadDelay: 0,
    defaultPreloadStaleTime: 60_000,
    defaultStaleTime: 30_000,
  });

  return router;
};
