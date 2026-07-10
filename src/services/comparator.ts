import { supabase } from "@/integrations/supabase/client";

// ---------- Types ----------
export type CompCity = { id: string; name: string; created_at: string; updated_at: string };

export type CompStore = {
  id: string;
  city_id: string;
  name: string;
  notes: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type CompFreightType = "fixed" | "per_product" | "per_order";
export type CompFreighter = {
  id: string;
  city_id: string;
  name: string;
  freight_value: number;
  freight_type: CompFreightType;
  notes: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type CompProduct = {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  brand: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CompPrice = {
  id: string;
  product_id: string;
  store_id: string;
  price: number;
  created_at: string;
  updated_at: string;
};

// ---------- helpers ----------
function guard<T>({ data, error }: { data: T | null; error: unknown }): T {
  if (error) throw error;
  return data as T;
}

// ---------- Cities ----------
export async function listCompCities(): Promise<CompCity[]> {
  const res = await supabase.from("comp_cities").select("*").order("name", { ascending: true });
  return guard(res) ?? [];
}
export async function createCompCity(name: string): Promise<CompCity> {
  const res = await supabase.from("comp_cities").insert({ name }).select("*").single();
  return guard(res);
}
export async function updateCompCity(id: string, name: string): Promise<CompCity> {
  const res = await supabase.from("comp_cities").update({ name }).eq("id", id).select("*").single();
  return guard(res);
}
export async function deleteCompCity(id: string): Promise<void> {
  const { error } = await supabase.from("comp_cities").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Stores ----------
export async function listCompStores(): Promise<CompStore[]> {
  const res = await supabase.from("comp_stores").select("*").order("name", { ascending: true });
  return guard(res) ?? [];
}
export async function upsertCompStore(input: Partial<CompStore> & { name: string; city_id: string }): Promise<CompStore> {
  const payload = {
    name: input.name,
    city_id: input.city_id,
    notes: input.notes ?? null,
    active: input.active ?? true,
  };
  const q = input.id
    ? supabase.from("comp_stores").update(payload).eq("id", input.id).select("*").single()
    : supabase.from("comp_stores").insert(payload).select("*").single();
  return guard(await q);
}
export async function deleteCompStore(id: string): Promise<void> {
  const { error } = await supabase.from("comp_stores").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Freighters ----------
export async function listCompFreighters(): Promise<CompFreighter[]> {
  const res = await supabase.from("comp_freighters").select("*").order("name", { ascending: true });
  return (guard(res) ?? []).map((f: any) => ({ ...f, freight_value: Number(f.freight_value) }));
}
export async function upsertCompFreighter(
  input: Partial<CompFreighter> & { name: string; city_id: string }
): Promise<CompFreighter> {
  const payload = {
    name: input.name,
    city_id: input.city_id,
    freight_value: input.freight_value ?? 0,
    freight_type: (input.freight_type ?? "fixed") as CompFreightType,
    notes: input.notes ?? null,
    active: input.active ?? true,
  };
  const q = input.id
    ? supabase.from("comp_freighters").update(payload).eq("id", input.id).select("*").single()
    : supabase.from("comp_freighters").insert(payload).select("*").single();
  const row = guard(await q) as any;
  return { ...row, freight_value: Number(row.freight_value) };
}
export async function deleteCompFreighter(id: string): Promise<void> {
  const { error } = await supabase.from("comp_freighters").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Products ----------
export async function listCompProducts(): Promise<CompProduct[]> {
  const res = await supabase.from("comp_products").select("*").order("name", { ascending: true });
  return guard(res) ?? [];
}
export async function upsertCompProduct(input: Partial<CompProduct> & { name: string }): Promise<CompProduct> {
  const payload = {
    name: input.name,
    code: input.code ?? null,
    category: input.category ?? null,
    brand: input.brand ?? null,
    notes: input.notes ?? null,
  };
  const q = input.id
    ? supabase.from("comp_products").update(payload).eq("id", input.id).select("*").single()
    : supabase.from("comp_products").insert(payload).select("*").single();
  return guard(await q);
}
export async function deleteCompProduct(id: string): Promise<void> {
  const { error } = await supabase.from("comp_products").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Prices ----------
export async function listCompPrices(productId?: string): Promise<CompPrice[]> {
  let q = supabase.from("comp_prices").select("*");
  if (productId) q = q.eq("product_id", productId);
  const res = await q;
  return ((guard(res) as any[]) ?? []).map((p) => ({ ...p, price: Number(p.price) }));
}

/** Upserts many prices at once for a single product. Removes rows with empty price. */
export async function saveCompPricesForProduct(
  productId: string,
  entries: { store_id: string; price: number | null }[]
): Promise<void> {
  const toDelete = entries.filter((e) => e.price == null || Number.isNaN(e.price)).map((e) => e.store_id);
  const toUpsert = entries
    .filter((e) => e.price != null && !Number.isNaN(e.price))
    .map((e) => ({ product_id: productId, store_id: e.store_id, price: e.price as number }));

  if (toDelete.length) {
    const { error } = await supabase
      .from("comp_prices")
      .delete()
      .eq("product_id", productId)
      .in("store_id", toDelete);
    if (error) throw error;
  }
  if (toUpsert.length) {
    const { error } = await supabase
      .from("comp_prices")
      .upsert(toUpsert, { onConflict: "product_id,store_id" });
    if (error) throw error;
  }
}
