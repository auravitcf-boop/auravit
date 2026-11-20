import "@/lib/storage-fallback";
import { QueryClient } from "@tanstack/react-query";
import { createRoute, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { Route as PedidoRoute } from "./routes/pedido.$token";
import { Route as RastreioRoute } from "./routes/rastreio";
import { Route as RotasRoute } from "./routes/rotas";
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
  // Mesmo componente (já separado em pedaço próprio) da rota /pedido/$token.
  component: PedidoRoute.options.component,
});
// Rastreio curto: auravit.site/r/AV876C6B (mesma página de /rastreio?pedido=AV876C6B).
const ShortTrackRoute = createRoute({
  getParentRoute: () => routeTree,
  path: "/r/$code",
  head: () => ({
    meta: [
      { title: "Rastrear pedido | Auravit" },
      { name: "description", content: "Acompanhe a entrega do seu pedido Auravit pelo número do pedido." },
      { property: "og:title", content: "Rastrear pedido | Auravit" },
      { property: "og:description", content: "Acompanhe a entrega do seu pedido Auravit pelo número do pedido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RastreioRoute.options.component,
});
// Pontos de retirada da transportadora: auravit.site/pontos (mesmo componente do rastreio).
const PICKUP_META = "Encontre um ponto de retirada perto de você para buscar seu pedido Auravit.";
const PickupPointsRoute = createRoute({
  getParentRoute: () => routeTree,
  path: "/pontos",
  head: () => ({
    meta: [
      { title: "Pontos de retirada | Auravit" },
      { name: "description", content: PICKUP_META },
      { property: "og:title", content: "Pontos de retirada | Auravit" },
      { property: "og:description", content: PICKUP_META },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RastreioRoute.options.component,
});
// Rota do entregador curta: auravit.site/e/K7m2Qx9a (mesma página de /rotas?id=…&token=…).
const ShortDeliveryRoute = createRoute({
  getParentRoute: () => routeTree,
  path: "/e/$code",
  head: () => ({
    meta: [
      { title: "Minhas rotas de entrega | Auravit" },
      { name: "description", content: "Área do entregador Auravit." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Minhas rotas — Auravit" },
      { property: "og:description", content: "Área do entregador Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RotasRoute.options.component,
});
if (!(routeTree.children as unknown as Record<string, unknown> | undefined)?.ShortOrderRoute) {
  routeTree.addChildren({
    ...(routeTree.children as object),
    ShortOrderRoute,
    ShortTrackRoute,
    PickupPointsRoute,
    ShortDeliveryRoute,
  } as never);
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
