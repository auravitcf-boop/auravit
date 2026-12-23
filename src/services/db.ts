import type { CouponExtraRules } from "@/services/coupon-rules";
import { createOrdersSync, type OrderStamp } from "@/services/orders-sync";
import { supabase } from "@/integrations/supabase/client";
import type {
  Client,
  Deliverer,
  DiscountType,
  Order,
  OrderItem,
  PaymentMethod,
  PickupChoice,
  Product,
  OrderStatusHistory,
} from "@/types";
import { computeLineTotal, computeOrderTotals } from "@/types";
import { digitsOnly, formatPersonName } from "@/utils/format";
import type { CustomFollowUp, InternalNote } from "@/utils/customFollowUps";

export type Favorite = { id: string; productId: string; createdAt: number };

export type AppSettings = {
  id: number;
  feeCredit1x: number;
  feeCredit2x: number;
  feeCredit3x: number;
  feeCredit4x: number;
  feeCredit5x: number;
  feeCredit6x: number;
  feeCredit7x: number;
  feeCredit8x: number;
  feeCredit9x: number;
  feeCredit10x: number;
  feeCredit11x: number;
  feeCredit12x: number;
  feeDebit: number;
  whatsappTemplate: string | null;
  orderLinkTemplate: string | null;
  pixKey: string;
  pixName: string;
  pixCity: string;
  feeMessageHeader: string | null;
  feeMessageFooter: string | null;
  /** Mostra "Só restam 2 caixas" no catálogo e na página do produto. */
  showLowStock: boolean;
  /** Categorias que não viram carrossel em "Todos" (a aba no menu continua). */
  catalogHiddenRows: string[];
  /** Categorias que não aparecem no menu de categorias (o carrossel em "Todos" continua). */
  catalogHiddenTabs: string[];
  /** Banners do topo da loja: categoria para onde cada um leva e o produto do banner 1. */
  heroBanner: HeroBanner;
  updatedAt: string | null;
};

/** "" = o banner não leva a lugar nenhum; null = ainda não escolhido (usa o padrão). */
export type HeroBanner = { categories: (string | null)[]; productId: string | null };

/*
 * Sem acesso para mudar o banco, a escolha dos banners vai junto da lista catalog_hidden_rows,
 * que a loja já recebe, em itens marcados ("@banner:1=Perfumes", "@banner:produto=<id>").
 * Nenhuma categoria começa com "@banner:", então a lista de carrosséis escondidos não muda.
 */
const BANNER_MARK = "@banner:";
function splitHiddenRows(raw: unknown): { rows: string[]; heroBanner: HeroBanner } {
  const list = Array.isArray(raw) ? (raw as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const heroBanner: HeroBanner = { categories: [null, null, null], productId: null };
  const rows: string[] = [];
  for (const item of list) {
    if (!item.startsWith(BANNER_MARK)) {
      rows.push(item);
      continue;
    }
    const [key, ...rest] = item.slice(BANNER_MARK.length).split("=");
    const value = rest.join("=");
    if (key === "produto") heroBanner.productId = value || null;
    else if (/^[1-9]$/.test(key)) heroBanner.categories[Number(key) - 1] = value;
  }
  return { rows, heroBanner };
}
function joinHiddenRows(rows: string[], hb: HeroBanner): string[] {
  const marks = hb.categories.flatMap((c, i) => (c === null ? [] : [`${BANNER_MARK}${i + 1}=${c}`]));
  if (hb.productId) marks.push(`${BANNER_MARK}produto=${hb.productId}`);
  return [...rows.filter((r) => !r.startsWith(BANNER_MARK)), ...marks];
}

export type DeliveryConfig = {
  id: string;
  cityName: string;
  state: string;
  fee: number;
  isFree: boolean;
  isActive: boolean;
};

export type DeliveryRule = {
  id: string;
  city: string;
  region: string | null;
  ruleType: "distance" | "fixed";
  maxDistanceKm: number | null;
  fee: number;
  carrierFee?: number | null;
  priority: number;
  isActive: boolean;
  createdAt: number;
};

export type DeliveryBase = {
  id: number;
  address: string | null;
  cep: string | null;
  number: string | null;
  complement: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  baseFee: number;
  kmRate: number;
  minFee: number;
  updatedAt: string | null;
};

// ---------- mappers ----------
function mapProduct(r: any): Product {
  return {
    id: r.id,
    name: r.name,
    description: r.description ?? "",
    category: r.category ?? "Geral",
    categoryId: r.category_id ?? null,
    subcategory: r.subcategory ?? "",
    brand: r.brand ?? "",
    price: Number(r.price ?? 0),
    listPrice: r.list_price != null ? Number(r.list_price) : undefined,
    promoPrice: r.promo_price != null ? Number(r.promo_price) : undefined,
    ampoulePromoPrice: r.ampoule_promo_price != null ? Number(r.ampoule_promo_price) : undefined,
    costPrice: Number(r.cost_price ?? 0),
    shippingCost: Number(r.shipping_cost ?? 0),
    ampoulePrice: r.ampoule_price != null ? Number(r.ampoule_price) : undefined,
    ampouleListPrice: r.ampoule_list_price != null ? Number(r.ampoule_list_price) : undefined,
    ampouleCostPrice: r.ampoule_cost_price != null ? Number(r.ampoule_cost_price) : undefined,
    ampouleShippingCost: r.ampoule_shipping_cost != null ? Number(r.ampoule_shipping_cost) : undefined,
    unitsPerBox: r.units_per_box != null ? Number(r.units_per_box) : undefined,
    image: r.image ?? "",
    available: !!r.available,
    featured: !!r.featured,
    publicVisible: !!r.public_visible,
    dosesPerUnit: Number(r.doses_per_unit ?? 1),
    weeksPerDose: Number(r.weeks_per_dose ?? 1),
    stock: r.stock === "preorder" ? "preorder" : "ready",
    stockQuantity: r.stock_quantity != null ? Number(r.stock_quantity) : null,
    closedBoxes: r.closed_boxes != null ? Number(r.closed_boxes) : null,
    looseAmpoules: r.loose_ampoules != null ? Number(r.loose_ampoules) : null,
    productType: r.product_type === "perfume" || r.product_type === "other" ? r.product_type : "medicine",
    details: r.details && typeof r.details === "object" ? r.details : {},
    relatedProductIds: Array.isArray(r.related_product_ids) ? r.related_product_ids : [],
    createdAt: new Date(r.created_at).getTime(),
  };
}

/** Colunas novas (tipo, detalhes e compre junto). Se o banco ainda não as tiver, o produto salva sem elas. */
const NEW_PRODUCT_COLUMNS = ["product_type", "details", "related_product_ids"] as const;
const isMissingColumn = (e: any) =>
  e?.code === "PGRST204" || /column .* does not exist|schema cache/i.test(String(e?.message ?? ""));
const withoutNewColumns = (row: any) => {
  const r = { ...row };
  for (const k of NEW_PRODUCT_COLUMNS) delete r[k];
  return r;
};

function productToRow(p: Partial<Product>): any {
  return {
    name: p.name ?? "",
    description: p.description ?? "",
    category: p.category ?? "Geral",
    subcategory: p.subcategory ?? "",
    brand: p.brand ?? "",
    price: p.price ?? 0,
    list_price: p.listPrice ?? null,
    promo_price: p.promoPrice ?? null,
    ampoule_promo_price: p.ampoulePromoPrice ?? null,
    cost_price: p.costPrice ?? 0,
    shipping_cost: p.shippingCost ?? 0,
    ampoule_price: p.ampoulePrice ?? null,
    ampoule_list_price: p.ampouleListPrice ?? null,
    ampoule_cost_price: p.ampouleCostPrice ?? null,
    ampoule_shipping_cost: p.ampouleShippingCost ?? null,
    units_per_box: p.unitsPerBox ?? null,
    image: p.image ?? "",
    available: p.available ?? true,
    featured: p.featured ?? false,
    public_visible: p.publicVisible ?? true,
    doses_per_unit: p.dosesPerUnit ?? 1,
    weeks_per_dose: p.weeksPerDose ?? 1,
    stock: p.stock ?? "ready",
    product_type: p.productType ?? "medicine",
    details: p.details ?? {},
    related_product_ids: p.relatedProductIds ?? [],
    // Só grava a categoria da árvore quando ela vem no produto, para nenhuma edição parcial apagá-la.
    ...("categoryId" in p ? { category_id: p.categoryId ?? null } : {}),
    // Estoque (caixas/ampolas) não é gravado aqui: só por adjustStock, que registra o histórico.
  };
}

function mapClient(r: any): Client {
  return {
    id: r.id,
    name: r.name,
    whatsapp: r.whatsapp ?? "",
    createdAt: new Date(r.created_at).getTime(),
    userId: r.user_id ?? null,
    email: r.email ?? "",
    cpf: r.cpf ?? "",
    cep: r.cep ?? "",
    street: r.street ?? "",
    number: r.number ?? "",
    complement: r.complement ?? "",
    reference: r.reference ?? "",
    neighborhood: r.neighborhood ?? "",
    city: r.city ?? "",
    state: r.state ?? "",
    googleContactId: r.google_contact_id ?? null,
    googleSyncedAt: r.last_google_sync_at ? new Date(r.last_google_sync_at).getTime() : null,
  };
}

export function mapOrder(r: any, items: OrderItem[], history: OrderStatusHistory[] = []): Order {
  return {
    id: r.id,
    clientId: r.client_id,
    clientName: r.client_name,
    clientPhone: r.client_phone ?? "",
    items,
    subtotal: Number(r.subtotal ?? 0),
    discountType: (r.discount_type ?? "none") as DiscountType,
    discountValue: Number(r.discount_value ?? 0),
    discountAmount: Number(r.discount_amount ?? 0),
    deliveryFee: Number(r.delivery_fee ?? 0),
    total: Number(r.total ?? 0),
    notes: r.notes ?? "",
    status: r.status as any,
    createdAt: new Date(r.created_at).getTime(),
    deliveryDate: r.delivery_date ?? null,
    followUpDone: !!r.follow_up_done,
    delivererId: r.deliverer_id ?? null,
    delivererName: r.deliverers?.name ?? null,
    paymentReceived: !!r.payment_received,
    paidAmount: r.paid_amount == null ? null : Number(r.paid_amount),
    paymentMethod: (r.payment_method ?? null) as PaymentMethod | null,
    installments: r.installments ?? null,
    deliveryType: r.delivery_type ?? null,
    trackingCode: r.tracking_code ?? "",
    pickedItems: r.picked_items ?? null,
    freightPending: !!r.freight_pending,
    clientEmail: r.client_email ?? "",
    clientCpf: r.client_cpf ?? "",
    deliveryCep: r.delivery_cep ?? "",
    deliveryStreet: r.delivery_street ?? "",
    deliveryNumber: r.delivery_number ?? "",
    deliveryComplement: r.delivery_complement ?? "",
    deliveryNeighborhood: r.delivery_neighborhood ?? "",
    deliveryCity: r.delivery_city ?? "",
    deliveryState: r.delivery_state ?? "",
    deliveryReference: r.delivery_reference ?? "",
    pickupPoint: r.pickup_point && typeof r.pickup_point === "object" && r.pickup_point.nome ? r.pickup_point : null,
    statusHistory: history,
    whatsapp_template: r.whatsapp_template ?? null,
    secureToken: r.secure_token,
    shortCode: r.short_code ?? null,
    origin: r.origin,
    allowPayOnDelivery: !!r.allow_pay_on_delivery,
  };
}

function mapStatusHistory(r: any): OrderStatusHistory {
  return {
    id: r.id,
    orderId: r.order_id,
    status: r.status,
    changedBy: r.changed_by ?? undefined,
    changedByName: r.changed_by_name ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
  };
}

function mapDeliverer(r: any): Deliverer {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone ?? "",
    active: !!r.active,
    userId: r.user_id ?? null,
    createdAt: new Date(r.created_at).getTime(),
  };
}

