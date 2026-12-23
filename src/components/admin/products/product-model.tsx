import { Package, PillBottle, SprayCan } from "lucide-react";
import { z } from "zod";
import { hasStockControl, isSoldOut, stockLabel, type Product, type ProductType } from "@/types";

export const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto").max(80),
  description: z
    .string()
    .trim()
    .max(5000, "Descrição muito longa (máximo de 5.000 caracteres)")
    .optional()
    .transform((v) => v ?? ""),
  category: z.string().trim().min(1, "Selecione uma categoria").max(40),
  subcategory: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => v ?? ""),
  brand: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => v ?? ""),
  price: z.number({ error: "Preço" }).nonnegative(),
  costPrice: z.number({ error: "Custo" }).nonnegative(),
  shippingCost: z.number({ error: "Frete" }).nonnegative(),
  dosesPerUnit: z.number({ error: "Doses/ampola" }).nonnegative(),
  weeksPerDose: z.number({ error: "Semanas/dose" }).nonnegative(),
  image: z.string().trim().min(1, "Envie uma imagem do produto"),
});

export type Form = {
  name: string;
  description: string;
  category: string;
  /** Nó da árvore de categorias ("" = nenhum). */
  categoryId: string;
  subcategory: string;
  brand: string;
  price: string;
  listPrice: string;
  promoPrice: string;
  costPrice: string;
  shippingCost: string;
  dosesPerUnit: string;
  weeksPerDose: string;
  image: string;
  /** Fotos extras (details.gallery). */
  gallery: string[];
  available: boolean;
  featured: boolean;
  publicVisible: boolean;
  stock: "ready" | "preorder";
  hasAmpoule: boolean;
  ampoulePrice: string;
  ampouleListPrice: string;
  ampoulePromoPrice: string;
  ampouleCostPrice: string;
  ampouleShippingCost: string;
  unitsPerBox: string;
  productType: ProductType;
  concentration: string;
  gender: string;
  family: string;
  relatedProductIds: string[];
};

export const empty: Form = {
  name: "",
  description: "",
  category: "",
  categoryId: "",
  subcategory: "",
  brand: "",
  price: "",
  listPrice: "",
  promoPrice: "",
  costPrice: "",
  shippingCost: "",
  dosesPerUnit: "",
  weeksPerDose: "",
  image: "",
  gallery: [],
  available: true,
  featured: false,
  publicVisible: true,
  stock: "ready",
  hasAmpoule: false,
  ampoulePrice: "",
  ampouleListPrice: "",
  ampoulePromoPrice: "",
  ampouleCostPrice: "",
  ampouleShippingCost: "",
  unitsPerBox: "6",
  productType: "medicine",
  concentration: "",
  gender: "",
  family: "",
  relatedProductIds: [],
};

export const PRODUCT_TYPES: { id: ProductType; label: string; Icon: typeof Package }[] = [
  { id: "medicine", label: "Medicamentos", Icon: PillBottle },
  { id: "perfume", label: "Perfumes", Icon: SprayCan },
  { id: "other", label: "Outros", Icon: Package },
];

/** Ampola custa a caixa dividida pelas ampolas que vêm nela. */
export function perAmpoule(total: string, units: string) {
  const t = num(total);
  const u = num(units);
  if (!isFinite(t) || !isFinite(u) || u <= 0 || t <= 0) return "";
  return (Math.round((t / u) * 100) / 100).toFixed(2).replace(".", ",");
}

export const num = (v: string) => {
  const t = v.trim();
  if (!t) return 0;
  return Number(t.replace(",", "."));
};

export const money2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");

/** Está na vitrine do site e pode ser comprado. */
export const isOnSale = (p: Product) => p.available && p.publicVisible;

/** Por que não está à venda (etiqueta na lista). */
export const offReason = (p: Product) =>
  !p.publicVisible ? "Oculto" : isSoldOut(p) ? "Esgotado" : !p.available ? "Indisponível" : "";

/** Situação do produto na lista (ponto colorido + nome). */
export type ProductSituation = "sale" | "soldout" | "hidden";

export const situationOf = (p: Product): ProductSituation =>
  !p.publicVisible ? "hidden" : isOnSale(p) && !isSoldOut(p) ? "sale" : "soldout";

/** Na loja, com controle de estoque e 1 caixa ou menos (mesma regra da cor laranja do estoque). */
export const isLowStock = (p: Product) =>
  p.publicVisible &&
  hasStockControl(p) &&
  !isSoldOut(p) &&
  p.stock !== "preorder" &&
  (p.closedBoxes ?? 0) <= 1;

export type SituationFilter = ProductSituation | "low";

export const SITUATION_FILTERS: { id: "" | SituationFilter; label: string; color: string }[] = [
  { id: "", label: "Todos", color: "#4aa3ff" },
  { id: "sale", label: "À venda", color: "#4ade9c" },
  { id: "low", label: "Pouco estoque", color: "#f7bd5a" },
  { id: "soldout", label: "Esgotados", color: "#ff8585" },
  { id: "hidden", label: "Ocultos", color: "#6f7780" },
];

export function situationTag(p: Product): { label: string; color: string } {
  const s = situationOf(p);
  if (s === "hidden")
    return { label: p.stock === "preorder" ? "Oculto · encomenda" : "Oculto", color: "#6f7780" };
  if (s === "soldout")
    return { label: isSoldOut(p) ? "Esgotado" : "Indisponível", color: "#f7bd5a" };
  if (p.stock === "preorder") return { label: "Encomenda", color: "#fb923c" };
  return {
    label: hasStockControl(p) ? `À venda · ${stockLabel(p, true)}` : "À venda",
    color: "#4ade9c",
  };
}

/* ---------- Estoque: caixas fechadas + ampolas soltas ---------- */
export const toInt = (v: string) => {
  const n = parseInt(v.replace(/[^0-9-]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
};

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export type ProductsView = "grid" | "list";

export const VIEW_KEY_ALL = "auravit:products-view-all";

export const VIEW_KEY_CAT = "auravit:products-view-category";

export function readView(key: string, fallback: ProductsView): ProductsView {
  try {
    const v = localStorage.getItem(key);
    return v === "grid" || v === "list" ? v : fallback;
  } catch {
    return fallback;
  }
}
