import { useEffect, useMemo, useState } from "react";
import { Sparkles, Calculator, Link2, ChevronDown } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { brl } from "@/utils/format";
import { useCompCities, useCompStores, useCompFreighters, useCompPrices } from "@/hooks/useComparator";
import type { CompFreightType } from "@/services/comparator";

type FreightMode = "fixed_order" | "per_box" | "per_unit";

const num = (v: string) => {
  const t = (v ?? "").trim();
  if (!t) return 0;
  const n = Number(t.replace(",", "."));
  return isFinite(n) ? n : 0;
};
const fmt = (n: number) => (isFinite(n) && n > 0 ? n.toFixed(2).replace(".", ",") : "");

export type CostBreakdown = {
  costPerAmpoule: number;
  shipPerAmpoule: number;
  costPerBox: number;
  shipPerBox: number;
};

export function computeCostBreakdown(input: {
  freightMode: FreightMode;
  freightValue: number;
  ampoulesQty: number;
  boxesQty: number;
  unitsPerBox: number;
  totalAmpouleCost: number;
  totalBoxCost: number;
  hasBox: boolean;
}): CostBreakdown {
  const { freightMode, freightValue, ampoulesQty, boxesQty, unitsPerBox, totalAmpouleCost, totalBoxCost, hasBox } = input;
  const upb = Math.max(1, unitsPerBox || 1);

  // Custo unitário
  const costPerAmpoule = ampoulesQty > 0 ? totalAmpouleCost / ampoulesQty : 0;
  let costPerBox = 0;
  if (hasBox) {
    if (boxesQty > 0 && totalBoxCost > 0) costPerBox = totalBoxCost / boxesQty;
    else if (costPerAmpoule > 0) costPerBox = costPerAmpoule * upb;
  }

  // Frete
  let shipPerAmpoule = 0;
  let shipPerBox = 0;
  if (freightMode === "fixed_order") {
    // Rateia o frete total pela quantidade equivalente em ampolas
    const totalAmp = ampoulesQty + (hasBox ? boxesQty * upb : 0);
    shipPerAmpoule = totalAmp > 0 ? freightValue / totalAmp : 0;
    shipPerBox = shipPerAmpoule * upb;
  } else if (freightMode === "per_box") {
    shipPerAmpoule = freightValue / upb;
    shipPerBox = freightValue;
  } else {
    shipPerAmpoule = freightValue;
    shipPerBox = freightValue * upb;
  }

  return {
    costPerAmpoule: round2(costPerAmpoule),
    shipPerAmpoule: round2(shipPerAmpoule),
    costPerBox: round2(costPerBox),
    shipPerBox: round2(shipPerBox),
  };
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function freightTypeToMode(t: CompFreightType): FreightMode {
  if (t === "fixed") return "fixed_order";
  if (t === "per_product") return "per_box";
  return "per_unit";
}

export function CostAssistant(props: {
  productId?: string;
  hasBox: boolean;
  unitsPerBox: string;
  onApply: (b: CostBreakdown) => void;
}) {
  const { productId, hasBox, unitsPerBox, onApply } = props;
  const [expanded, setExpanded] = useState(false);
  const [source, setSource] = useState<"manual" | "comparator">("manual");
  const [autoApply, setAutoApply] = useState(true);

  const { data: cities = [] } = useCompCities();
  const { data: stores = [] } = useCompStores();
  const { data: freighters = [] } = useCompFreighters();
  const { data: prices = [] } = useCompPrices(productId);

  const [storeId, setStoreId] = useState("");
  const [freighterId, setFreighterId] = useState("");

  const [ampoulesQty, setAmpoulesQty] = useState("");
  const [boxesQty, setBoxesQty] = useState("");
  const [totalAmpouleCost, setTotalAmpouleCost] = useState("");
  const [totalBoxCost, setTotalBoxCost] = useState("");
  const [freightMode, setFreightMode] = useState<FreightMode>("fixed_order");
  const [freightValue, setFreightValue] = useState("");

  // Puxar do Comparador
  const chosenStore = stores.find((s) => s.id === storeId);
  const filteredFreighters = chosenStore
    ? freighters.filter((f) => f.city_id === chosenStore.city_id)
    : freighters;

  useEffect(() => {
    if (source !== "comparator" || !storeId || !productId) return;
    const p = prices.find((pr) => pr.store_id === storeId);
    if (p && !totalAmpouleCost) {
      // pré-preenche o custo unitário como total para 1 ampola
      setAmpoulesQty((q) => q || "1");
      setTotalAmpouleCost(fmt(p.price));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, storeId, productId, prices.length]);

  useEffect(() => {
    if (source !== "comparator" || !freighterId) return;
    const f = freighters.find((x) => x.id === freighterId);
    if (f) {
      setFreightMode(freightTypeToMode(f.freight_type));
      setFreightValue(fmt(Number(f.freight_value)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, freighterId]);

  const breakdown = useMemo(
    () =>
      computeCostBreakdown({
        freightMode,
        freightValue: num(freightValue),
        ampoulesQty: num(ampoulesQty),
        boxesQty: num(boxesQty),
        unitsPerBox: num(unitsPerBox),
        totalAmpouleCost: num(totalAmpouleCost),
        totalBoxCost: num(totalBoxCost),
        hasBox,
      }),
    [freightMode, freightValue, ampoulesQty, boxesQty, unitsPerBox, totalAmpouleCost, totalBoxCost, hasBox],
  );

  const hasAnyInput =
    num(totalAmpouleCost) > 0 || num(freightValue) > 0 || num(totalBoxCost) > 0;

  useEffect(() => {
    if (autoApply && expanded && hasAnyInput) onApply(breakdown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breakdown.costPerAmpoule, breakdown.shipPerAmpoule, breakdown.costPerBox, breakdown.shipPerBox, autoApply, expanded]);

  const cityLabel = (id: string) => cities.find((c) => c.id === id)?.name ?? "";

  return (
    <section className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-4">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 text-left"
      >
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-primary">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <div className="flex-1">
          <div className="font-display text-sm tracking-tight">Assistente de custo</div>
          <div className="text-[11px] text-muted-foreground">
            Calcula custo e frete por ampola e por caixa a partir da sua compra.
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="mt-4 space-y-4">
          {/* Origem */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-border/60 bg-white/70 p-1 text-xs">
              <button
                type="button"
                onClick={() => setSource("manual")}
                className={`rounded-full px-3 py-1.5 font-semibold transition ${
                  source === "manual" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                <Calculator className="mr-1 inline h-3 w-3" /> Manual
              </button>
              <button
                type="button"
                onClick={() => setSource("comparator")}
                className={`rounded-full px-3 py-1.5 font-semibold transition ${
                  source === "comparator" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                <Link2 className="mr-1 inline h-3 w-3" /> Puxar do Comparador
              </button>
            </div>
            <label className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
              Aplicar automaticamente
              <Switch checked={autoApply} onCheckedChange={setAutoApply} />
            </label>
          </div>

          {source === "comparator" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Fornecedor</Label>
                <select
                  value={storeId}
                  onChange={(e) => { setStoreId(e.target.value); setFreighterId(""); }}
                  className="mt-1 h-10 w-full rounded-md border border-border/60 bg-white/70 px-2 text-sm"
                >
                  <option value="">—</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {cityLabel(s.city_id)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Freteiro</Label>
                <select
                  value={freighterId}
                  onChange={(e) => setFreighterId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-border/60 bg-white/70 px-2 text-sm"
                  disabled={!storeId}
                >
                  <option value="">—</option>
                  {filteredFreighters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {brl(Number(f.freight_value))}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Compra */}
          <div>
            <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Compra desta encomenda</div>
            <div className={`grid gap-3 ${hasBox ? "sm:grid-cols-4" : "sm:grid-cols-2"}`}>
              <NumField label="Ampolas compradas" value={ampoulesQty} onChange={setAmpoulesQty} />
              <MoneySlim label="Custo total das ampolas" value={totalAmpouleCost} onChange={setTotalAmpouleCost} />
              {hasBox && (
                <>
                  <NumField label="Caixas compradas" value={boxesQty} onChange={setBoxesQty} />
                  <MoneySlim label="Custo total das caixas" value={totalBoxCost} onChange={setTotalBoxCost} />
                </>
              )}
            </div>
          </div>

          {/* Frete */}
          <div>
            <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Frete desta encomenda</div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tipo</Label>
                <div className="mt-1 grid grid-cols-3 gap-1 rounded-full border border-border/60 bg-white/70 p-1 text-[11px]">
                  {([
                    ["fixed_order", "Fixo por encomenda"],
                    ["per_box", "Por caixa"],
                    ["per_unit", "Por ampola"],
                  ] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFreightMode(k)}
                      className={`rounded-full px-2 py-1.5 font-semibold transition ${
                        freightMode === k ? "bg-foreground text-background" : "text-muted-foreground"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <MoneySlim label="Valor do frete" value={freightValue} onChange={setFreightValue} />
            </div>
          </div>

          {/* Prévia */}
          <div className="rounded-xl border border-border/60 bg-white/60 p-3 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Prévia calculada</span>
              {!autoApply && (
                <Button type="button" size="sm" onClick={() => onApply(breakdown)} className="h-7 gradient-brand text-primary-foreground">
                  Aplicar aos campos
                </Button>
              )}
            </div>
            <div className={`grid gap-2 ${hasBox ? "sm:grid-cols-4" : "sm:grid-cols-2"}`}>
              <PreviewCell label="Custo / ampola" value={breakdown.costPerAmpoule} />
              <PreviewCell label="Frete / ampola" value={breakdown.shipPerAmpoule} />
              {hasBox && (
                <>
                  <PreviewCell label="Custo / caixa" value={breakdown.costPerBox} />
                  <PreviewCell label="Frete / caixa" value={breakdown.shipPerBox} />
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function NumField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
        inputMode="numeric"
        placeholder="0"
        className="mt-1 bg-white/70"
      />
    </div>
  );
}

function MoneySlim({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</Label>
      <div className="relative mt-1">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9,.]/g, ""))}
          inputMode="decimal"
          placeholder="0,00"
          className="pl-8 bg-white/70"
        />
      </div>
    </div>
  );
}

function PreviewCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-secondary/60 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="num text-sm font-semibold text-foreground">{brl(value)}</div>
    </div>
  );
}