export function mapOrderItem(r: any): OrderItem {
  return {
    id: r.id,
    productId: r.product_id ?? undefined,
    name: r.name,
    price: Number(r.price ?? 0),
    quantity: Number(r.quantity ?? 1),
    variant: (r.variant ?? "unit") as "unit" | "box",
    dosesPerUnit: Number(r.doses_per_unit ?? 1),
    weeksPerDose: Number(r.weeks_per_dose ?? 1),
    itemDiscountType: (r.item_discount_type ?? "none") as DiscountType,
    itemDiscountValue: Number(r.item_discount_value ?? 0),
    lineTotal: Number(r.line_total ?? 0),
    listPrice: r.list_price != null ? Number(r.list_price) : undefined,
    unitCost: r.unit_cost != null ? Number(r.unit_cost) + Number(r.unit_shipping_cost ?? 0) : undefined,
    // A foto vem do link público (product_image) ou do join com products nas consultas internas.
    productImage: r.product_image ?? r.products?.image ?? undefined,
  };
}

function mapDeliveryConfig(r: any): DeliveryConfig {
  return {
    id: r.id,

    cityName: r.city_name,
    state: r.state ?? "",
    fee: Number(r.fee ?? 0),
    isFree: !!r.is_free,
    isActive: !!r.is_active,
  };
}

// ---------- Products ----------
// Public catalog reads go through the safe view `products_public` which excludes
// all cost/margin columns. Admin reads (publicOnly=false) hit the base table,
// which is admin-only via RLS.
export async function listProducts(publicOnly = false): Promise<Product[]> {
  const source = publicOnly ? "products_public" : "products";
  // Ordem da vitrine definida no admin (sort_order); produto novo, ainda sem posição, vem primeiro.
  let q = (supabase as any)
    .from(source)
    .select("*")
    .order("sort_order", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: false });
  if (publicOnly) q = q.eq("public_visible", true);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(mapProduct);
}

/** Salva a ordem da vitrine: `ids` do primeiro ao último. */
export async function setProductOrder(ids: string[]) {
  const { error } = await (supabase as any).rpc("set_product_order", { p_ids: ids });
  if (error) throw error;
}

/**
 * Produtos ocultos da loja que estão no "Compre junto" de algum produto visível e ativos para compra.
 * Só servem para o "Aproveite e leve junto", o carrinho e o checkout; não aparecem no catálogo.
 */
export async function listCompreJuntoHidden(): Promise<Product[]> {
  const { data, error } = await (supabase as any).rpc("get_compre_junto_hidden");
  if (error) throw error;
  return ((data as any[]) ?? []).map(mapProduct);
}

/** Ids dos produtos da loja, do mais vendido para o menos vendido (sem quantidades). */
export async function listBestSellerIds(): Promise<string[]> {
  const { data, error } = await supabase.rpc("get_best_seller_ids");
  if (error) throw error;
  return data ?? [];
}

/** Um produto do catálogo público, sem carregar a lista inteira. */
export async function getPublicProduct(id: string): Promise<Product | null> {
  const { data, error } = await (supabase as any)
    .from("products_public")
    .select("*")
    .eq("id", id)
    .eq("public_visible", true)
    .maybeSingle();
  // 22P02: o endereço não traz um id válido, então o produto não existe.
  if (error && error.code !== "22P02") throw error;
  return data ? mapProduct(data) : null;
}

/**
 * Mexe no estoque somando caixas/ampolas (valores negativos tiram).
 * "entrada" = chegou mercadoria; "ajuste" = correção manual. Fica no histórico.
 */
export async function adjustStock(
  productId: string,
  boxes: number,
  ampoules: number,
  reason: "entrada" | "ajuste",
  note?: string,
) {
  const { error } = await (supabase as any).rpc("stock_entry", {
    p_product_id: productId,
    p_boxes: boxes,
    p_ampoules: ampoules,
    p_reason: reason,
    p_note: note ?? null,
  });
  if (error) throw error;
}

export type StockMove = {
  id: string;
  boxes: number;
  ampoules: number;
  reason: string;
  note: string | null;
  createdAt: number;
};

