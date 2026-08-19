import { useMemo, useState } from "react";
import { Trophy, TrendingDown, Package, Minus, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useCompCities, useCompStores, useCompFreighters,
  useCompProducts, useCompPrices,
} from "@/hooks/useComparator";
import type { CompFreightType } from "@/services/comparator";
import { formatBRL } from "@/lib/format";
import { QueryStatusBanner } from "./QueryStatusBanner";

const FREIGHT_LABEL: Record<CompFreightType, string> = {
  fixed: "fixo",
  per_product: "por produto",
  per_order: "por pedido",
};

type Row = {
  key: string;
  storeId: string;
  storeName: string;
  cityName: string;
  freighterId: string;
  freighterName: string;
  freightUnit: number;
  freightType: CompFreightType | "none";
  freightTotal: number;
  productPrice: number;
  productTotal: number;
  total: number;
};

export function CompareSection() {
  const productsQ = useCompProducts();
  const citiesQ = useCompCities();
  const storesQ = useCompStores();
  const freightersQ = useCompFreighters();
  const products = productsQ.data ?? [];
  const cities = citiesQ.data ?? [];
  const stores = storesQ.data ?? [];
  const freighters = freightersQ.data ?? [];
  const [productId, setProductId] = useState<string>("");
  const [qty, setQty] = useState<number>(1);

  const effectiveProductId = productId || products[0]?.id || "";
  const pricesQ = useCompPrices(effectiveProductId || undefined);
  const prices = pricesQ.data ?? [];


  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c.name])), [cities]);
  const storeMap = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores]);

  const safeQty = Math.max(1, Math.floor(qty || 1));

  const rows = useMemo<Row[]>(() => {
    if (!effectiveProductId) return [];
    const out: Row[] = [];
    for (const price of prices) {
      const store = storeMap.get(price.store_id);
      if (!store || !store.active) continue;
      const productTotal = price.price * safeQty;
      const cityFreighters = freighters.filter((f) => f.city_id === store.city_id && f.active);
      if (cityFreighters.length === 0) {
        out.push({
          key: `${store.id}::none`, storeId: store.id, storeName: store.name,
          cityName: cityMap.get(store.city_id) ?? "—",
          freighterId: "", freighterName: "Sem freteiro",
          freightUnit: 0, freightType: "none", freightTotal: 0,
          productPrice: price.price, productTotal, total: productTotal,
        });
        continue;
      }
      for (const f of cityFreighters) {
        const freightTotal = f.freight_type === "per_product" ? f.freight_value * safeQty : f.freight_value;
        out.push({
          key: `${store.id}::${f.id}`,
          storeId: store.id, storeName: store.name,
          cityName: cityMap.get(store.city_id) ?? "—",
          freighterId: f.id, freighterName: f.name,
          freightUnit: f.freight_value, freightType: f.freight_type, freightTotal,
          productPrice: price.price, productTotal,
          total: productTotal + freightTotal,
        });
      }
    }
    out.sort((a, b) => a.total - b.total);
    return out;
  }, [prices, storeMap, freighters, cityMap, effectiveProductId, safeQty]);

  const best = rows[0];
  const worst = rows[rows.length - 1];
  const savings = best && worst ? worst.total - best.total : 0;
  const savingsPct = best && worst && worst.total > 0 ? (savings / worst.total) * 100 : 0;

  const currentProduct = products.find((p) => p.id === effectiveProductId);

  return (
    <div className="space-y-6">
      <QueryStatusBanner
        queries={[
          { label: "Produtos", query: productsQ },
          { label: "Cidades", query: citiesQ },
          { label: "Lojas", query: storesQ },
          { label: "Freteiros", query: freightersQ },
          { label: "Preços", query: pricesQ },
        ]}
      />

      <div className="bg-[#15181C] border border-[#282D33] rounded-lg p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <div>
            <label className="eyebrow">Produto para comparar</label>
            <Select value={effectiveProductId} onValueChange={setProductId}>
              <SelectTrigger className="mt-2 h-11 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519]">
                <SelectValue placeholder="Selecione um produto…" />
              </SelectTrigger>
              <SelectContent className="bg-[#191D22] border-[#282D33]">
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}{p.code ? ` (#${p.code})` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="eyebrow">Quantidade</label>
            <div className="mt-2 flex h-11 items-center gap-1 rounded-md border border-[#282D33] bg-[#121519] px-1">
              <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-[#A7ADB5] hover:bg-[#191D22] hover:text-[#F1F3F5]"
                onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Diminuir">
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                type="number" min={1} value={safeQty}
                onChange={(e) => setQty(Number(e.target.value) || 1)}
                className="num h-9 w-16 border-0 text-center text-base font-semibold shadow-none focus-visible:ring-0 bg-transparent text-[#F1F3F5]"
              />
              <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-[#A7ADB5] hover:bg-[#191D22] hover:text-[#F1F3F5]"
                onClick={() => setQty((q) => q + 1)} aria-label="Aumentar">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {best && (
            <div className="rounded-md border border-[#282D33] bg-[#191D22] px-5 py-4 text-white shadow-lg">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-white/60">
                <TrendingDown className="h-3.5 w-3.5" /> Economia máxima
              </div>
              <div className="num mt-1 text-2xl font-black">{formatBRL(savings)}</div>
              <div className="num text-[11px] text-white/40">{savingsPct.toFixed(1)}% vs. mais cara</div>
            </div>
          )}
        </div>
      </div>

      {productsQ.isLoading || pricesQ.isLoading ? (
        <div className="surface p-12 text-center text-sm text-muted-foreground">
          Carregando dados do comparador…
        </div>
      ) : !effectiveProductId ? (
        <div className="surface p-12 text-center text-sm text-muted-foreground">
          <Package className="mx-auto mb-3 h-8 w-8 opacity-40" />
          Cadastre um produto para começar.
        </div>
      ) : rows.length === 0 ? (
        <div className="surface p-12 text-center text-sm text-muted-foreground">
          Nenhum preço cadastrado para <span className="font-medium text-foreground">{currentProduct?.name}</span>.
          Vá em Produtos → Preços.
        </div>

      ) : (
        <div className="space-y-3">
          {rows.map((r, i) => {
            const isBest = i === 0;
            const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}º`;
            return (
              <div key={r.key}
                className={`grid gap-4 rounded-lg border p-5 transition sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center ${
                  isBest
                    ? "bg-[#15181C] border border-[#3B82F6]/30 ring-1 ring-[#3B82F6]/10 shadow-lg"
                    : "bg-[#15181C] border border-[#282D33]"
                }`}>
                <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-md text-lg font-black ${
                  isBest ? "bg-[#3B82F6]/20 text-[#3B82F6]" : "bg-[#121519] text-[#737A84]"
                }`}>

                  {medal}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="truncate text-base font-semibold text-foreground">{r.storeName}</div>
                    <span className="chip text-[10px]">{r.cityName}</span>
                    {isBest && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#3B82F6]/10 border border-[#3B82F6]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#3B82F6]">
                        <Trophy className="h-3 w-3" /> Melhor opção
                      </span>
                    )}
                  </div>
                  <div className="num mt-1 text-[12px] text-muted-foreground">
                    Freteiro: <span className="font-medium text-foreground">{r.freighterName}</span>
                    {r.freightType !== "none" && (
                      <> {" "}<span className="chip text-[10px]">{FREIGHT_LABEL[r.freightType]}</span></>
                    )}
                    {" · "}Produto: {formatBRL(r.productPrice)} × {safeQty} = {formatBRL(r.productTotal)}
                    {" · "}Frete: {formatBRL(r.freightTotal)}
                    {r.freightType === "per_product" && safeQty > 1 && (
                      <span className="opacity-70"> ({formatBRL(r.freightUnit)}/un)</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="eyebrow">Total</div>
                  <div className={`num text-2xl font-black ${isBest ? "text-white" : "text-white/80"}`}>
                    {formatBRL(r.total)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
