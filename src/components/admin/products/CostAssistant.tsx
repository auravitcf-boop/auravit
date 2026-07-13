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

  const costPerAmpoule = ampoulesQty > 0 ? totalAmpouleCost / ampoulesQty : 0;
  let costPerBox = 0;
  if (hasBox) {
    if (boxesQty > 0 && totalBoxCost > 0) costPerBox = totalBoxCost / boxesQty;
    else if (costPerAmpoule > 0) costPerBox = costPerAmpoule * upb;
  }

  let shipPerAmpoule = 0;
  let shipPerBox = 0;
  if (freightMode === "fixed_order") {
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

  const chosenStore = stores.find((s) => s.id === storeId);
  const filteredFreighters = chosenStore
    ? freighters.filter((f) => f.city_id === chosenStore.city_id)
    : freighters;

  useEffect(() => {
    if (source !== "comparator" || !storeId || !productId) return;
    const p = prices.find((pr) => pr.store_id === storeId);
    if (p && !totalAmpouleCost) {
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
    <section className="cost-assistant rounded-2xl border border-primary/30 bg-primary/[0.06] p-4">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-3 text-left"
      >
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/20 text-primary">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="font-display text-sm tracking-tight text-foreground">Assistente de custo</div>
          <div className="text-[11px] text-muted-foreground">
            Calcula custo e frete por ampola e por caixa a partir da sua compra.
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="mt-5 space-y-5">
          {/* Origem + auto-apply */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-white/10 bg-white/5 p-1 text-xs">
              <button
                type="button"
                onClick={() => setSource("manual")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition ${
                  source === "manual" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Calculator className="h-3 w-3" /> Manual
              </button>
              <button
                type="button"
                onClick={() => setSource("comparator")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition ${
                  source === "comparator" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Link2 className="h-3 w-3" /> Puxar do Comparador
              </button>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              Aplicar automaticamente
              <Switch checked={autoApply} onCheckedChange={setAutoApply} />
            </label>
          </div>

          {source === "comparator" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField label={`Fornecedor · ${stores.length} loja${stores.length === 1 ? "" : "s"}`}>
                <select
                  value={storeId}
                  onChange={(e) => { setStoreId(e.target.value); setFreighterId(""); }}
                >
                  <option value="">Selecione uma loja…</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}{s.city_id ? ` · ${cityLabel(s.city_id)}` : ""}
                    </option>
                  ))}
                </select>
              </SelectField>
              <SelectField label={`Freteiro · ${filteredFreighters.length} disponíve${filteredFreighters.length === 1 ? "l" : "is"}`}>
                <select
                  value={freighterId}
                  onChange={(e) => setFreighterId(e.target.value)}
                  disabled={!storeId}
                >
                  <option value="">{storeId ? "Selecione um freteiro…" : "Escolha a loja primeiro"}</option>
                  {filteredFreighters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {brl(Number(f.freight_value))} · {labelFreight(f.freight_type)}
                    </option>
                  ))}
                </select>
              </SelectField>
            </div>
          )}

          {/* Compra */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Compra desta encomenda
            </div>
            <div className={`grid gap-3 ${hasBox ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2"}`}>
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
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Frete desta encomenda
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div>
                <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tipo de rateio</Label>
                <div className="mt-1 grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-white/5 p-1 text-[11px]">
                  {([
                    ["fixed_order", "Fixo por encomenda"],
                    ["per_box", "Por caixa"],
                    ["per_unit", "Por ampola"],
                  ] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFreightMode(k)}
                      className={`rounded-md px-2 py-1.5 font-semibold transition ${
                        freightMode === k ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-w-[180px]">
                <MoneySlim label="Valor do frete" value={freightValue} onChange={setFreightValue} />
              </div>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
              {freightMode === "fixed_order" && "Rateia o valor total pela quantidade de ampolas (e caixas × ampolas/caixa) informadas acima."}
              {freightMode === "per_box" && "Divide o valor pelas ampolas de cada caixa. Frete por caixa = valor cheio."}
              {freightMode === "per_unit" && "Valor cobrado por ampola. Frete por caixa = valor × ampolas por caixa."}
            </p>
          </div>

          {/* Prévia */}
          <div className="rounded-xl border border-primary/25 bg-primary/[0.05] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Prévia calculada</span>
              {!autoApply && (
                <Button type="button" size="sm" onClick={() => onApply(breakdown)} className="h-7 gradient-brand text-primary-foreground">
                  Aplicar aos campos
                </Button>
              )}
            </div>
            <div className={`grid gap-2 ${hasBox ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2"}`}>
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

function labelFreight(t: CompFreightType) {
  if (t === "fixed") return "fixo/encomenda";
  if (t === "per_product") return "por caixa";
  return "por unidade";
}

function SelectField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</Label>
      <div className="relative mt-1">
        {children}
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    </div>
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
        className="mt-1"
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
          className="pl-8"
        />
      </div>
    </div>
  );
}

function PreviewCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="num text-sm font-semibold text-foreground">{brl(value)}</div>
    </div>
  );
}