/** Últimos movimentos de estoque de um produto (só admin). */
export async function listStockMoves(productId: string, limit = 8): Promise<StockMove[]> {
  const { data, error } = await (supabase as any)
    .from("stock_movements")
    .select("id, boxes_delta, ampoules_delta, reason, note, created_at")
    .eq("product_id", productId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    boxes: r.boxes_delta,
    ampoules: r.ampoules_delta,
    reason: r.reason,
    note: r.note,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function createProduct(p: Partial<Product>): Promise<Product> {
  const row = productToRow(p);
  let { data, error } = await (supabase as any).from("products").insert(row).select().maybeSingle();
  if (error && isMissingColumn(error)) {
    ({ data, error } = await (supabase as any).from("products").insert(withoutNewColumns(row)).select().maybeSingle());
  }
  if (error) throw error;
  if (!data) throw new Error("Falha ao inserir produto");
  return mapProduct(data);
}

export async function updateProduct(id: string, p: Partial<Product>): Promise<Product> {
  const row = productToRow(p);
  let { data, error } = await (supabase as any).from("products").update(row).eq("id", id).select().maybeSingle();
  if (error && isMissingColumn(error)) {
    ({ data, error } = await (supabase as any)
      .from("products")
      .update(withoutNewColumns(row))
      .eq("id", id)
      .select()
      .maybeSingle());
  }
  if (error) throw error;
  if (!data) throw new Error("Produto não encontrado para atualização");
  return mapProduct(data);
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

const PRODUCT_IMAGE_BUCKET = "product-images";
const PRODUCT_IMAGE_MAX_SIZE = 800;

/**
 * Reduz a foto e envia ao Storage: o produto guarda só a URL, deixando o catálogo leve.
 * Com `removeBg`, a Cloudflare tira o fundo da foto enviada e o resultado é salvo com fundo
 * transparente (a original é apagada). Se a remoção falhar, fica a foto original e avisa por `onBgError`.
 */
export async function uploadProductImage(
  file: Blob,
  opts: { removeBg?: boolean; onBgStart?: () => void; onBgError?: (e: unknown) => void } = {},
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PRODUCT_IMAGE_MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  if (!blob) throw new Error("Não foi possível processar a imagem");
  const path = `${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "png"}`;
  const bucket = supabase.storage.from(PRODUCT_IMAGE_BUCKET);
  const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (error) throw error;
  const originalUrl = bucket.getPublicUrl(path).data.publicUrl;

  const { hasTransparentEdge, removeBackgroundFromUrl } = await import("@/lib/remove-background");
  if (!opts.removeBg || hasTransparentEdge(canvas)) return originalUrl; // já sem fundo
  try {
    opts.onBgStart?.();
    const cut = await removeBackgroundFromUrl(originalUrl);
    const cutPath = `${crypto.randomUUID()}.${cut.type === "image/webp" ? "webp" : "png"}`;
    const up = await bucket.upload(cutPath, cut, { contentType: cut.type, cacheControl: "31536000" });
    if (up.error) throw up.error;
    void bucket.remove([path]); // a original com fundo não é mais usada
    return bucket.getPublicUrl(cutPath).data.publicUrl;
  } catch (e) {
    opts.onBgError?.(e);
    return originalUrl;
  }
}

// ---------- Árvore de categorias (categoria > subcategoria > sub da sub) ----------
export type CatalogCategory = { id: string; parentId: string | null; name: string; icon: string; position: number };

export async function listCatalogCategories(): Promise<CatalogCategory[]> {
  const { data, error } = await (supabase as any)
    .from("catalog_categories")
    .select("id, parent_id, name, icon, position")
    .order("position")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    parentId: r.parent_id ?? null,
    name: r.name,
    icon: r.icon ?? "tag",
    position: Number(r.position ?? 0),
  }));
}
export async function createCatalogCategory(i: { name: string; parentId: string | null; icon: string; position: number }) {
  const { error } = await (supabase as any)
    .from("catalog_categories")
    .insert({ name: i.name, parent_id: i.parentId, icon: i.icon, position: i.position });
  if (error) throw error;
}
export async function updateCatalogCategory(id: string, patch: { name?: string; icon?: string }) {
  const { error } = await (supabase as any).from("catalog_categories").update(patch).eq("id", id);
  if (error) throw error;
}
/** Apaga a categoria e tudo dentro dela; os produtos dela ficam "Sem categoria". */
export async function deleteCatalogCategory(id: string) {
  const { error } = await (supabase as any).from("catalog_categories").delete().eq("id", id);
  if (error) throw error;
}
/** Grava a ordem dos irmãos: `ids` do primeiro ao último. */
export async function setCatalogCategoryOrder(ids: string[]) {
  const results = await Promise.all(
    ids.map((id, i) => (supabase as any).from("catalog_categories").update({ position: i + 1 }).eq("id", id)),
  );
  const failed = results.find((r: any) => r.error);
  if (failed) throw failed.error;
}

// ---------- Categories ----------
/** Nomes das categorias principais, na ordem da árvore. */
export async function listCategories(): Promise<string[]> {
  const { data, error } = await (supabase as any)
    .from("catalog_categories")
    .select("name")
    .is("parent_id", null)
    .order("position")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((c: any) => c.name);
}
export async function createCategory(name: string) {
  const { error } = await supabase.from("categories").insert({ name });
  if (error) throw error;
}
export async function renameCategory(oldName: string, newName: string) {
  await supabase.from("categories").update({ name: newName }).eq("name", oldName);
  await supabase.from("products").update({ category: newName }).eq("category", oldName);
  await (supabase as any).from("subcategories").update({ category_name: newName }).eq("category_name", oldName);
}
export async function deleteCategory(name: string, fallback = "Sem categoria") {
  await supabase.from("products").update({ category: fallback }).eq("category", name);
  await (supabase as any).from("subcategories").delete().eq("category_name", name);
  await supabase.from("categories").delete().eq("name", name);
}

// ---------- Subcategories ----------
export type Subcategory = { id: string; name: string; categoryName: string };

export async function listSubcategories(): Promise<Subcategory[]> {
  const { data, error } = await (supabase as any)
    .from("subcategories")
    .select("id, name, category_name")
    .order("category_name")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((r: any) => ({ id: r.id, name: r.name, categoryName: r.category_name }));
}
export async function createSubcategory(name: string, categoryName: string) {
  const { error } = await (supabase as any).from("subcategories").insert({ name, category_name: categoryName });
  if (error) throw error;
}
export async function renameSubcategory(id: string, newName: string, oldName: string, categoryName: string) {
  const { error } = await (supabase as any).from("subcategories").update({ name: newName }).eq("id", id);
  if (error) throw error;
  await supabase
    .from("products")
    .update({ subcategory: newName })
    .eq("category", categoryName)
    .eq("subcategory", oldName);
}
export async function deleteSubcategory(id: string, name: string, categoryName: string) {
  await supabase.from("products").update({ subcategory: "" }).eq("category", categoryName).eq("subcategory", name);
  const { error } = await (supabase as any).from("subcategories").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Brands ----------
export async function listBrands(): Promise<string[]> {
  const { data, error } = await (supabase as any).from("brands").select("name").order("name");
  if (error) throw error;
  return (data ?? []).map((r: any) => r.name);
}
export type BrandRow = { name: string; categoryId: string | null };

/*
 * Categoria de cada marca (só organiza o admin; a loja não usa).
 * Se a tabela brands tiver a coluna category_id, ela é usada. Senão, o mapa
 * marca -> categoria fica num arquivo JSON no mesmo armazenamento das fotos
 * de produto, que o admin já consegue gravar.
 */
/*
 * O armazenamento deixa criar arquivos, mas não substituir nem listar. Por isso cada
 * gravação cria um arquivo novo numerado (config/brand-categories/1.json, 2.json, ...)
 * com o mapa inteiro, e a leitura usa o de maior número. O arquivo antigo
 * (config/brand-categories.json) vale enquanto não houver nenhum numerado.
 */
const BRAND_CATS_LEGACY = "config/brand-categories.json";
const brandCatsPath = (n: number) => `config/brand-categories/${n}.json`;
type BrandCatMap = Record<string, string>;

async function hasBrandCategoryColumn(): Promise<boolean> {
  const { error } = await (supabase as any).from("brands").select("category_id").limit(1);
  return !error;
}
async function fetchBrandCats(path: string): Promise<BrandCatMap | null> {
  try {
    const url = supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
    const res = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === "object" ? (data as BrandCatMap) : null;
  } catch {
    return null;
  }
}
/** Maior número de arquivo que existe (0 = nenhum), buscando em saltos e depois ao meio. */
async function latestBrandCats(): Promise<{ n: number; map: BrandCatMap | null }> {
  let map = await fetchBrandCats(brandCatsPath(1));
  if (!map) return { n: 0, map: null };
  let lo = 1;
  let hi = 2;
  for (;;) {
    const m = await fetchBrandCats(brandCatsPath(hi));
    if (!m) break;
    lo = hi;
    map = m;
    hi *= 2;
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const m = await fetchBrandCats(brandCatsPath(mid));
    if (m) {
      lo = mid;
      map = m;
    } else hi = mid;
  }
  return { n: lo, map };
}
async function readBrandCats(): Promise<BrandCatMap> {
  const { map } = await latestBrandCats();
  return map ?? (await fetchBrandCats(BRAND_CATS_LEGACY)) ?? {};
}
async function writeBrandCats(map: BrandCatMap, after: number) {
  const bucket = supabase.storage.from(PRODUCT_IMAGE_BUCKET);
  const body = JSON.stringify(map);
  const opts = { contentType: "application/json", cacheControl: "0" };
  // Se outra gravação pegou o mesmo número, tenta os seguintes.
  for (let n = after + 1; n <= after + 5; n++) {
    const { error } = await bucket.upload(brandCatsPath(n), new Blob([body], { type: "application/json" }), opts);
    if (!error) return;
    if (!/exist|duplicate/i.test(error.message)) throw error;
  }
  throw new Error("Não foi possível salvar a categoria da marca. Tente de novo.");
}
async function updateBrandCats(change: (map: BrandCatMap) => void) {
  const latest = await latestBrandCats();
  const map = latest.map ?? (await fetchBrandCats(BRAND_CATS_LEGACY)) ?? {};
  change(map);
  await writeBrandCats(map, latest.n);
}

export async function listBrandRows(): Promise<{ rows: BrandRow[]; hasCategory: boolean }> {
  const res = await (supabase as any).from("brands").select("name, category_id").order("name");
  if (!res.error) {
    const data = (res.data ?? []) as { name: string; category_id: string | null }[];
    const rows = data.map((r) => ({ name: r.name, categoryId: r.category_id ?? null }));
    return { rows, hasCategory: true };
  }
  const [names, map] = await Promise.all([listBrands(), readBrandCats()]);
  return { rows: names.map((name) => ({ name, categoryId: map[name] ?? null })), hasCategory: true };
}
export async function createBrand(name: string, categoryId: string | null = null) {
  const { error } = await (supabase as any).from("brands").insert({ name });
  if (error) throw error;
  if (categoryId) await setBrandCategory(name, categoryId);
}
export async function setBrandCategory(name: string, categoryId: string | null) {
  if (await hasBrandCategoryColumn()) {
    const { error } = await (supabase as any).from("brands").update({ category_id: categoryId }).eq("name", name);
    if (error) throw error;
    return;
  }
  await updateBrandCats((map) => {
    if (categoryId) map[name] = categoryId;
    else delete map[name];
  });
}
export async function renameBrand(oldName: string, newName: string) {
  await (supabase as any).from("brands").update({ name: newName }).eq("name", oldName);
  await supabase.from("products").update({ brand: newName }).eq("brand", oldName);
  if (oldName !== newName && !(await hasBrandCategoryColumn())) {
    await updateBrandCats((map) => {
      if (map[oldName]) map[newName] = map[oldName];
      delete map[oldName];
    }).catch(() => {});
  }
}
export async function deleteBrand(name: string) {
  await supabase.from("products").update({ brand: "" }).eq("brand", name);
  await (supabase as any).from("brands").delete().eq("name", name);
  if (!(await hasBrandCategoryColumn())) {
    await updateBrandCats((map) => {
      delete map[name];
    }).catch(() => {});
  }
}

/** Busca todas as linhas em lotes de 1.000 (o banco corta cada resposta em 1.000 linhas). */
async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const size = 1000;
  const all: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < size) return all;
  }
}

