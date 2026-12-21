import { useCallback } from "react";
import { useCatalogCategories } from "@/hooks/useDb";
import { productHref } from "@/utils/product-url";
import type { Product } from "@/types";

/** Endereço de cada produto na loja (/categoria/subcategoria/nome), com a árvore de categorias já carregada. */
export function useProductHref() {
  const { data: cats = [] } = useCatalogCategories();
  return useCallback((p: Pick<Product, "name" | "category" | "categoryId">) => productHref(p, cats), [cats]);
}
