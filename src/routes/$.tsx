import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { ProductPage, productHead } from "@/routes/produto.$id";
import { findProductBySlug, productHref } from "@/utils/product-url";

/**
 * Página do produto no endereço /categoria/subcategoria/nome (ex.: /emagrecimento/tirzepatida/tg-15mg).
 * O produto é achado pelo nome no fim do endereço. Se a categoria mudou, leva para o endereço certo;
 * se não há produto com esse nome, mostra "Não encontramos esta página".
 */
export const Route = createFileRoute("/$")({
  loader: async ({ params, context, location }) => {
    const qc = context.queryClient;
    const { listProducts, listCatalogCategories } = await import("@/services/db");
    const [products, cats] = await Promise.all([
      // Sem a lista de produtos não há como achar o produto: a página fica "não encontrada".
      qc.ensureQueryData({ queryKey: ["products", "public"], queryFn: () => listProducts(true) }).catch(() => []),
      qc.ensureQueryData({ queryKey: ["catalog-categories"], queryFn: listCatalogCategories }).catch(() => []),
    ]);
    const product = findProductBySlug(
      params._splat ?? "",
      products.filter((p) => p.publicVisible),
    );
    if (!product) throw notFound();
    const href = productHref(product, cats);
    const here = decodeURIComponent(location.pathname).replace(/\/+$/, "");
    if (here !== href) throw redirect({ href, statusCode: 301 });
    return { product, href };
  },
  head: ({ loaderData }) => (loaderData ? productHead(loaderData.product, `https://auravit.site${loaderData.href}`) : {}),
  component: ProductByAddress,
});

function ProductByAddress() {
  const { product } = Route.useLoaderData();
  return <ProductPage id={product.id} loaded={product} />;
}