// ---------- Clients ----------
export async function listClients(): Promise<Client[]> {
  const rows = await fetchAllRows((from, to) =>
    supabase.from("clients").select("*").order("created_at", { ascending: false }).order("id").range(from, to),
  );
  return rows.map(mapClient);
}
export type UpsertClientResult = Client & { existed?: boolean; duplicateOf?: Client };

export async function upsertClient(
  c: Partial<Client> & { name: string; whatsapp: string },
): Promise<UpsertClientResult> {
  const payload = {
    name: formatPersonName(c.name),
    whatsapp: c.whatsapp,
    email: c.email || "",
    cpf: c.cpf || "",
    cep: c.cep || "",
    street: c.street || "",
    number: c.number || "",
    complement: c.complement || "",
    reference: c.reference || "",
    neighborhood: c.neighborhood || "",
    city: c.city || "",
    state: c.state || "",
  };

  const existing = await findClientByPhone(digitsOnly(c.whatsapp || ""));

  if (c.id) {
    const { data, error } = await supabase.from("clients").update(payload).eq("id", c.id).select().maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Cliente não encontrado para atualização");
    const updated = mapClient(data);
    // O mesmo WhatsApp em outro cadastro é um duplicado antigo: não bloqueia a
    // edição do pedido. Devolvemos o cadastro conflictante para quem salva avisar.
    return existing && existing.id !== c.id ? { ...updated, duplicateOf: existing } : updated;
  }

  if (existing) {
    // Reaproveita o cliente existente, preenchendo apenas campos vazios
    const merged: Record<string, string> = {};
    for (const [k, v] of Object.entries(payload)) {
      const current = (existing as any)[k];
      if (v && String(v).trim()) merged[k] = String(v);
      else if (current) merged[k] = String(current);
    }
    const { data, error } = await supabase
      .from("clients")
      .update(merged as any)
      .eq("id", existing.id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return { ...mapClient(data ?? existing), existed: true };
  }

  const { data, error } = await supabase.from("clients").insert(payload).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Falha ao inserir cliente");
  return mapClient(data);
}

export async function setClientGoogleContact(clientId: string, syncedAt: number | null): Promise<Client> {
  const { data, error } = await supabase
    .from("clients")
    .update({ last_google_sync_at: syncedAt ? new Date(syncedAt).toISOString() : null } as any)
    .eq("id", clientId)
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Cliente não encontrado");
  return mapClient(data);
}

export async function deleteClient(id: string) {
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) throw error;
}
export async function findClientByPhone(digits: string): Promise<Client | null> {
  const clean = digitsOnly(digits || "");
  if (clean.length < 8) return null;
  const tail = clean.slice(-8);
  const { data } = await supabase.from("clients").select("*").ilike("whatsapp", `%${tail}%`).limit(20);
  const match = (data ?? []).find((r: any) => {
    const d = digitsOnly(r.whatsapp || "");
    return d === clean || d.slice(-8) === tail;
  });
  return match ? mapClient(match) : null;
}

// ---------- Orders ----------
const ORDER_COLUMNS = "*, order_items(*, products(image)), deliverers(name), whatsapp_template";
const mapOrderRow = (r: any): Order =>
  mapOrder(
    r,
    (r.order_items ?? [])
      .map(mapOrderItem)
      .sort((a: OrderItem, b: OrderItem) => (a.id ?? "").localeCompare(b.id ?? "")),
    [],
  );

