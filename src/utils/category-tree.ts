import type { CatalogCategory } from "@/services/db";
import type { Product } from "@/types";

/** Até 3 níveis: categoria > subcategoria > sub da sub. */
export const MAX_CATEGORY_DEPTH = 3;
/** Separa os níveis no endereço da loja (?cat=Medicamentos/Vitaminas/Vitamina B). */
export const CATEGORY_PATH_SEP = "/";

export type CategoryNode = CatalogCategory & { depth: number; children: CategoryNode[] };

const byOrder = (a: CatalogCategory, b: CatalogCategory) =>
  a.position - b.position || a.name.localeCompare(b.name, "pt-BR");

/** Monta a árvore na ordem escolhida no admin. */
export function buildCategoryTree(list: CatalogCategory[]): CategoryNode[] {
  const kids = new Map<string | null, CatalogCategory[]>();
  for (const c of list) {
    const k = c.parentId && list.some((x) => x.id === c.parentId) ? c.parentId : null;
    kids.set(k, [...(kids.get(k) ?? []), c]);
  }
  const make = (parent: string | null, depth: number): CategoryNode[] =>
    depth > MAX_CATEGORY_DEPTH
      ? []
      : (kids.get(parent) ?? []).sort(byOrder).map((c) => ({ ...c, depth, children: make(c.id, depth + 1) }));
  return make(null, 1);
}

/** Nomes do topo até a categoria (ex.: ["Medicamentos", "Vitaminas", "Vitamina B"]). */
export function categoryPathNames(id: string | null | undefined, list: CatalogCategory[]): string[] {
  const names: string[] = [];
  let cur = id ? list.find((c) => c.id === id) : undefined;
  for (let guard = 0; cur && guard < 6; guard++) {
    names.unshift(cur.name);
    cur = cur.parentId ? list.find((c) => c.id === cur!.parentId) : undefined;
  }
  return names;
}

/** Caminho do produto na árvore; sem categoria da árvore, vale só o nome da categoria principal. */
export function productCategoryPath(p: Pick<Product, "category" | "categoryId">, list: CatalogCategory[]): string[] {
  const path = categoryPathNames(p.categoryId, list);
  return path.length ? path : p.category ? [p.category] : [];
}

export const splitCategoryPath = (s: string) =>
  s
    .split(CATEGORY_PATH_SEP)
    .map((x) => x.trim())
    .filter(Boolean);

export const joinCategoryPath = (names: string[]) => names.join(CATEGORY_PATH_SEP);

/** O produto está na categoria escolhida ou em alguma categoria dentro dela? */
export function pathStartsWith(path: string[], prefix: string[]): boolean {
  if (!prefix.length || prefix.length > path.length) return false;
  return prefix.every((n, i) => path[i]?.toLowerCase() === n.toLowerCase());
}

/** Lista plana da árvore, com o caminho de cada nó (para seletores). */
export function flattenTree(tree: CategoryNode[], prefix: string[] = []): { node: CategoryNode; path: string[] }[] {
  return tree.flatMap((n) => {
    const path = [...prefix, n.name];
    return [{ node: n, path }, ...flattenTree(n.children, path)];
  });
}

/** Ids do nó e de tudo que está dentro dele. */
export function subtreeIds(node: CategoryNode): string[] {
  return [node.id, ...node.children.flatMap(subtreeIds)];
}
