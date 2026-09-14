import { useMemo, useState } from "react";
import { Calculator, CreditCard } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppSettings } from "@/hooks/useDb";
import { brl } from "@/utils/format";

const INSTALLMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function FeeCalculatorTab() {
  const { data: appSettings } = useAppSettings();
  const [net, setNet] = useState<string>("");

  const netValue = Number(String(net).replace(",", ".")) || 0;

  const rows = useMemo(() => {
    return INSTALLMENTS.map((n) => {
      const fee = Number((appSettings as any)?.[`feeCredit${n}x`] ?? 0);
      const factor = 1 - fee / 100;
      const charge = factor > 0 ? netValue / factor : 0;
      return {
        n,
        fee,
        charge,
        perInstallment: charge / n,
        feeAmount: charge - netValue,
      };
    });
  }, [appSettings, netValue]);

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto">
      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border/50 bg-muted/20 text-muted-foreground">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-foreground">Calculadora de Taxas</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Informe quanto você quer receber e veja o valor a cobrar do cliente em cada parcelamento.
            </p>
          </div>
        </div>

        <div className="mt-6 max-w-xs">
          <Label className="text-[13px] font-medium text-foreground">Valor que você quer receber</Label>
          <div className="relative mt-2">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">R$</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              placeholder="0,00"
              value={net}
              onChange={(e) => setNet(e.target.value)}
              className="bg-muted/30 border-border pl-9 text-right text-foreground focus:border-primary rounded-md"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="flex items-center gap-2 border-b border-border/60 px-6 py-4">
          <CreditCard className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">Valor a cobrar do cliente</span>
        </div>

        <div className="divide-y divide-border/50">
          {rows.map((r) => (
            <div key={r.n} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
              <div className="min-w-[120px]">
                <p className="text-[14px] font-medium text-foreground">
                  {r.n === 1 ? "À vista (1x)" : `Crédito ${r.n}x`}
                </p>
                <p className="text-[11px] text-muted-foreground">Taxa {r.fee.toLocaleString("pt-BR")}%</p>
              </div>
              <div className="text-right">
                <p className="text-[15px] font-bold text-foreground">{brl(r.charge)}</p>
                <p className="text-[11px] text-muted-foreground">
                  {r.n > 1 ? `${r.n}x de ${brl(r.perInstallment)} · ` : ""}
                  taxa {brl(r.feeAmount)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground">
        As taxas usadas são as definidas em Configurações › Configuração de Taxas.
      </p>
    </div>
  );
}
