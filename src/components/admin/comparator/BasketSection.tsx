import { useMemo, useState } from "react";
import { Trophy, TrendingDown, Package, Minus, Plus, X, ShoppingBasket } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useCompCities, useCompStores, useCompProducts, useCompPrices,
} from "@/hooks/useComparator";
import { formatBRL } from "@/lib/format";
import { QueryStatusBanner } from "./QueryStatusBanner";


type BasketItem = { productId: string; qty: number };

type StoreLine = {
  productId: string;
  productName: string;
  qty: number;
  price: number | null; // null = sem preço nessa loja
  subtotal: number;
};

type StoreRow = {
  storeId: string;
  storeName: string;
  cityName: string;
  lines: StoreLine[];
  missing: number; // qtd de produtos sem preço
  total: number;
  itemsCount: number; // total de unidades cobertas
};

export function BasketSection() {
  const productsQ = useCompProducts();
  const citiesQ = useCompCities();
  const storesQ = useCompStores();
  const pricesQ = useCompPrices(undefined);
  const products = productsQ.data ?? [];
  const cities = citiesQ.data ?? [];
  const stores = storesQ.data ?? [];
  const allPrices = pricesQ.data ?? [];


  const [items, setItems] = useState<BasketItem[]>([]);
  const [pick, setPick] = useState<string>("");

  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c.name])), [cities]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  // priceMap[productId][storeId] = price
  const priceMap = useMemo(() => {
    const m = new Map<string, Map<string, number>>();
    for (const p of allPrices) {
      if (!m.has(p.product_id)) m.set(p.product_id, new Map());
      m.get(p.product_id)!.set(p.store_id, p.price);
    }
    return m;
  }, [allPrices]);

  function addItem() {
    if (!pick) return;
    setItems((prev) =>
      prev.some((i) => i.productId === pick)
        ? prev.map((i) => (i.productId === pick ? { ...i, qty: i.qty + 1 } : i))
        : [...prev, { productId: pick, qty: 1 }],
    );
    setPick("");
  }
  function updateQty(pid: string, qty: number) {
    setItems((prev) => prev.map((i) => (i.productId === pid ? { ...i, qty: Math.max(1, Math.floor(qty || 1)) } : i)));
  }
  function removeItem(pid: string) {
    setItems((prev) => prev.filter((i) => i.productId !== pid));
  }
  function clearBasket() {
    setItems([]);
  }

  const rows = useMemo<StoreRow[]>(() => {
    if (items.length === 0) return [];
    const out: StoreRow[] = [];
    for (const store of stores) {
      if (!store.active) continue;
      const lines: StoreLine[] = items.map((it) => {
        const price = priceMap.get(it.productId)?.get(store.id) ?? null;
        return {
          productId: it.productId,
          productName: productMap.get(it.productId)?.name ?? "—",
          qty: it.qty,
          price,
          subtotal: price != null ? price * it.qty : 0,
        };
      });
      const missing = lines.filter((l) => l.price == null).length;
      const total = lines.reduce((s, l) => s + l.subtotal, 0);
      const itemsCount = lines.filter((l) => l.price != null).reduce((s, l) => s + l.qty, 0);
      out.push({
        storeId: store.id,
        storeName: store.name,
        cityName: cityMap.get(store.city_id) ?? "—",
        lines, missing, total, itemsCount,
      });
    }
    // Ordena: cobertura completa primeiro (menos faltantes), depois menor total
    out.sort((a, b) => (a.missing - b.missing) || (a.total - b.total));
    return out;
  }, [items, stores, priceMap, productMap, cityMap]);

  const complete = rows.filter((r) => r.missing === 0);
  const best = complete[0];
  const worst = complete[complete.length - 1];
  const savings = best && worst ? worst.total - best.total : 0;
  const savingsPct = best && worst && worst.total > 0 ? (savings / worst.total) * 100 : 0;

  const availableProducts = products.filter((p) => !items.some((i) => i.productId === p.id));

  return (
    <div className="space-y-6">
      <QueryStatusBanner
        queries={[
          { label: "Produtos", query: productsQ },
          { label: "Cidades", query: citiesQ },
          { label: "Lojas", query: storesQ },
          { label: "Preços", query: pricesQ },
        ]}
      />

      <div className="bg-[#15181C] border border-[#282D33] rounded-lg p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <label className="eyebrow">Adicionar produto à cesta</label>
            <div className="mt-2 flex gap-2">
              <Select value={pick} onValueChange={setPick}>
                <SelectTrigger className="h-11 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519]">
                  <SelectValue placeholder={availableProducts.length ? "Selecione um produto…" : "Todos os produtos já foram adicionados"} />
                </SelectTrigger>
                <SelectContent>
                  {availableProducts.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}{p.code ? ` (#${p.code})` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" onClick={addItem} disabled={!pick} className="h-11 gap-1.5 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white border border-[#3B82F6]/20 shadow-lg px-4 rounded-md font-bold">
                <Plus className="h-4 w-4" /> Adicionar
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

      {items.length === 0 ? (
        <div className="surface p-12 text-center text-sm text-muted-foreground">
          <ShoppingBasket className="mx-auto mb-3 h-8 w-8 opacity-40" />
          Adicione produtos à cesta para comparar quanto sairia comprar tudo em cada loja.
        </div>
      ) : (
        <>
          <div className="bg-[#15181C] border border-[#282D33] rounded-lg p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="eyebrow">Cesta ({items.length} {items.length === 1 ? "item" : "itens"})</div>
              <button onClick={clearBasket} className="text-[11px] font-medium text-muted-foreground hover:text-foreground">Limpar cesta</button>
            </div>
            <div className="mt-3 space-y-2">
              {items.map((it) => {
                const p = productMap.get(it.productId);
                return (
                  <div key={it.productId} className="bg-[#121519] border border-[#282D33] rounded-md flex flex-wrap items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-foreground">{p?.name ?? "—"}</div>
                      {p?.category && <div className="text-[11px] text-muted-foreground">{p.category}</div>}
                    </div>
                    <div className="flex h-10 items-center gap-1 rounded-md border border-[#282D33] bg-[#191D22] px-1">
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8"
                        onClick={() => updateQty(it.productId, it.qty - 1)} aria-label="Diminuir">
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Input type="number" min={1} value={it.qty}
                        onChange={(e) => updateQty(it.productId, Number(e.target.value) || 1)}
                        className="num h-8 w-14 border-0 bg-transparent text-center text-sm font-semibold shadow-none focus-visible:ring-0" />
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8"
                        onClick={() => updateQty(it.productId, it.qty + 1)} aria-label="Aumentar">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive"
                      onClick={() => removeItem(it.productId)} aria-label="Remover">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="surface p-12 text-center text-sm text-muted-foreground">
              <Package className="mx-auto mb-3 h-8 w-8 opacity-40" />
              Nenhuma loja ativa cadastrada.
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((r, i) => {
                const isBest = r.missing === 0 && i === 0;
                const medal = r.missing > 0 ? "—" : i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}º`;
                return (
                  <div key={r.storeId}
                    className={`bg-[#15181C] border border-[#282D33] rounded-lg p-5 transition ${
                      isBest
                        ? "border-[#3B82F6]/30 ring-1 ring-[#3B82F6]/10 shadow-lg"
                        : r.missing > 0
                          ? "border-dashed"
                          : ""
                    }`}>
                    <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                      <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-md text-lg font-black ${
                        isBest ? "bg-[#3B82F6]/20 text-[#3B82F6]" : "bg-[#121519] text-[#737A84]"
                      }`}>{medal}</div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="truncate text-base font-semibold text-foreground">{r.storeName}</div>
                          <span className="chip text-[10px]">{r.cityName}</span>
                          {isBest && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#3B82F6]/10 border border-[#3B82F6]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#3B82F6]">
                              <Trophy className="h-3 w-3" /> Melhor opção
                            </span>
                          )}
                          {r.missing > 0 && (
                            <span className="status-pill" data-tone="warn">
                              {r.missing} sem preço
                            </span>
                          )}
                        </div>
                        <div className="num mt-1 text-[12px] text-muted-foreground">
                          {r.itemsCount} un cobertas · {items.length} produto(s)
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="eyebrow">Total</div>
                        <div className={`num text-2xl font-black ${isBest ? "text-white" : "text-white/80"}`}>
                          {formatBRL(r.total)}
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#121519] border border-[#282D33] mt-4 divide-y divide-[#282D33] rounded-md">
                      {r.lines.map((l) => (
                        <div key={l.productId} className="flex flex-wrap items-center gap-2 px-3 py-2 text-[12.5px]">
                          <div className="min-w-0 flex-1 truncate text-foreground">{l.productName}</div>
                          {l.price == null ? (
                            <span className="text-[11px] font-medium text-amber-400">sem preço nesta loja</span>
                          ) : (
                            <span className="num text-muted-foreground">
                              {formatBRL(l.price)} × {l.qty} = <span className="font-semibold text-foreground">{formatBRL(l.subtotal)}</span>
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
