/**
 * Execute esta instrucao no projeto: Pra mim, nada mudou
 *
 * ## 1. PÁGINAS COM TEMA CLARO — AURAVIT BLUE
 * As seguintes rotas DEVEM utilizar exclusivamente o tema claro da AuraVit:
 * * `/homepage` (index), `/checkout`, `/minha-conta`, `/auth`
 *
 * ## 2. PÁGINAS COM TEMA CHARCOAL DARK
 * Somente as seguintes áreas devem utilizar o tema escuro:
 * * `/admin`, `/rotas`
 *
 * ## 3. REGRA ABSOLUTA
 * Não misture os dois temas. O preto, grafite e superfícies escuras NÃO devem aparecer nas páginas públicas.
 */
import { createFileRoute, redirect } from "@tanstack/react-router";

import { Storefront, readStoreSearch } from "@/components/catalog/Storefront";
import { splitCategoryPath } from "@/utils/category-tree";
import { previewImageMeta } from "@/utils/format";
import { categorySplat } from "@/utils/product-url";

export const Route = createFileRoute("/")({
  validateSearch: readStoreSearch,
  // Links antigos (/?cat=Emagrecimento) levam para o endereço da categoria.
  beforeLoad: async ({ search, context }) => {
    if (!search.cat) return;
    const { listCatalogCategories } = await import("@/services/db");
    const cats = await context.queryClient
      .ensureQueryData({ queryKey: ["catalog-categories"], queryFn: listCatalogCategories })
      .catch(() => []);
    const splat = categorySplat(splitCategoryPath(search.cat), cats);
    if (!splat) return;
    const { cat: _cat, ...keep } = search;
    const query = new URLSearchParams(keep).toString();
    throw redirect({
      href: `/${splat}${query ? `?${query}` : ""}`,
      statusCode: 301,
      replace: true,
    });
  },
  component: function HomePage() {
    const search = Route.useSearch();
    return <Storefront group={search.cat} search={search} />;
  },
  head: () => ({
    meta: [
      { title: "Auravit | Produtos originais do Paraguai à sua porta" },
      {
        name: "description",
        content:
          "Auravit: produtos originais e lacrados, importados do Paraguai, com Pix seguro e envio com rastreio.",
      },
      { property: "og:title", content: "Auravit · Produtos originais, do Paraguai à sua porta" },
      {
        property: "og:description",
        content: "Produtos originais, lacrados de fábrica, com entrega rápida.",
      },
      { property: "og:type", content: "website" },
      ...previewImageMeta("loja"),
      { name: "twitter:title", content: "Auravit · Produtos originais, do Paraguai à sua porta" },
      {
        name: "twitter:description",
        content: "Produtos originais, lacrados de fábrica, com entrega rápida.",
      },
    ],
  }),
});
