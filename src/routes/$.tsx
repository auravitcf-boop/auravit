import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { Storefront, readStoreSearch } from "@/components/catalog/Storefront";
import { ProductPage, productHead } from "@/routes/produto.$id";
import { isRestrictedProduct } from "@/types";
import { joinCategoryPath, pathStartsWith, productCategoryPath } from "@/utils/category-tree";
import {
  categorySplat,
  findCategoryBySlug,
  findProductBySlug,
  productHref,
} from "@/utils/product-url";

const SITE = "https://auravit.site";

/**
 * Endereços da loja: produto (/emagrecimento/tirzepatida/tg15mg) e categoria (/emagrecimento/tirzepatida).
 * O produto é achado pelo nome no fim do endereço. Se a categoria mudou, leva para o endereço certo;
 * se não há produto nem categoria com esse nome, mostra "Não encontramos esta página".
 */
export const Route = createFileRoute("/$")({
  loader: async ({ params, context, location }) => {
    const qc = context.queryClient;
    const { listProducts, listCatalogCategories } = await import("@/services/db");
    const [products, cats] = await Promise.all([
      // Sem a lista de produtos não há como achar o produto: a página fica "não encontrada".
      qc
        .ensureQueryData({ queryKey: ["products", "public"], queryFn: () => listProducts(true) })
        .catch(() => []),
      qc
        .ensureQueryData({ queryKey: ["catalog-categories"], queryFn: listCatalogCategories })
        .catch(() => []),
    ]);
    const splat = params._splat ?? "";
    const here = decodeURIComponent(location.pathname).replace(/\/+$/, "");
    const product = findProductBySlug(
      splat,
      products.filter((p) => p.publicVisible),
    );
    if (product) {
      const href = productHref(product, cats);
      if (here !== href) throw redirect({ href, statusCode: 301 });
      return { kind: "product" as const, product, href };
    }
    const path = findCategoryBySlug(splat, cats, products);
    if (!path) throw notFound();
    const href = `/${categorySplat(path, cats)}`;
    if (here !== href) throw redirect({ href, statusCode: 301 });
    // Mesma regra dos produtos: categoria com tirzepatida não vai para o Google.
    const restricted = products.some(
      (p) => isRestrictedProduct(p) && pathStartsWith(productCategoryPath(p, cats), path),
    );
    return { kind: "category" as const, path, href, restricted };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const url = SITE + loaderData.href;
    if (loaderData.kind === "product") return productHead(loaderData.product, url);
    const name = loaderData.path[loaderData.path.length - 1];
    const title = `${name} — Auravit`;
    const description = `${name} na Auravit: produtos originais e lacrados, com Pix seguro e envio com rastreio.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        ...(loaderData.restricted ? [{ name: "robots", content: "noindex, nofollow" }] : []),
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: PageByAddress,
});

function PageByAddress() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  if (data.kind === "category")
    return (
      <Storefront
        group={joinCategoryPath(data.path)}
        search={readStoreSearch(search as Record<string, unknown>)}
      />
    );
  return <ProductPage id={data.product.id} loaded={data.product} />;
}
