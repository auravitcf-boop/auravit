import { hasAmpouleVariant, type Order, type Product } from "@/types";

export type RankRow = {
  key: string;
  name: string;
  image?: string;
  qty: number;
  boxes: number;
  ampoules: number;
};

const isSyringe = (name: string) => /^\s*seringas?\b/i.test(name);

/** Unidades vendidas por produto nos pedidos do mês (a seringa fica de fora: é acessório). */
export function rankProducts(orders: Order[], products: Product[]): RankRow[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = new Map<string, RankRow>();
  for (const o of orders) {
    for (const it of o.items) {
      const qty = Number(it.quantity) || 0;
      if (qty <= 0) continue;
      const p = it.productId ? byId.get(it.productId) : undefined;
      if (isSyringe(p?.name ?? it.name)) continue;
      const key = it.productId || it.name;
      const row = rows.get(key) ?? {
        key,
        image: p?.image || it.productImage || undefined,
        name: p?.name ?? it.name.replace(/\s*·\s*(Caixa|Ampola)$/i, ""),
        qty: 0,
        boxes: 0,
        ampoules: 0,
      };
      row.qty += qty;
      if (it.variant === "unit" && p && hasAmpouleVariant(p)) row.ampoules += qty;
      else row.boxes += qty;
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
}
