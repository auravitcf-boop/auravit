import type { Product } from "@/types";
import type { CatalogCategory } from "@/services/db";
import { productCategoryPath } from "@/utils/category-tree";

/** "Peptídeos" → "peptideos"; "Durateston Plus 250mg/ml 10ml" → "durateston-plus-250mg-ml-10ml". */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Endereço do produto na loja: /categoria/subcategoria/nome (ex.: /emagrecimento/tirzepatida/tg-15mg).
 * Sem a árvore de categorias carregada, usa só a categoria principal; a página corrige o endereço ao abrir.
 */
export function productHref(p: Pick<Product, "name" | "category" | "categoryId">, cats: CatalogCategory[] = []): string {
  const parts = [...productCategoryPath(p, cats), p.name].map(slugify).filter(Boolean);
  return `/${parts.join("/")}`;
}

/** Acha o produto pelo nome no fim do endereço; categoria e subcategoria do caminho não precisam bater. */
export function findProductBySlug<T extends Pick<Product, "name">>(path: string, products: T[]): T | undefined {
  const last = path.split("/").filter(Boolean).pop();
  if (!last) return undefined;
  const slug = slugify(decodeURIComponent(last));
  return products.find((p) => slugify(p.name) === slug);
}
