import { useMemo, useState } from "react";
import { Package, Search, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  useCompCities, useCompStores, useCompProducts,
  useCompPrices, useCompPriceMutations,
} from "@/hooks/useComparator";
import type { CompProduct } from "@/services/comparator";
import { formatBRL } from "@/lib/format";
import { QueryStatusBanner } from "./QueryStatusBanner";

export function ProductsSection() {
  const productsQ = useCompProducts();
  const storesQ = useCompStores();
  const citiesQ = useCompCities();
  const products = productsQ.data ?? [];
  const stores = storesQ.data ?? [];
  const cities = citiesQ.data ?? [];


  const [q, setQ] = useState("");
  const [pricingProductId, setPricingProductId] = useState<string | null>(null);

  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c.name])), [cities]);
  const activeStores = useMemo(() => stores.filter((s) => s.active), [stores]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) =>
      s ? p.name.toLowerCase().includes(s) || (p.category ?? "").toLowerCase().includes(s) : true
    );
  }, [products, q]);

  const pricingProduct = products.find((p) => p.id === pricingProductId) ?? null;

  return (
    <div className="space-y-6">
      <QueryStatusBanner
        queries={[
          { label: "Produtos", query: productsQ },
          { label: "Lojas", query: storesQ },
          { label: "Cidades", query: citiesQ },
        ]}
      />

      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos..." className="h-9 border-white/10 bg-white/5 text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10 pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{rows.length} produtos</span>
        </div>
      </div>

      <div className="rounded-lg bg-white/5 border border-white/10 px-4 py-3 text-[12px] text-white/40">
        Os produtos vêm do <span className="font-semibold text-foreground">Catálogo</span>. Para adicionar, editar ou remover produtos, use a aba <span className="font-semibold text-foreground">Produtos</span> do painel.
      </div>

      <div className="surface overflow-hidden">
        {productsQ.isLoading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Carregando produtos…</div>
        ) : productsQ.isError ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Erro ao carregar. Tente novamente acima.</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            {q.trim() ? "Nenhum produto encontrado para a busca." : "Nenhum produto no catálogo."}
          </div>

        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-secondary/40">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/5 text-white/40">
                    <Package className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {p.category || "—"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <button onClick={() => setPricingProductId(p.id)}
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white/60 transition hover:bg-white/10 hover:text-white">
                    Preços
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PricesDialog
        product={pricingProduct}
        activeStores={activeStores}
        cityMap={cityMap}
        onClose={() => setPricingProductId(null)}
      />
    </div>
  );
}

function PricesDialog({
  product, activeStores, cityMap, onClose,
}: {
  product: CompProduct | null;
  activeStores: { id: string; name: string; city_id: string }[];
  cityMap: Map<string, string>;
  onClose: () => void;
}) {
  const productId = product?.id;
  const { data: prices = [] } = useCompPrices(productId);
  const { saveMany } = useCompPriceMutations();

  const [values, setValues] = useState<Record<string, string>>({});

  useMemo(() => {
    if (!product) return;
    const map: Record<string, string> = {};
    for (const st of activeStores) {
      const p = prices.find((x) => x.store_id === st.id);
      map[st.id] = p ? String(p.price).replace(".", ",") : "";
    }
    setValues(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, prices.length, activeStores.length]);

  const doSave = async () => {
    if (!product) return;
    const entries = activeStores.map((st) => {
      const raw = (values[st.id] ?? "").trim().replace(",", ".");
      const num = raw === "" ? null : Number(raw);
      return { store_id: st.id, price: num == null || Number.isNaN(num) ? null : num };
    });
    await saveMany.mutateAsync({ productId: product.id, entries });
    toast.success("Preços atualizados");
    onClose();
  };

  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden max-w-xl">
        <DialogHeader className="p-6 border-b border-[#282D33] bg-[#0D0F12]">
          <DialogTitle className="text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <Package className="h-5 w-5 text-[#3B82F6]" />
            Preços — {product?.name}
          </DialogTitle>
        </DialogHeader>
        {activeStores.length === 0 ? (
          <div className="m-6 rounded-md border border-[#282D33] bg-[#121519] p-8 text-center text-sm text-[#737A84]">
            Nenhuma loja ativa. Cadastre lojas primeiro.
          </div>
        ) : (
          <div className="max-h-[55vh] space-y-2 overflow-y-auto px-6 py-4">
            {activeStores.map((st) => (
              <div key={st.id} className="grid grid-cols-[minmax(0,1fr)_140px] items-center gap-3 rounded-md border border-[#282D33] bg-[#15181C] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#F1F3F5]">{st.name}</div>
                  <div className="text-[10px] text-[#737A84]">{cityMap.get(st.city_id) ?? "—"}</div>
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#737A84]">R$</span>
                  <Input inputMode="decimal" placeholder="0,00" className="h-9 border-[#282D33] bg-[#121519] text-[#F1F3F5] text-right pl-9 rounded-md focus:bg-[#121519]"
                    value={values[st.id] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [st.id]: e.target.value }))} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mx-6 mb-6 rounded-md bg-[#121519] px-3 py-2 text-[10px] text-[#737A84]">
          Preview de exemplo: {formatBRL(530)} · deixe vazio para remover um preço.
        </div>
        <DialogFooter className="bg-[#0D0F12] border-t border-[#282D33] p-6 flex justify-between items-center gap-3">
          <Button variant="ghost" onClick={onClose} className="h-10 rounded-md text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22]">Cancelar</Button>
          <Button onClick={doSave} className="h-10 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md px-10 transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20" disabled={activeStores.length === 0}>
            <Save className="mr-1.5 h-4 w-4" /> Salvar preços
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
