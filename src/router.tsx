import "@/lib/storage-fallback";
import { QueryClient } from "@tanstack/react-query";
import { createRoute, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { Route as PedidoRoute } from "./routes/pedido.$token";
import { Route as RastreioRoute } from "./routes/rastreio";
import { Route as RotasRoute } from "./routes/rotas";
import { preloadOrderByCode } from "@/services/order-links";
import { orderLinkHead, previewImageMeta, previewOrderCode } from "@/utils/format";

// Link curto do pedido: auravit.site/p/K7m2Qx9a (mesma página de /pedido/<token>).
// Fica aqui porque o editor do Lovable não cria arquivos novos em src/routes.
const ShortOrderRoute = createRoute({
  getParentRoute: () => routeTree,
  path: "/p/$code",
  // Prévia do link: cartão azul "Seu pedido está pronto" e título com o número do pedido.
  head: ({ loaderData }) => orderLinkHead((loaderData as { order?: { id: string } | null } | undefined)?.order),
  // Busca o pedido já no servidor: a página chega pronta, sem "Carregando pedido…".
  loader: ({ params }) => preloadOrderByCode((params as { code: string }).code),
  // Mesmo componente (já separado em pedaço próprio) da rota /pedido/$token.
  component: PedidoRoute.options.component,
});
// Rastreio curto: auravit.site/r/AV876C6B (mesma página de /rastreio?pedido=AV876C6B).
const ShortTrackRoute = createRoute({
  getParentRoute: () => routeTree,
  path: "/r/$code",
  head: ({ params }) => {
    const code = previewOrderCode((params as { code?: string }).code);
    const title = code ? `Rastrear pedido ${code} · Auravit` : "Rastrear pedido · Auravit";
    const description = "Veja o andamento da entrega do seu pedido.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        ...previewImageMeta("rastreio"),
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
    };
  },
  component: RastreioRoute.options.component,
});
// Pontos de retirada da transportadora: auravit.site/pontos (mesmo componente do rastreio).
const PICKUP_META = "Encontre um ponto perto de você para buscar seu pedido.";
const PickupPointsRoute = createRoute({
  getParentRoute: () => routeTree,
  path: "/pontos",
  head: () => ({
    meta: [
      { title: "Pontos de retirada · Auravit" },
      { name: "description", content: PICKUP_META },
      { property: "og:title", content: "Pontos de retirada · Auravit" },
      { property: "og:description", content: PICKUP_META },
      { property: "og:type", content: "website" },
      ...previewImageMeta("pontos"),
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
      { property: "og:title", content: "Rota de entrega · Auravit" },
      { property: "og:description", content: "Lista de paradas, endereços e botões de entregue." },
      { property: "og:type", content: "website" },
      ...previewImageMeta("entregador"),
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
