import { useEffect, useMemo, useState } from "react";
import { Sparkles, Calculator, Link2, ChevronDown, Package, Truck, Store, Wand2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { brl } from "@/utils/format";
import {
  useCompCities,
  useCompStores,
  useCompFreighters,
  useCompPrices,
} from "@/hooks/useComparator";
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
  const {
    freightMode,
    freightValue,
    ampoulesQty,
    boxesQty,
    unitsPerBox,
    totalAmpouleCost,
    totalBoxCost,
    hasBox,
  } = input;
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

function labelFreight(t: CompFreightType) {
  if (t === "fixed") return "fixo/encomenda";
  if (t === "per_product") return "por caixa";
  return "por unidade";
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

  const cityName = (id?: string | null) =>
    id ? cities.find((c) => c.id === id)?.name ?? "" : "";

  const activeStores = useMemo(
    () => stores.filter((s) => s.active !== false),
    [stores],
  );
  const activeFreighters = useMemo(
    () => freighters.filter((f) => f.active !== false),
    [freighters],
  );

  // Preenche custo com o preço do Comparador quando escolhe loja
  useEffect(() => {
    if (source !== "comparator" || !storeId || !productId) return;
    const p = prices.find((pr) => pr.store_id === storeId);
    if (p) {
      setAmpoulesQty((q) => q || "1");
      setTotalAmpouleCost(fmt(p.price));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, storeId, productId, prices.length]);

  // Preenche frete quando escolhe freteiro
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
    [
      freightMode,
      freightValue,
      ampoulesQty,
      boxesQty,
      unitsPerBox,
      totalAmpouleCost,
      totalBoxCost,
      hasBox,
    ],
  );

  const hasAnyInput =
    num(totalAmpouleCost) > 0 || num(freightValue) > 0 || num(totalBoxCost) > 0;

  useEffect(() => {
    if (autoApply && expanded && hasAnyInput) onApply(breakdown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    breakdown.costPerAmpoule,
    breakdown.shipPerAmpoule,
    breakdown.costPerBox,
    breakdown.shipPerBox,
    autoApply,
    expanded,
  ]);

  return (
    <section className="cost-assistant overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.08] via-transparent to-primary/[0.04] shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-white/[0.02]"
      >
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/25">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-sm font-semibold tracking-tight text-foreground">
            Assistente de custo
          </div>
          <div className="text-[11px] text-muted-foreground">
            Calcula custo e frete por ampola e por caixa da sua compra.
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-white/[0.06] bg-black/10 p-4">
          {/* Origem */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 text-xs">
              <SourceTab
                active={source === "manual"}
                onClick={() => setSource("manual")}
                icon={<Calculator className="h-3.5 w-3.5" />}
                label="Manual"
              />
              <SourceTab
                active={source === "comparator"}
                onClick={() => setSource("comparator")}
                icon={<Link2 className="h-3.5 w-3.5" />}
                label="Puxar do Comparador"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-[11px] text-muted-foreground">
              Aplicar automaticamente
              <Switch checked={autoApply} onCheckedChange={setAutoApply} />
            </label>
          </div>

          {source === "comparator" && (
            <Card icon={<Store className="h-3.5 w-3.5" />} title="Origem no Comparador">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={`Fornecedor (loja) · ${activeStores.length}`}>
                  <Select
                    value={storeId || undefined}
                    onValueChange={(v) => {
                      setStoreId(v);
                      setFreighterId("");
                    }}
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue placeholder="Selecione uma loja…" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeStores.length === 0 && (
                        <div className="px-3 py-2 text-xs text-muted-foreground">
                          Nenhuma loja cadastrada em Comparador → Lojas.
                        </div>
                      )}
                      {activeStores.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          <span className="font-medium">{s.name}</span>
                          {s.city_id && (
                            <span className="ml-1 text-muted-foreground">
                              · {cityName(s.city_id)}
                            </span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label={`Freteiro · ${activeFreighters.length}`}>
                  <Select
                    value={freighterId || undefined}
                    onValueChange={setFreighterId}
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue placeholder="Selecione um freteiro…" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeFreighters.length === 0 && (
                        <div className="px-3 py-2 text-xs text-muted-foreground">
                          Nenhum freteiro cadastrado em Comparador → Freteiros.
                        </div>
                      )}
                      {activeFreighters.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          <span className="font-medium">{f.name}</span>
                          <span className="ml-1 text-muted-foreground">
                            · {brl(Number(f.freight_value))} · {labelFreight(f.freight_type)}
                            {f.city_id ? ` · ${cityName(f.city_id)}` : ""}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              {storeId && productId && !prices.find((p) => p.store_id === storeId) && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Nenhum preço cadastrado no Comparador para esta loja / produto.
                </p>
              )}
            </Card>
          )}

          {/* Compra */}
          <Card icon={<Package className="h-3.5 w-3.5" />} title="Compra desta encomenda">
            <div
              className={`grid gap-3 ${
                hasBox ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2"
              }`}
            >
              <NumField
                label="Ampolas compradas"
                value={ampoulesQty}
                onChange={setAmpoulesQty}
              />
              <MoneyField
                label="Custo total das ampolas"
                value={totalAmpouleCost}
                onChange={setTotalAmpouleCost}
              />
              {hasBox && (
                <>
                  <NumField
                    label="Caixas compradas"
                    value={boxesQty}
                    onChange={setBoxesQty}
                  />
                  <MoneyField
                    label="Custo total das caixas"
                    value={totalBoxCost}
                    onChange={setTotalBoxCost}
                  />
                </>
              )}
            </div>
          </Card>

          {/* Frete */}
          <Card icon={<Truck className="h-3.5 w-3.5" />} title="Frete desta encomenda">
            <div className="grid gap-3 lg:grid-cols-[1fr_200px]">
              <div>
                <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Tipo de rateio
                </Label>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-white/[0.04] p-1 text-[11px]">
                  {(
                    [
                      ["fixed_order", "Fixo por encomenda"],
                      ["per_box", "Por caixa"],
                      ["per_unit", "Por ampola"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFreightMode(k)}
                      className={`rounded-md px-2 py-1.5 font-semibold transition ${
                        freightMode === k
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <MoneyField
                label="Valor do frete"
                value={freightValue}
                onChange={setFreightValue}
              />
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
              {freightMode === "fixed_order" &&
                "Rateia o valor total pela quantidade de ampolas (e caixas × ampolas/caixa) informadas acima."}
              {freightMode === "per_box" &&
                "Divide o valor pelas ampolas de cada caixa. Frete por caixa = valor cheio."}
              {freightMode === "per_unit" &&
                "Valor cobrado por ampola. Frete por caixa = valor × ampolas por caixa."}
            </p>
          </Card>

          {/* Prévia */}
          <Card
            icon={<Wand2 className="h-3.5 w-3.5" />}
            title="Prévia calculada"
            tone="primary"
            action={
              !autoApply && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onApply(breakdown)}
                  className="h-7 gradient-brand text-primary-foreground"
                >
                  Aplicar aos campos
                </Button>
              )
            }
          >
            <div
              className={`grid gap-2 ${
                hasBox ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2"
              }`}
            >
              <PreviewCell label="Custo / ampola" value={breakdown.costPerAmpoule} />
              <PreviewCell label="Frete / ampola" value={breakdown.shipPerAmpoule} />
              {hasBox && (
                <>
                  <PreviewCell label="Custo / caixa" value={breakdown.costPerBox} />
                  <PreviewCell label="Frete / caixa" value={breakdown.shipPerBox} />
                </>
              )}
            </div>
          </Card>
        </div>
      )}
    </section>
  );
}

/* -------------------- pequenos componentes -------------------- */

function SourceTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition ${
        active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function Card({
  icon,
  title,
  children,
  tone = "default",
  action,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  tone?: "default" | "primary";
  action?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border p-3.5 ${
        tone === "primary"
          ? "border-primary/25 bg-primary/[0.06]"
          : "border-white/[0.08] bg-white/[0.02]"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <span
            className={`grid h-5 w-5 place-items-center rounded-md ${
              tone === "primary"
                ? "bg-primary/20 text-primary"
                : "bg-white/[0.06] text-foreground/80"
            }`}
          >
            {icon}
          </span>
          {title}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
        inputMode="numeric"
        placeholder="0"
        className="h-9"
      />
    </Field>
  );
}

function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          R$
        </span>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9,.]/g, ""))}
          inputMode="decimal"
          placeholder="0,00"
          className="h-9 pl-8"
        />
      </div>
    </Field>
  );
}

function PreviewCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="num text-sm font-semibold text-foreground">{brl(value)}</div>
    </div>
  );
}
