import type { Product } from "@/types";
import type { CatalogCategory } from "@/services/db";
import {
  buildCategoryTree,
  flattenTree,
  pathStartsWith,
  productCategoryPath,
} from "@/utils/category-tree";

/**
 * Palavras juntas, sem traço: "Peptídeos" → "peptideos"; "TG 15mg" → "tg15mg";
 * "Durateston Plus 250mg/ml 10ml" → "duratestonplus250mgml10ml".
 * Links antigos com traço (tg-15mg) dão o mesmo resultado e continuam abrindo.
 */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Endereço do produto na loja: /categoria/subcategoria/nome (ex.: /emagrecimento/tirzepatida/tg15mg).
 * O link curto é só o nome (auravit.site/tg15mg): a página leva para o endereço completo.
 * Sem a árvore de categorias carregada, usa só a categoria principal; a página corrige o endereço ao abrir.
 */
/** Só estes produtos podem aparecer no banner 1 da loja: Emagrecimento › Tirzepatida. */
export const HERO_PRODUCT_PATH = ["Emagrecimento", "Tirzepatida"];
export function isHeroProductPath(path: string[]): boolean {
  return HERO_PRODUCT_PATH.every(
    (name, i) => path[i] !== undefined && slugify(path[i]) === slugify(name),
  );
}

export function productHref(
  p: Pick<Product, "name" | "category" | "categoryId">,
  cats: CatalogCategory[] = [],
): string {
  const parts = [...productCategoryPath(p, cats), p.name].map(slugify).filter(Boolean);
  return `/${parts.join("/")}`;
}

/** Acha o produto pelo nome no fim do endereço; categoria e subcategoria do caminho não precisam bater. */
export function findProductBySlug<T extends Pick<Product, "name">>(
  path: string,
  products: T[],
): T | undefined {
  const last = path.split("/").filter(Boolean).pop();
  if (!last) return undefined;
  const slug = slugify(decodeURIComponent(last));
  return products.find((p) => slugify(p.name) === slug);
}

/** Caminho da categoria no endereço da loja ("emagrecimento/tirzepatida"); "" se ela não está na árvore. */
export function categorySplat(names: string[], cats: CatalogCategory[]): string {
  const want = names.map(slugify).join("/");
  const known = flattenTree(buildCategoryTree(cats)).some(
    ({ path }) => path.map(slugify).join("/") === want,
  );
  return want && known ? want : "";
}

/**
 * Categoria de um endereço (/emagrecimento/tirzepatida ou só /tirzepatida).
 * Só vale se houver produto à venda nela; senão a página fica "não encontrada".
 */
export function findCategoryBySlug(
  splat: string,
  cats: CatalogCategory[],
  products: Pick<Product, "category" | "categoryId" | "available" | "publicVisible">[],
): string[] | undefined {
  const slug = splat
    .split("/")
    .filter(Boolean)
    .map((s) => slugify(decodeURIComponent(s)))
    .join("/");
  if (!slug) return undefined;
  const all = flattenTree(buildCategoryTree(cats)).map(({ path }) => path);
  const path =
    all.find((p) => p.map(slugify).join("/") === slug) ??
    all.find((p) => slugify(p[p.length - 1]) === slug);
  const onSale = products.some(
    (p) =>
      p.available && p.publicVisible && path && pathStartsWith(productCategoryPath(p, cats), path),
  );
  return onSale ? path : undefined;
}