/** Todos os pedidos, do mais novo ao mais antigo; depois da primeira vez, baixa só os que mudaram. */
export const listOrders: () => Promise<Order[]> = createOrdersSync<Order>({
  stamps: () =>
    fetchAllRows<OrderStamp>((from, to) =>
      supabase
        .from("orders")
        .select("id, updated_at, order_items(id, quantity, price, line_total)")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  all: async () => {
    const data = await fetchAllRows<any>((from, to) =>
      supabase
        .from("orders")
        .select(ORDER_COLUMNS)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    );
    return data.map(mapOrderRow);
  },
  byIds: async (ids) => {
    const { data, error } = await supabase.from("orders").select(ORDER_COLUMNS).in("id", ids);
    if (error) throw error;
    return (data ?? []).map(mapOrderRow);
  },
});

export type OrderInput = {
  clientId?: string | null;
  clientName: string;
  clientPhone: string;
  items: OrderItem[];
  discountType: DiscountType;
  discountValue: number;
  deliveryFee?: number;
  status?: Order["status"];
  notes?: string;
  paymentMethod?: PaymentMethod | null;
  installments?: number | null;
  deliveryType?: "standard" | "motoboy" | null;
  trackingCode?: string;
  clientEmail?: string;
  clientCpf?: string;
  deliveryCep?: string;
  deliveryStreet?: string;
  deliveryNumber?: string;
  deliveryComplement?: string;
  deliveryNeighborhood?: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryReference?: string;
  /** Ponto de retirada escolhido (o banco só grava em pedido por transportadora). */
  pickupPoint?: PickupChoice | null;
  createdAt?: number | null;
  deliveryDate?: string | null;
  whatsapp_template?: string | null;
  origin?: "site" | "link";
  couponCode?: string | null;
  /** Pedido por link: libera "Pagar na entrega" para o cliente. */
  allowPayOnDelivery?: boolean;
  /** Novo pedido do admin que o cliente já pagou: nasce como pago. */
  paid?: boolean;
};

export async function createOrder(input: OrderInput): Promise<Order> {
  const items = input.items.map((it) => ({
    ...it,
    itemDiscountType: it.itemDiscountType ?? "none",
    itemDiscountValue: it.itemDiscountValue ?? 0,
    lineTotal: computeLineTotal(it),
  }));

  const { subtotal, discountAmount, deliveryFee, total } = computeOrderTotals(
    items,
    input.discountType,
    input.discountValue,
    input.deliveryFee ?? 0,
  );

  const orderRow = {
    client_id: input.clientId ?? null,
    client_name: formatPersonName(input.clientName),
    client_phone: input.clientPhone,
    status: (input.status ?? "pending") as any,
    subtotal,
    total,
    discount_type: input.discountType,
    discount_value: input.discountValue,
    discount_amount: discountAmount,
    delivery_fee: deliveryFee,
    notes: input.notes ?? "",
    payment_method: input.paymentMethod ?? null,
    installments: input.paymentMethod === "cartao" ? (input.installments ?? 1) : null,
    payment_method_2: null,
    amount_2: null,
    installments_2: null,
    delivery_type: input.deliveryType ?? null,
    tracking_code: input.deliveryType === "standard" ? input.trackingCode?.trim() || null : null,
    client_email: input.clientEmail ?? "",
    client_cpf: input.clientCpf ?? "",
    delivery_cep: input.deliveryCep ?? "",
    delivery_street: input.deliveryStreet ?? "",
    delivery_number: input.deliveryNumber ?? "",
    delivery_complement: input.deliveryComplement ?? "",
    delivery_neighborhood: input.deliveryNeighborhood ?? "",
    delivery_city: input.deliveryCity ?? "",
    delivery_state: input.deliveryState ?? "",
    delivery_reference: input.deliveryReference ?? "",
    delivery_date: input.deliveryDate ?? null,
    whatsapp_template: (await getAppSettings()).whatsappTemplate,
    origin: input.origin ?? "site",
    coupon_code: input.couponCode ?? null,
    ...(input.deliveryType === "standard" && input.pickupPoint ? { pickup_point: input.pickupPoint } : {}),
    ...(input.createdAt ? { created_at: new Date(input.createdAt).toISOString() } : {}),
  };

  const itemRows = items.map((it) => ({
    product_id: it.productId ?? null,
    name: it.name,
    price: it.price,
    quantity: it.quantity,
    variant: it.variant ?? "box",
    doses_per_unit: it.dosesPerUnit,
    weeks_per_dose: it.weeksPerDose,
    item_discount_type: it.itemDiscountType ?? "none",
    item_discount_value: it.itemDiscountValue ?? 0,
    line_total: it.lineTotal ?? 0,
    list_price: it.listPrice ?? null,
  }));

  const { data: orderId, error } = await (supabase as any).rpc("create_order_with_items", {
    p_order: orderRow,
    p_items: itemRows,
  });
  if (error) throw error;
  if (!orderId) throw new Error("O banco não confirmou a criação do pedido");
  if (input.allowPayOnDelivery) {
    const { error: eLib } = await (supabase as any)
      .from("orders")
      .update({ allow_pay_on_delivery: true })
      .eq("id", orderId);
    if (eLib) throw eLib;
  }
  if (input.paid) {
    // Já pago: grava pago com o total que o banco calculou (o cupom pode mudar o valor).
    const { data: t } = await (supabase as any).from("orders").select("total").eq("id", orderId).maybeSingle();
    const { error: ePago } = await (supabase as any)
      .from("orders")
      .update({ payment_received: true, paid_amount: t?.total ?? total, paid_at: new Date().toISOString() })
      .eq("id", orderId);
    if (ePago) throw ePago;
  }

  // Relê o pedido criado para obter campos gerados pelo banco (ex.: secure_token).
  const { data: fresh } = await supabase
    .from("orders")
    .select("*, order_items(*, products(image))")
    .eq("id", orderId)
    .maybeSingle();

  if (fresh) {
    // O cliente não lê order_items direto (tem o custo): nesse caso valem os itens que ele acabou de enviar.
    const saved = ((fresh as any).order_items ?? []).map(mapOrderItem);
    return mapOrder(fresh, saved.length ? saved : items);
  }

  return mapOrder({ id: orderId, ...orderRow, created_at: orderRow.created_at ?? new Date().toISOString() }, items);
}

export async function updateOrderStatus(id: string, status: Order["status"], trackingCode?: string) {
  // Código de rastreio informado junto: grava na mesma atualização do status.
  const patch = trackingCode === undefined ? { status } : { status, tracking_code: trackingCode.trim() || null };
  const { error } = await supabase.from("orders").update(patch).eq("id", id);
  if (error) throw error;
}

/** Expedição: marca (ou desmarca) o pedido como separado. Só vale enquanto ele está em Confirmado. */
export async function setOrderPicked(id: string, pickedItems: string | null) {
  const { data, error } = await (supabase as any)
    .from("orders")
    .update({ picked_items: pickedItems })
    .eq("id", id)
    .eq("status", "confirmed")
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("O pedido não está mais em Confirmado");
}

/** Expedição: despacha só se o pedido ainda estiver em Confirmado, para não repetir o envio. */
export async function dispatchOrder(id: string, trackingCode: string) {
  const { data, error } = await supabase
    .from("orders")
    .update({ status: "dispatched", tracking_code: trackingCode.trim() || null })
    .eq("id", id)
    .eq("status", "confirmed")
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("O pedido não está mais em Confirmado");
}

/** Expedição: pedidos que saíram hoje (despachados ou com o motoboy). */
export async function listSentToday(): Promise<string[]> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("order_status_history")
    .select("order_id, created_at")
    .in("status", ["dispatched", "delivering"])
    .gte("created_at", start.toISOString())
    .order("created_at", { ascending: false });
  if (error) throw error;
  return [...new Set((data ?? []).map((r: any) => r.order_id as string))];
}

export async function updateOrderFollowUp(id: string, done: boolean) {
  const { error } = await supabase.from("orders").update({ follow_up_done: done }).eq("id", id);
  if (error) throw error;
}

