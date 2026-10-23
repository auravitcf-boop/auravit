import { useEffect, useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Calculator, ClipboardCopy, CreditCard, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import { DEFAULT_INSTALLMENT_FOOTER, buildInstallmentMessage, calculateCreditCharge } from "@/utils/payment-fees";

const INSTALLMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function parseCurrency(value: string) {
  const sanitized = value.replace(/[^\d,.]/g, "");
  if (!sanitized) return 0;

  const lastComma = sanitized.lastIndexOf(",");
  const lastDot = sanitized.lastIndexOf(".");
  const decimalSeparator = lastComma > lastDot ? "," : ".";
  const separatorIndex = sanitized.lastIndexOf(decimalSeparator);
  const hasDecimalSeparator = separatorIndex >= 0;
  const integerPart = hasDecimalSeparator ? sanitized.slice(0, separatorIndex) : sanitized;
  const decimalPart = hasDecimalSeparator ? sanitized.slice(separatorIndex + 1) : "";
  const normalized = `${integerPart.replace(/\D/g, "")}.${decimalPart.replace(/\D/g, "").slice(0, 2)}`;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrencyInput(value: number) {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function FeeCalculatorTab() {
  const { data: appSettings, isLoading, isError, refetch } = useAppSettings();
  const [net, setNet] = useState<string>("");
  const { update } = useSettingsMutations();
  const [header, setHeader] = useState("");
  const [footer, setFooter] = useState(DEFAULT_INSTALLMENT_FOOTER);
  useEffect(() => {
    if (!appSettings) return;
    setHeader(appSettings.feeMessageHeader ?? "");
    setFooter(appSettings.feeMessageFooter ?? DEFAULT_INSTALLMENT_FOOTER);
  }, [appSettings]);
  const textsDirty = !!appSettings && (header !== (appSettings.feeMessageHeader ?? "") || footer !== (appSettings.feeMessageFooter ?? DEFAULT_INSTALLMENT_FOOTER));
  const saveTexts = async () => {
    try {
      await update.mutateAsync({ feeMessageHeader: header.trim() || null, feeMessageFooter: footer.trim() || null });
      toast.success("Mensagem salva.");
    } catch {
      toast.error("Não foi possível salvar a mensagem.");
    }
  };

  const netValue = parseCurrency(net);
  const hasValue = netValue > 0;

  const rows = useMemo(() => {
    if (!appSettings || !hasValue) return [];

    return INSTALLMENTS.map((n) => {
      const result = calculateCreditCharge(netValue, n, appSettings as unknown as Record<string, unknown>);
      return { n, fee: result.rate, isValid: result.isValid, charge: result.charge, perInstallment: result.perInstallment, feeAmount: result.feeAmount };
    });
  }, [appSettings, hasValue, netValue]);

  const installmentMessage = useMemo(() => {
    if (!appSettings || !hasValue) return "";
    return buildInstallmentMessage(netValue, appSettings as unknown as Record<string, unknown>, brl, { header, footer });
  }, [appSettings, hasValue, netValue, header, footer]);
  const _unused = useMemo(() => {
  }, [appSettings, hasValue, netValue]);

  const handleCopy = async () => {
    if (!installmentMessage) return;
    try {
      await navigator.clipboard.writeText(installmentMessage);
      toast.success("Opções de parcelamento copiadas! Cole no WhatsApp.");
    } catch {
      toast.error("Falha ao copiar. Tente novamente.");
    }
  };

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
          <Label htmlFor="net-value" className="text-[13px] font-medium text-foreground">Valor que você quer receber</Label>
          <div className="relative mt-2">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">R$</span>
            <Input
              id="net-value"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={net}
              onChange={(e) => setNet(e.target.value.replace(/[^\d,.]/g, ""))}
              onBlur={() => {
                if (hasValue) setNet(formatCurrencyInput(netValue));
              }}
              aria-describedby="net-value-hint"
              className="bg-muted/30 border-border pl-9 text-right text-foreground focus:border-primary rounded-md"
            />
          </div>
          <p id="net-value-hint" className="mt-2 text-[11px] text-muted-foreground">
            Valor líquido que deve restar após o desconto da taxa.
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-foreground">Mensagem copiada para o WhatsApp</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">O cabeçalho vem antes da lista de parcelas e o rodapé depois.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="fee-header" className="text-[13px] font-medium text-foreground">Cabeçalho</Label>
            <Textarea id="fee-header" rows={3} maxLength={500} value={header} onChange={(e) => setHeader(e.target.value)} placeholder="Ex.: Olá! Seguem as opções no cartão:" className="mt-2" />
          </div>
          <div>
            <Label htmlFor="fee-footer" className="text-[13px] font-medium text-foreground">Rodapé</Label>
            <Textarea id="fee-footer" rows={3} maxLength={500} value={footer} onChange={(e) => setFooter(e.target.value)} className="mt-2" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => { setHeader(""); setFooter(DEFAULT_INSTALLMENT_FOOTER); }} className="gap-2">
            <RotateCcw className="h-4 w-4" /> Restaurar padrão
          </Button>
          <Button type="button" size="sm" disabled={!textsDirty || update.isPending} onClick={() => void saveTexts()}>
            {update.isPending ? "Salvando..." : "Salvar mensagem"}
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-6 py-4">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">Valor a cobrar do cliente</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasValue}
            onClick={() => void handleCopy()}
            className="admin-shell gap-2"
          >
            <ClipboardCopy className="h-4 w-4" />
            Copiar
          </Button>
        </div>

        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 px-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando taxas configuradas…
          </div>
        ) : isError ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-6 text-center">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <div>
              <p className="text-sm font-semibold text-foreground">Não foi possível carregar as taxas</p>
              <p className="mt-1 text-xs text-muted-foreground">Tente novamente antes de fazer o cálculo.</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              <RotateCcw className="h-4 w-4" />
              Tentar novamente
            </Button>
          </div>
        ) : !hasValue ? (
          <div className="flex min-h-48 items-center justify-center px-6 text-center">
            <p className="max-w-sm text-sm text-muted-foreground">
              Digite um valor maior que zero para comparar todas as opções de parcelamento.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {rows.map((r) => (
              <div key={r.n} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-foreground">
                    {r.n === 1 ? "À vista (1x)" : `Crédito ${r.n}x`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Taxa {r.fee.toLocaleString("pt-BR")}%</p>
                </div>
                <div className="min-w-0 text-right">
                  {r.isValid ? (
                    <>
                      <p className="text-[15px] font-bold text-foreground">{brl(r.charge)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {r.n > 1 ? `${r.n}x de ${brl(r.perInstallment)} · ` : ""}
                        taxa {brl(r.feeAmount)}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-medium text-destructive">Taxa inválida</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        As taxas usadas são as definidas em Configurações › Configuração de Taxas.
      </p>
    </div>
  );
}
