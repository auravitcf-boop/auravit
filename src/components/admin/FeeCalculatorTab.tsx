import { useEffect, useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  Calculator,
  ClipboardCopy,
  CreditCard,
  Loader2,
  MessageSquareText,
  RotateCcw,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import { DEFAULT_INSTALLMENT_FOOTER, buildInstallmentMessage, calculateCreditCharge } from "@/utils/payment-fees";

const INSTALLMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** Parcelas que os clientes mais pedem; ficam destacadas na tabela. */
const POPULAR = [1, 3, 6, 10, 12];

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
  const textsDirty =
    !!appSettings &&
    (header !== (appSettings.feeMessageHeader ?? "") ||
      footer !== (appSettings.feeMessageFooter ?? DEFAULT_INSTALLMENT_FOOTER));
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
      return {
        n,
        fee: result.rate,
        isValid: result.isValid,
        charge: result.charge,
        perInstallment: result.perInstallment,
        feeAmount: result.feeAmount,
      };
    });
  }, [appSettings, hasValue, netValue]);

  const installmentMessage = useMemo(() => {
    if (!appSettings || !hasValue) return "";
    return buildInstallmentMessage(netValue, appSettings as unknown as Record<string, unknown>, brl, {
      header,
      footer,
    });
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

  const copyOne = async (n: number, per: number, total: number) => {
    const text = n > 1 ? `${n}x de ${brl(per)} no cartão (total ${brl(total)})` : `${brl(total)} no cartão à vista`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${n}x copiado.`);
    } catch {
      toast.error("Falha ao copiar. Tente novamente.");
    }
  };

  const status = isLoading ? "loading" : isError ? "error" : !hasValue ? "empty" : "ready";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        <section className="relative self-start overflow-hidden rounded-[24px] bg-gradient-to-br from-primary to-primary/75 p-5 text-primary-foreground sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-30 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:16px_16px] [mask-image:linear-gradient(135deg,transparent_35%,black)]"
          />
          <div className="relative flex h-full flex-col">
            <Label
              htmlFor="net-value"
              className="flex items-center gap-2 font-display text-xl font-bold text-primary-foreground"
            >
              <Calculator className="h-5 w-5" /> Quanto você quer receber?
            </Label>
            <p id="net-value-hint" className="mt-1 text-sm text-primary-foreground/80">
              O valor que fica para você depois da taxa da maquininha.
            </p>
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-background/90 px-5 py-3 focus-within:ring-2 focus-within:ring-primary-foreground/60">
              <span className="font-display text-xl font-semibold text-muted-foreground">R$</span>
              <input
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
                className="w-full min-w-0 bg-transparent font-display text-3xl font-extrabold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/40"
              />
            </div>

            <div className="mt-4 flex items-center gap-3">
              <Button
                type="button"
                disabled={!hasValue}
                onClick={() => void handleCopy()}
                className="h-12 flex-1 gap-2 rounded-2xl bg-primary-foreground/15 text-base font-semibold text-primary-foreground hover:bg-primary-foreground/25"
              >
                <ClipboardCopy className="h-5 w-5" /> Copiar todas
              </Button>
              <Dialog open={msgOpen} onOpenChange={setMsgOpen}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DialogTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        aria-label="Editar mensagem"
                        className="h-12 w-12 rounded-2xl bg-background text-foreground hover:bg-background/80"
                      >
                        <MessageSquareText className="h-5 w-5" />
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
                      <Label htmlFor="fee-header" className="text-[13px]">
                        Cabeçalho
                      </Label>
                      <Textarea
                        id="fee-header"
                        rows={3}
                        maxLength={500}
                        value={header}
                        onChange={(e) => setHeader(e.target.value)}
                        placeholder="Ex.: Olá! Seguem as opções no cartão:"
                        className="mt-2"
                      />
                    </div>
                    <div>
                      <Label htmlFor="fee-footer" className="text-[13px]">
                        Rodapé
                      </Label>
                      <Textarea
                        id="fee-footer"
                        rows={3}
                        maxLength={500}
                        value={footer}
                        onChange={(e) => setFooter(e.target.value)}
                        className="mt-2"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setHeader("");
                        setFooter(DEFAULT_INSTALLMENT_FOOTER);
                      }}
                      className="gap-2"
                    >
                      <RotateCcw className="h-4 w-4" /> Restaurar padrão
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!textsDirty || update.isPending}
                      onClick={() => void saveTexts()}
                    >
                      {update.isPending ? "Salvando..." : "Salvar mensagem"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <p className="mt-3 text-xs text-primary-foreground/80">
              “Copiar todas” copia as 12 parcelas prontas para o WhatsApp. Para mandar só uma, use o botão de copiar da
              linha.
            </p>
          </div>
        </section>

        <section className="min-w-0 rounded-[28px] border border-border bg-card p-4 sm:p-6">
          {status === "loading" ? (
            <div className="flex h-full min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando taxas configuradas…
            </div>
          ) : status === "error" ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 px-6 text-center">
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
            <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 px-6 text-center">
              <CreditCard className="h-6 w-6 text-primary" />
              <p className="max-w-sm text-sm text-muted-foreground">
                Digite um valor maior que zero para ver todas as opções de parcelamento.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="px-3 py-3 font-medium">Parcelas</th>
                    <th className="px-3 py-3 font-medium">Valor da parcela</th>
                    <th className="px-3 py-3 font-medium">Total a cobrar</th>
                    <th className="px-3 py-3 text-right font-medium">Taxa %</th>
                    <th className="w-10 px-2 py-3" aria-label="Copiar" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.n}
                      className={`border-b border-border/60 last:border-0 ${POPULAR.includes(r.n) ? "bg-primary/[0.07]" : ""}`}
                    >
                      <td className="px-3 py-3 font-bold text-foreground">
                        {r.n}x
                        {POPULAR.includes(r.n) && (
                          <span className="ml-1.5 align-middle text-[10px] font-semibold text-primary">
                            mais pedida
                          </span>
                        )}
                      </td>
                      {r.isValid ? (
                        <>
                          <td className="num px-3 py-3 text-foreground">
                            {brl(r.n > 1 ? r.perInstallment : r.charge)}
                          </td>
                          <td className="num px-3 py-3 text-foreground">{brl(r.charge)}</td>
                        </>
                      ) : (
                        <td colSpan={2} className="px-3 py-3 text-xs font-medium text-destructive">
                          Taxa inválida
                        </td>
                      )}
                      <td className="num px-3 py-3 text-right text-muted-foreground">
                        {r.fee.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}%
                      </td>
                      <td className="px-2 py-2 text-right">
                        {r.isValid && (
                          <button
                            type="button"
                            title={`Copiar ${r.n}x`}
                            aria-label={`Copiar ${r.n}x`}
                            onClick={() => void copyOne(r.n, r.n > 1 ? r.perInstallment : r.charge, r.charge)}
                            className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                          >
                            <ClipboardCopy className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        As taxas usadas são as definidas em Configurações › Configuração de Taxas.
      </p>
    </div>
  );
}