export async function listCustomFollowUps(): Promise<CustomFollowUp[]> {
  const { data, error } = await supabase.from("custom_follow_ups").select("*").order("due_at");
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    clientId: r.client_id,
    clientName: r.client_name,
    clientPhone: r.client_phone,
    dueAt: new Date(r.due_at).getTime(),
    note: r.note ?? undefined,
    templateId: r.template_id ?? undefined,
    done: r.done,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function upsertCustomFollowUp(f: CustomFollowUp): Promise<void> {
  const { error } = await supabase.from("custom_follow_ups").upsert({
    id: f.id,
    client_id: f.clientId ?? null,
    client_name: f.clientName.trim(),
    client_phone: digitsOnly(f.clientPhone),
    due_at: new Date(f.dueAt).toISOString(),
    note: f.note?.trim() || null,
    template_id: f.templateId || null,
    done: !!f.done,
  });
  if (error) throw error;
}

export async function deleteCustomFollowUp(id: string): Promise<void> {
  const { error } = await supabase.from("custom_follow_ups").delete().eq("id", id);
  if (error) throw error;
}

export async function updateCustomFollowUpDone(id: string, done: boolean): Promise<void> {
  const { error } = await supabase.from("custom_follow_ups").update({ done }).eq("id", id);
  if (error) throw error;
}

// A tabela internal_notes ainda não está nos tipos gerados do banco.
const internalNotes = () => (supabase as any).from("internal_notes");

export async function listInternalNotes(): Promise<InternalNote[]> {
  const { data, error } = await internalNotes().select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    body: r.body,
    clientId: r.client_id,
    clientName: r.client_name,
    clientPhone: r.client_phone,
    dueDate: r.due_date,
    done: r.done,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function upsertInternalNote(n: InternalNote): Promise<void> {
  const { error } = await internalNotes().upsert({
    id: n.id,
    body: n.body.trim(),
    client_id: n.clientId ?? null,
    client_name: n.clientName?.trim() || null,
    client_phone: n.clientPhone ? digitsOnly(n.clientPhone) : null,
    due_date: n.dueDate || null,
    done: n.done,
  });
  if (error) throw error;
}

export async function deleteInternalNote(id: string): Promise<void> {
  const { error } = await internalNotes().delete().eq("id", id);
  if (error) throw error;
}

export async function updateInternalNoteDone(id: string, done: boolean): Promise<void> {
  const { error } = await internalNotes().update({ done }).eq("id", id);
  if (error) throw error;
}

export async function deleteOrder(id: string) {
  const { error } = await supabase.from("orders").delete().eq("id", id);
  if (error) throw error;
}

/** Atualiza campos do pedido e substitui a lista de itens. */
/** Quanto já entrou no pedido: pago = o total; pago em parte = paid_amount; senão 0. */
export function paidSoFar(o: { total: number; paymentReceived?: boolean; paidAmount?: number | null }): number {
  if (o.paymentReceived) return Number(o.total) || 0;
  return Math.max(0, Number(o.paidAmount ?? 0));
}

/** Resultado de editar um pedido que já tinha pagamento: quanto falta cobrar ou sobra para devolver. */
export type OrderPaymentAdjust = { paid: number; falta: number; sobra: number };

export async function updateOrder(id: string, input: OrderInput): Promise<OrderPaymentAdjust> {
  // Como estava o pagamento antes de editar (para cobrar só a diferença, igual à extensão).
  const { data: antes, error: eAntes } = await (supabase as any)
    .from("orders")
    .select("total, payment_received, paid_amount, paid_at")
    .eq("id", id)
    .single();
  if (eAntes) throw eAntes;
  const items = input.items.map((it) => ({
    ...it,
    itemDiscountType: it.itemDiscountType ?? "none",
    itemDiscountValue: it.itemDiscountValue ?? 0,
    lineTotal: computeLineTotal(it),
  }));
  const { subtotal, discountAmount, deliveryFee, total } = computeOrderTotals(
    items,
    input.discountType,
    input.discountValue,
    input.deliveryFee ?? 0,
  );

  const { error } = await supabase
    .from("orders")
    .update({
      client_id: input.clientId ?? null,
      client_name: formatPersonName(input.clientName),
      client_phone: input.clientPhone,
      status: (input.status ?? "pending") as any,
      subtotal,
      total,
      discount_type: input.discountType,
      discount_value: input.discountValue,
      discount_amount: discountAmount,
      delivery_fee: deliveryFee,
      notes: input.notes ?? "",
      payment_method: input.paymentMethod ?? null,
      installments: input.paymentMethod === "cartao" ? (input.installments ?? 1) : null,
      payment_method_2: null,
      amount_2: null,
      installments_2: null,
      delivery_type: input.deliveryType ?? null,
      tracking_code: input.deliveryType === "standard" ? input.trackingCode?.trim() || null : null,
      client_email: input.clientEmail ?? "",
      client_cpf: input.clientCpf ?? "",
      delivery_cep: input.deliveryCep ?? "",
      delivery_street: input.deliveryStreet ?? "",
      delivery_number: input.deliveryNumber ?? "",
      delivery_complement: input.deliveryComplement ?? "",
      delivery_neighborhood: input.deliveryNeighborhood ?? "",
      delivery_city: input.deliveryCity ?? "",
      delivery_state: input.deliveryState ?? "",
      delivery_reference: input.deliveryReference ?? "",
      delivery_date: input.deliveryDate ?? null,
      origin: input.origin ?? "site",
      ...(input.createdAt ? { created_at: new Date(input.createdAt).toISOString() } : {}),
    })
    .eq("id", id);

  if (error) throw error;
  if (input.allowPayOnDelivery !== undefined) {
    const { error: eLib } = await (supabase as any)
      .from("orders")
      .update({ allow_pay_on_delivery: input.allowPayOnDelivery })
      .eq("id", id);
    if (eLib) throw eLib;
  }

  // Substitui os itens: apaga os antigos e re-insere.
  const { error: eDel } = await supabase.from("order_items").delete().eq("order_id", id);
  if (eDel) throw eDel;

  if (items.length) {
    const rows = items.map((it) => ({
      order_id: id,
      product_id: it.productId ?? null,
      name: it.name,
      price: it.price,
      quantity: it.quantity,
      variant: it.variant ?? "unit",
      doses_per_unit: it.dosesPerUnit,
      weeks_per_dose: it.weeksPerDose,
      item_discount_type: it.itemDiscountType ?? "none",
      item_discount_value: it.itemDiscountValue ?? 0,
      line_total: it.lineTotal ?? 0,
      list_price: it.listPrice ?? null,
    }));
    const { error: eIns } = await supabase.from("order_items").insert(rows);
    if (eIns) throw eIns;
  }

  // Pedido que já tinha pagamento: mais caro = "pago em parte" (o Pix e a rota cobram só a diferença);
  // pago em parte que agora cabe no que entrou volta a "pago"; mais barato continua pago (sobra para devolver).
  const paid = paidSoFar({
    total: Number(antes.total),
    paymentReceived: !!antes.payment_received,
    paidAmount: antes.paid_amount == null ? null : Number(antes.paid_amount),
  });
  if (paid <= 0) return { paid: 0, falta: 0, sobra: 0 };
  const cents = (v: number) => Math.round(v * 100) / 100;
  if (total > paid + 0.009) {
    const { error: eP } = await (supabase as any)
      .from("orders")
      .update({ payment_received: false, paid_amount: paid, paid_at: antes.paid_at ?? new Date().toISOString() })
      .eq("id", id);
    if (eP) throw eP;
    const { error: eS } = await (supabase as any)
      .from("delivery_route_stops")
      .update({ amount: cents(total - paid) })
      .eq("order_id", id)
      .eq("done", false);
    if (eS) throw eS;
  } else if (!antes.payment_received) {
    const { error: eP } = await (supabase as any)
      .from("orders")
      .update({ payment_received: true, paid_amount: paid })
      .eq("id", id);
    if (eP) throw eP;
  }
  return { paid, falta: Math.max(0, cents(total - paid)), sobra: Math.max(0, cents(paid - total)) };
}

/** Recalcula totais e persiste; útil ao editar descontos */
export async function updateOrderDiscount(
  id: string,
  items: OrderItem[],
  discountType: DiscountType,
  discountValue: number,
) {
  const withLines = items.map((it) => ({ ...it, lineTotal: computeLineTotal(it) }));
  const { subtotal, discountAmount, total } = computeOrderTotals(withLines, discountType, discountValue);

  const { error: eOrder } = await supabase
    .from("orders")
    .update({
      subtotal,
      total,
      discount_type: discountType,
      discount_value: discountValue,
      discount_amount: discountAmount,
    })
    .eq("id", id);
  if (eOrder) throw eOrder;

  for (const it of withLines) {
    if (!it.id) continue;
    const { error: eItem } = await supabase
      .from("order_items")
      .update({
        item_discount_type: it.itemDiscountType ?? "none",
        item_discount_value: it.itemDiscountValue ?? 0,
        line_total: it.lineTotal ?? 0,
        price: it.price,
        quantity: it.quantity,
      })
      .eq("id", it.id);
    if (eItem) throw eItem;
  }
}

// ---------- Área do cliente logado ----------
export async function getMyClient(): Promise<Client | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("clients").select("*").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  return data ? mapClient(data) : null;
}

// Sanitização/validação defensiva para dados pessoais (LGPD: minimização + integridade)
function sanitizeName(v: string): string {
  const cleaned = v.replace(/[\u0000-\u001F\u007F<>]/g, "").trim();
  if (cleaned.length < 1) throw new Error("Nome inválido");
  return cleaned.slice(0, 120);
}
function sanitizeWhatsapp(v: string): string {
  const digits = v.replace(/\D/g, "").slice(0, 15);
  if (digits.length && digits.length < 10) throw new Error("WhatsApp inválido");
  return digits;
}

export async function updateMyClient(patch: Partial<Client>): Promise<Client> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const row: any = {};
  if (patch.name != null) row.name = sanitizeName(patch.name);
  if (patch.whatsapp != null) row.whatsapp = sanitizeWhatsapp(patch.whatsapp);
  if (patch.email != null) row.email = patch.email;
  if (patch.cpf != null) row.cpf = patch.cpf;
  if (patch.cep != null) row.cep = patch.cep;
  if (patch.street != null) row.street = patch.street;
  if (patch.number != null) row.number = patch.number;
  if (patch.complement != null) row.complement = patch.complement;
  if (patch.reference != null) row.reference = patch.reference;
  if (patch.neighborhood != null) row.neighborhood = patch.neighborhood;
  if (patch.city != null) row.city = patch.city;
  if (patch.state != null) row.state = patch.state;

  if (Object.keys(row).length === 0) {
    const existing = await getMyClient();
    if (!existing) throw new Error("Ficha de cliente não encontrada");
    return existing;
  }

  // Garante que a ficha exista (usuários criados antes do cadastro completo).
  const current = await getMyClient();
  if (!current) {
    const { data: created, error: insErr } = await supabase
      .from("clients")
      .insert({
        ...row,
        user_id: user.id,
        name: row.name ?? sanitizeName(user.email?.split("@")[0] ?? "Cliente"),
        whatsapp: row.whatsapp ?? "",
      })
      .select()
      .single();
    if (insErr) throw insErr;
    return mapClient(created);
  }

  const { data, error } = await supabase.from("clients").update(row).eq("user_id", user.id).select().single();
  if (error) throw error;
  return mapClient(data);
}

/** Garante que o usuário logado tenha uma ficha de cliente; cria se não existir. */
export async function ensureMyClient(fallback: { name: string; whatsapp: string }): Promise<Client> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");
  const existing = await getMyClient();
  if (existing) return existing;
  const safeName = sanitizeName(fallback.name || (user.email?.split("@")[0] ?? "Cliente"));
  const safePhone = sanitizeWhatsapp(fallback.whatsapp ?? "");
  const { data, error } = await supabase
    .from("clients")
    .insert({ user_id: user.id, name: safeName, whatsapp: safePhone })
    .select()
    .single();
  if (error) throw error;
  return mapClient(data);
}

export async function listMyOrders(): Promise<Order[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const client = await getMyClient();
  if (!client) return [];
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*, products(image))")
    .eq("client_id", client.id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  // Itens sem o preço de custo. Enquanto o banco não tiver a função, valem os que vieram no pedido.
  const { data: own, error: eOwn } = await (supabase as any).rpc("my_order_items");
  if (eOwn && eOwn.code !== "PGRST202") throw eOwn;
  return (data ?? []).map((r: any) =>
    mapOrder(
      r,
      (eOwn ? (r.order_items ?? []) : (own ?? []).filter((i: any) => i.order_id === r.id))
        .map(mapOrderItem)
        .sort((a: OrderItem, b: OrderItem) => (a.id ?? "").localeCompare(b.id ?? "")),
    ),
  );
}

