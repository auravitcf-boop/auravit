import { useEffect, useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Calculator, ClipboardCopy, CreditCard, Loader2, MessageSquareText, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
  const [msgOpen, setMsgOpen] = useState(false);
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

  const handleCopy = async () => {
    if (!installmentMessage) return;
    try {
      await navigator.clipboard.writeText(installmentMessage);
      toast.success("Opções de parcelamento copiadas! Cole no WhatsApp.");
    } catch {
      toast.error("Falha ao copiar. Tente novamente.");
    }
  };

  const status = isLoading ? "loading" : isError ? "error" : !hasValue ? "empty" : "ready";

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <section className="glass-strong relative overflow-hidden rounded-[28px] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 h-56 w-56 rounded-full bg-primary-glow/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30">
                <Calculator className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Simulador</p>
                <h3 className="font-display text-xl font-bold text-foreground">Calculadora de Taxas</h3>
              </div>
            </div>
            <Label htmlFor="net-value" className="mt-6 block text-xs font-medium text-muted-foreground">
              Valor que você quer receber
            </Label>
            <div className="mt-2 flex items-baseline gap-2 border-b border-border/70 pb-2 focus-within:border-primary">
              <span className="font-display text-2xl font-semibold text-muted-foreground">R$</span>
              <input
                id="net-value"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={net}
                onChange={(e) => setNet(e.target.value.replace(/[^\d,.]/g, ""))}
                onBlur={() => { if (hasValue) setNet(formatCurrencyInput(netValue)); }}
                aria-describedby="net-value-hint"
                className="w-full min-w-0 bg-transparent font-display text-4xl font-extrabold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/40 sm:text-5xl"
              />
            </div>
            <p id="net-value-hint" className="mt-2 text-[11px] text-muted-foreground">
              Valor líquido que deve restar após o desconto da taxa.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Dialog open={msgOpen} onOpenChange={setMsgOpen}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" size="icon" aria-label="Editar mensagem" className="h-11 w-11 rounded-full">
                      <MessageSquareText className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                </TooltipTrigger>
                <TooltipContent>Editar mensagem</TooltipContent>
              </Tooltip>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Mensagem copiada para o WhatsApp</DialogTitle>
                  <DialogDescription>O cabeçalho vem antes da lista de parcelas e o rodapé depois.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4">
                  <div>
                    <Label htmlFor="fee-header" className="text-[13px]">Cabeçalho</Label>
                    <Textarea id="fee-header" rows={3} maxLength={500} value={header} onChange={(e) => setHeader(e.target.value)} placeholder="Ex.: Olá! Seguem as opções no cartão:" className="mt-2" />
                  </div>
                  <div>
                    <Label htmlFor="fee-footer" className="text-[13px]">Rodapé</Label>
                    <Textarea id="fee-footer" rows={3} maxLength={500} value={footer} onChange={(e) => setFooter(e.target.value)} className="mt-2" />
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => { setHeader(""); setFooter(DEFAULT_INSTALLMENT_FOOTER); }} className="gap-2">
                    <RotateCcw className="h-4 w-4" /> Restaurar padrão
                  </Button>
                  <Button type="button" size="sm" disabled={!textsDirty || update.isPending} onClick={() => void saveTexts()}>
                    {update.isPending ? "Salvando..." : "Salvar mensagem"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button type="button" disabled={!hasValue} onClick={() => void handleCopy()} className="h-11 gap-2 rounded-full px-6">
              <ClipboardCopy className="h-4 w-4" /> Copiar
            </Button>
          </div>
        </div>
      </section>

      {status === "loading" ? (
        <div className="glass-surface flex min-h-48 items-center justify-center gap-2 rounded-[24px] text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando taxas configuradas…
        </div>
      ) : status === "error" ? (
        <div className="glass-surface flex min-h-48 flex-col items-center justify-center gap-3 rounded-[24px] px-6 text-center">
          <AlertCircle className="h-6 w-6 text-destructive" />
          <div>
            <p className="text-sm font-semibold text-foreground">Não foi possível carregar as taxas</p>
            <p className="mt-1 text-xs text-muted-foreground">Tente novamente antes de fazer o cálculo.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            <RotateCcw className="h-4 w-4" /> Tentar novamente
          </Button>
        </div>
      ) : status === "empty" ? (
        <div className="glass-surface flex min-h-48 flex-col items-center justify-center gap-3 rounded-[24px] px-6 text-center">
          <CreditCard className="h-6 w-6 text-primary" />
          <p className="max-w-sm text-sm text-muted-foreground">
            Digite um valor maior que zero para comparar todas as opções de parcelamento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {rows.map((r) => (
            <div
              key={r.n}
              className={`glass-surface glass-hover relative overflow-hidden rounded-[22px] p-4 ${r.n === 1 ? "ring-1 ring-primary/40" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl font-extrabold text-primary">{r.n}x</span>
                <span className="rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {r.fee.toLocaleString("pt-BR")}%
                </span>
              </div>
              {r.isValid ? (
                <>
                  <p className="mt-3 font-display text-lg font-bold text-foreground">
                    {r.n > 1 ? brl(r.perInstallment) : brl(r.charge)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.n > 1 ? `Total ${brl(r.charge)}` : "À vista"} · taxa {brl(r.feeAmount)}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-xs font-medium text-destructive">Taxa inválida</p>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-center text-[11px] text-muted-foreground">
        As taxas usadas são as definidas em Configurações › Configuração de Taxas.
      </p>
    </div>
  );
}
