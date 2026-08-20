import { useMemo, useState } from "react";
import { Trophy } from "lucide-react";
import { formatBRL } from "@/utils/format";

const FREIGHT_LABEL: Record<string, string> = {
  per_product: "Por un.",
  fixed: "Fixo",
  none: "Grátis",
};

interface CompareRow {
  key: string;
  storeName: string;
  cityName: string;
  freighterName: string;
  freightType: string;
  productPrice: number;
  qty: number;
  productTotal: number;
  freightUnit: number;
  freightTotal: number;
  total: number;
}

export function CompareSection({ rows, qty }: { rows: CompareRow[]; qty: number }) {
  const safeQty = qty || 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Melhores Ofertas</h3>
        <span className="chip">{rows.length} opções encontradas</span>
      </div>

      {rows.length === 0 ? (
        <div className="surface flex flex-col items-center justify-center py-12 text-center text-muted-foreground border border-border rounded-lg bg-card">
          <p>Nenhuma opção disponível para a quantidade selecionada.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {rows.map((r, i) => {
            const isBest = i === 0;
            const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}º`;
            return (
              <div key={r.key}
                className={`grid gap-4 rounded-lg border p-5 transition sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center bg-card ${
                  isBest
                    ? "border-primary/20 ring-1 ring-primary/10 shadow-lg"
                    : "border-border shadow-sm"
                }`}>
                <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg text-lg font-black ${
                  isBest ? "bg-primary/10 text-primary border border-primary/20" : "bg-[#121519] text-muted-foreground border border-border"
                }`}>
                  {medal}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="truncate text-base font-semibold text-foreground">{r.storeName}</div>
                    <span className="chip text-[10px]">{r.cityName}</span>
                    {isBest && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary">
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
                  <div className={`num text-2xl font-bold ${isBest ? "text-foreground" : "text-muted-foreground"}`}>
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