// ---------- Favoritos ----------
export async function listFavorites(): Promise<Favorite[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase.from("favorites").select("*").eq("user_id", user.id);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    productId: r.product_id,
    createdAt: new Date(r.created_at).getTime(),
  }));
}
export async function addFavorite(productId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Faça login para favoritar");
  const { error } = await supabase.from("favorites").insert({ user_id: user.id, product_id: productId });
  if (error && !`${error.message}`.includes("duplicate")) throw error;
}
export async function removeFavorite(productId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("favorites").delete().eq("user_id", user.id).eq("product_id", productId);
}

// ---------- Deliverers ----------
export async function listDeliverers(): Promise<Deliverer[]> {
  const { data, error } = await (supabase as any).from("deliverers").select("*").order("name", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapDeliverer);
}
export async function upsertDeliverer(d: Partial<Deliverer> & { name: string }): Promise<Deliverer> {
  const row: any = { name: d.name, phone: d.phone ?? "", active: d.active ?? true };
  if (d.userId !== undefined) row.user_id = d.userId || null;

  if (d.id) {
    const { data, error } = await (supabase as any).from("deliverers").update(row).eq("id", d.id).select().single();
    if (error) throw error;
    return mapDeliverer(data);
  }
  const { data, error } = await (supabase as any).from("deliverers").insert(row).select().single();
  if (error) throw error;
  return mapDeliverer(data);
}
export async function deleteDeliverer(id: string) {
  const { error } = await (supabase as any).from("deliverers").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Order: delivery + payment ----------
export async function assignOrderDeliverer(orderId: string, delivererId: string | null) {
  const { error } = await (supabase as any).from("orders").update({ deliverer_id: delivererId }).eq("id", orderId);
  if (error) throw error;
}
export async function markOrderPayment(orderId: string, received: boolean, method?: PaymentMethod | null) {
  const patch: any = { payment_received: received };
  if (method !== undefined) patch.payment_method = method;

  const { error } = await (supabase as any).from("orders").update(patch).eq("id", orderId);
  if (error) throw error;
}

// ---------- Settings ----------
export async function getAppSettings(): Promise<AppSettings> {
  // A tabela inteira só o admin lê (SQL 41). Loja, checkout e rota recebem só os campos que usam.
  const { data, error } = await (supabase as any).from("app_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  let d: any = data;
  if (!d) {
    const { data: pub, error: ePub } = await (supabase as any).rpc("public_app_settings");
    if (ePub) throw ePub;
    d = pub ?? {};
  }
  return {
    id: d.id,
    feeCredit1x: Number(d.fee_credit_1x ?? 0),
    feeCredit2x: Number(d.fee_credit_2x ?? 0),
    feeCredit3x: Number(d.fee_credit_3x ?? 0),
    feeCredit4x: Number(d.fee_credit_4x ?? 0),
    feeCredit5x: Number(d.fee_credit_5x ?? 0),
    feeCredit6x: Number(d.fee_credit_6x ?? 0),
    feeCredit7x: Number(d.fee_credit_7x ?? 0),
    feeCredit8x: Number(d.fee_credit_8x ?? 0),
    feeCredit9x: Number(d.fee_credit_9x ?? 0),
    feeCredit10x: Number(d.fee_credit_10x ?? 0),
    feeCredit11x: Number(d.fee_credit_11x ?? 0),
    feeCredit12x: Number(d.fee_credit_12x ?? 0),
    feeDebit: Number(d.fee_debit ?? 0),
    whatsappTemplate: d.whatsapp_template ?? null,
    orderLinkTemplate: d.order_link_template ?? null,
    pixKey: d.pix_key ?? "",
    pixName: d.pix_name ?? "",
    pixCity: d.pix_city ?? "",
    feeMessageHeader: d.fee_message_header ?? null,
    feeMessageFooter: d.fee_message_footer ?? null,
    showLowStock: d.show_low_stock ?? true,
    catalogHiddenRows: splitHiddenRows(d.catalog_hidden_rows).rows,
    heroBanner: splitHiddenRows(d.catalog_hidden_rows).heroBanner,
    catalogHiddenTabs: Array.isArray(d.catalog_hidden_tabs) ? d.catalog_hidden_tabs : [],
    updatedAt: d.updated_at,
  };
}

export async function updateAppSettings(patch: Partial<Omit<AppSettings, "id" | "updatedAt">>): Promise<void> {
  const row: any = {};
  if (patch.feeCredit1x !== undefined) row.fee_credit_1x = patch.feeCredit1x;
  if (patch.feeCredit2x !== undefined) row.fee_credit_2x = patch.feeCredit2x;
  if (patch.feeCredit3x !== undefined) row.fee_credit_3x = patch.feeCredit3x;
  if (patch.feeCredit4x !== undefined) row.fee_credit_4x = patch.feeCredit4x;
  if (patch.feeCredit5x !== undefined) row.fee_credit_5x = patch.feeCredit5x;
  if (patch.feeCredit6x !== undefined) row.fee_credit_6x = patch.feeCredit6x;
  if (patch.feeCredit7x !== undefined) row.fee_credit_7x = patch.feeCredit7x;
  if (patch.feeCredit8x !== undefined) row.fee_credit_8x = patch.feeCredit8x;
  if (patch.feeCredit9x !== undefined) row.fee_credit_9x = patch.feeCredit9x;
  if (patch.feeCredit10x !== undefined) row.fee_credit_10x = patch.feeCredit10x;
  if (patch.feeCredit11x !== undefined) row.fee_credit_11x = patch.feeCredit11x;
  if (patch.feeCredit12x !== undefined) row.fee_credit_12x = patch.feeCredit12x;
  if (patch.feeDebit !== undefined) row.fee_debit = patch.feeDebit;
  if (patch.whatsappTemplate !== undefined) row.whatsapp_template = patch.whatsappTemplate;
  if (patch.orderLinkTemplate !== undefined) row.order_link_template = patch.orderLinkTemplate;
  if (patch.pixKey !== undefined) row.pix_key = patch.pixKey;
  if (patch.pixName !== undefined) row.pix_name = patch.pixName;
  if (patch.pixCity !== undefined) row.pix_city = patch.pixCity;
  if (patch.feeMessageHeader !== undefined) row.fee_message_header = patch.feeMessageHeader;
  if (patch.feeMessageFooter !== undefined) row.fee_message_footer = patch.feeMessageFooter;
  if (patch.showLowStock !== undefined) row.show_low_stock = patch.showLowStock;
  if (patch.catalogHiddenRows !== undefined || patch.heroBanner !== undefined) {
    // As duas escolhas moram na mesma lista: o que não veio no pedido é mantido como está.
    const { data: cur } = await (supabase as any).from("app_settings").select("catalog_hidden_rows").eq("id", 1).maybeSingle();
    const now = splitHiddenRows(cur?.catalog_hidden_rows);
    row.catalog_hidden_rows = joinHiddenRows(patch.catalogHiddenRows ?? now.rows, patch.heroBanner ?? now.heroBanner);
  }
  if (patch.catalogHiddenTabs !== undefined) row.catalog_hidden_tabs = patch.catalogHiddenTabs;

  const { error } = await supabase.from("app_settings").update(row).eq("id", 1);
  if (error) throw error;
}

// ---------- Delivery Configs ----------
export async function listDeliveryConfigs(): Promise<DeliveryConfig[]> {
  const { data, error } = await (supabase as any).from("delivery_configs").select("*").order("city_name");
  if (error) throw error;
  return (data ?? []).map(mapDeliveryConfig);
}

export async function upsertDeliveryConfig(c: Partial<DeliveryConfig>): Promise<DeliveryConfig> {
  const row: Record<string, unknown> = {};

  if (c.cityName !== undefined) row.city_name = c.cityName.trim();
  if (c.state !== undefined) row.state = c.state.trim().toUpperCase();
  if (c.isFree !== undefined) row.is_free = c.isFree;
  if (c.fee !== undefined || c.isFree !== undefined) row.fee = c.isFree ? 0 : Math.max(0, Number(c.fee ?? 0));
  if (c.isActive !== undefined) row.is_active = c.isActive;

  if (c.id) {
    const { data, error } = await (supabase as any)
      .from("delivery_configs")
      .update(row)
      .eq("id", c.id)
      .select()
      .single();
    if (error) throw error;
    return mapDeliveryConfig(data);
  }
  const { data, error } = await (supabase as any)
    .from("delivery_configs")
    .insert({ is_active: true, ...row })
    .select()
    .single();
  if (error) throw error;
  return mapDeliveryConfig(data);
}

export async function deleteDeliveryConfig(id: string) {
  const { error } = await (supabase as any).from("delivery_configs").delete().eq("id", id);
  if (error) throw error;
}

// ---------- New Delivery System ----------

// Definitions at the top of file now.

function mapDeliveryRule(r: any): DeliveryRule {
  return {
    id: r.id,
    city: r.city,
    region: r.region,
    ruleType: r.rule_type,
    maxDistanceKm: r.max_distance_km ? Number(r.max_distance_km) : null,
    fee: Number(r.fee),
    carrierFee: r.carrier_fee == null ? null : Number(r.carrier_fee),
    priority: Number(r.priority),
    isActive: !!r.is_active,
    createdAt: new Date(r.created_at).getTime(),
  };
}

function mapDeliveryBase(r: any): DeliveryBase {
  return {
    id: r.id,
    address: r.address,
    cep: r.cep,
    number: r.number,
    complement: r.complement,
    city: r.city,
    state: r.state,
    latitude: r.latitude ? Number(r.latitude) : null,
    longitude: r.longitude ? Number(r.longitude) : null,
    baseFee: Number(r.base_fee ?? 0),
    kmRate: Number(r.km_rate ?? 0),
    minFee: Number(r.min_fee ?? 0),
    updatedAt: r.updated_at ?? null,
  };
}

export async function listDeliveryRules(): Promise<DeliveryRule[]> {
  const { data, error } = await supabase.from("delivery_rules").select("*").order("priority", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapDeliveryRule);
}

export async function upsertDeliveryRule(rule: Partial<DeliveryRule>): Promise<DeliveryRule> {
  const row = {
    city: rule.city,
    region: rule.region,
    rule_type: rule.ruleType,
    max_distance_km: rule.maxDistanceKm,
    fee: rule.fee,
    ...(rule.carrierFee !== undefined ? { carrier_fee: rule.carrierFee } : {}),
    priority: rule.priority,
    is_active: rule.isActive,
  };
  if (rule.id) {
    const { data, error } = await supabase.from("delivery_rules").update(row).eq("id", rule.id).select().single();
    if (error) throw error;
    return mapDeliveryRule(data);
  }
  const { data, error } = await supabase
    .from("delivery_rules")
    .insert({ ...row, city: rule.city ?? "" })
    .select()
    .single();
  if (error) throw error;
  return mapDeliveryRule(data);
}

export async function deleteDeliveryRule(id: string) {
  const { error } = await supabase.from("delivery_rules").delete().eq("id", id);
  if (error) throw error;
}

export async function getDeliveryBase(): Promise<DeliveryBase> {
  const { data, error } = await supabase.from("delivery_base").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  if (!data)
    return {
      id: 1,
      address: null,
      cep: null,
      number: null,
      complement: null,
      city: null,
      state: null,
      latitude: null,
      longitude: null,
      baseFee: 0,
      kmRate: 0,
      minFee: 0,
      updatedAt: null,
    };
  return mapDeliveryBase(data);
}

export async function updateDeliveryBase(base: Partial<DeliveryBase>): Promise<DeliveryBase> {
  const row = {
    address: base.address,
    cep: base.cep,
    number: base.number,
    complement: base.complement,
    city: base.city,
    state: base.state,
    latitude: base.latitude,
    longitude: base.longitude,
    base_fee: base.baseFee,
    km_rate: base.kmRate,
    min_fee: base.minFee,
  };
  const { data, error } = await supabase.from("delivery_base").update(row).eq("id", 1).select().single();
  if (error) throw error;
  return mapDeliveryBase(data);
}

// ---------- Coupons ----------
export type Coupon = {
  id: string;
  code: string;
  type: "free_shipping" | "amount" | "percent";
  value: number;
  maxUses: number | null;
  usedCount: number;
  active: boolean;
  minSubtotal: number | null;
  deliveryScope: "any" | "motoboy" | "carrier";
} & CouponExtraRules;
export async function listCoupons(): Promise<Coupon[]> {
  const { data, error } = await (supabase as any).from("coupons").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    code: r.code,
    type: r.type,
    value: Number(r.value) || 0,
    maxUses: r.max_uses,
    usedCount: r.used_count,
    active: !!r.active,
    minSubtotal: r.min_subtotal != null ? Number(r.min_subtotal) : null,
    deliveryScope: r.delivery_scope ?? "any",
    startsOn: r.starts_on ?? null,
    endsOn: r.ends_on ?? null,
    perClient: r.per_client ?? null,
    firstPurchase: !!r.first_purchase,
  }));
}
export async function upsertCoupon(c: Partial<Coupon>) {
  const row: any = {};
  if (c.code !== undefined) row.code = c.code.trim().toUpperCase();
  if (c.type !== undefined) row.type = c.type;
  if (c.value !== undefined) row.value = c.value;
  if (c.maxUses !== undefined) row.max_uses = c.maxUses;
  if (c.active !== undefined) row.active = c.active;
  if (c.minSubtotal !== undefined) row.min_subtotal = c.minSubtotal;
  if (c.deliveryScope !== undefined) row.delivery_scope = c.deliveryScope;
  if (c.startsOn !== undefined) row.starts_on = c.startsOn;
  if (c.endsOn !== undefined) row.ends_on = c.endsOn;
  if (c.perClient !== undefined) row.per_client = c.perClient;
  if (c.firstPurchase !== undefined) row.first_purchase = c.firstPurchase;
  const q = c.id
    ? (supabase as any).from("coupons").update(row).eq("id", c.id)
    : (supabase as any).from("coupons").insert(row);
  const { error } = await q;
  if (error) throw error;
}
export async function deleteCoupon(id: string) {
  const { error } = await (supabase as any).from("coupons").delete().eq("id", id);
  if (error) throw error;
}
export async function validateCoupon(code: string): Promise<
  | ({
      ok: true;
      code: string;
      type: Coupon["type"];
      value: number;
      minSubtotal: number | null;
      deliveryScope: Coupon["deliveryScope"];
    } & CouponExtraRules)
  | { ok: false; error: string }
> {
  const { data, error } = await (supabase as any).rpc("validate_coupon", { _code: code });
  if (error) throw error;
  return data.ok
    ? {
        ...data,
        value: Number(data.value),
        minSubtotal: data.minSubtotal != null ? Number(data.minSubtotal) : null,
        deliveryScope: data.deliveryScope ?? "any",
      }
    : data;
}
export async function getCarrierFee(): Promise<number | null> {
  const { data, error } = await (supabase as any).rpc("get_carrier_fee");
  if (error) throw error;
  return data == null ? null : Number(data);
}

// ---------- Carriers (transportadoras) ----------
export type Carrier = { id: string; name: string; fee: number; active: boolean };
export async function listCarriers(): Promise<Carrier[]> {
  const { data, error } = await (supabase as any).from("carriers").select("*").order("name");
  if (error) throw error;
  return (data ?? []).map((r: any) => ({ id: r.id, name: r.name, fee: Number(r.fee) || 0, active: !!r.active }));
}
export async function upsertCarrier(c: Partial<Carrier> & { name: string; fee: number }) {
  const row = { name: c.name.trim(), fee: c.fee, active: c.active ?? true };
  const q = c.id
    ? (supabase as any).from("carriers").update(row).eq("id", c.id)
    : (supabase as any).from("carriers").insert(row);
  const { error } = await q;
  if (error) throw error;
}
export async function deleteCarrier(id: string) {
  const { error } = await (supabase as any).from("carriers").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Duplicate clients ----------
export async function listDuplicateIgnores(): Promise<string[]> {
  const { data, error } = await (supabase as any).from("client_duplicate_ignores").select("group_key");
  if (error) throw error;
  return (data ?? []).map((r: any) => r.group_key as string);
}
export async function ignoreDuplicateGroup(key: string) {
  const { error } = await (supabase as any).from("client_duplicate_ignores").upsert({ group_key: key });
  if (error) throw error;
}
/** Completa campos vazios do principal com dados dos demais e funde os cadastros. */
export async function mergeClients(primary: Client, others: Client[]) {
  const fields = [
    "email",
    "cpf",
    "cep",
    "street",
    "number",
    "complement",
    "reference",
    "neighborhood",
    "city",
    "state",
  ] as const;
  const patch: Record<string, string> = {};
  for (const k of fields) {
    if (!(primary as any)[k]) {
      const v = others.map((o) => (o as any)[k]).find((x) => x && String(x).trim());
      if (v) patch[k] = v;
    }
  }
  if (Object.keys(patch).length) {
    const { error } = await supabase
      .from("clients")
      .update(patch as any)
      .eq("id", primary.id);
    if (error) throw error;
  }
  const { error } = await (supabase as any).rpc("merge_clients", {
    _primary: primary.id,
    _others: others.map((o) => o.id),
  });
  if (error) throw error;
}
