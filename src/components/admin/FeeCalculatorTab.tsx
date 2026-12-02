import { useEffect, useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Copy, CreditCard, Loader2, MessageSquareText, RotateCcw } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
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
  const [sel, setSel] = useState(1);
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

  const status = isLoading ? "loading" : isError ? "error" : !hasValue ? "empty" : "ready";
  const selRow = rows.find((r) => r.n === sel && r.isValid);
  const copyOne = async (r: (typeof rows)[number]) => {
    const text =
      r.n === 1
        ? `À vista no cartão: ${brl(r.charge)}`
        : `${r.n}x de ${brl(r.perInstallment)} no cartão (total ${brl(r.charge)})`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${r.n}x copiada`);
    } catch {
      toast.error("Falha ao copiar. Tente novamente.");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">Calculadora</h1>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5">
          <div>
            <Label htmlFor="net-value" className="mb-2 block text-[13px] font-bold text-muted-foreground">
              Quanto você quer receber
            </Label>
            <div className="flex h-14 items-center gap-2 rounded-xl border border-primary bg-[#1b2129] px-4 shadow-[0_0_0_3px_rgba(43,139,230,.18)]">
              <span className="text-lg font-bold text-muted-foreground">R$</span>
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
                className="num w-full min-w-0 bg-transparent text-[26px] font-extrabold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/40"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={!hasValue}
              onClick={() => void handleCopy()}
              className="h-[38px] flex-1 gap-2 rounded-[10px] font-bold"
            >
              <Copy className="h-4 w-4" /> Copiar mensagem para o cliente
            </Button>
            <Dialog open={msgOpen} onOpenChange={setMsgOpen}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DialogTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Editar mensagem"
                      className="h-[38px] w-[38px] shrink-0 rounded-[10px] border-border bg-[#1b2129]"
                    >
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
          {selRow && (
            <div className="flex justify-between border-t border-border/60 pt-3 text-[13px] text-muted-foreground">
              <span>Selecionado</span>
              <b className="num text-foreground">
                {selRow.n === 1 ? `À vista ${brl(selRow.charge)}` : `${selRow.n}x de ${brl(selRow.perInstallment)}`}
              </b>
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Taxas de{" "}
            <Link to="/admin/configuracoes" className="font-bold text-[#4db3ff]">
              Configurações › Taxas do cartão
            </Link>
            .
          </p>
        </section>

        <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          {status === "loading" ? (
            <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando taxas configuradas…
            </div>
          ) : status === "error" ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-6 text-center">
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
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-6 text-center">
              <CreditCard className="h-6 w-6 text-muted-foreground" />
              <p className="max-w-sm text-sm text-muted-foreground">Digite o valor para ver as parcelas de 1x a 12x.</p>
            </div>
          ) : (
            <div>
              <div className="grid h-10 grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_30px] items-center gap-2.5 border-b border-border/60 px-3 text-xs font-bold text-muted-foreground sm:grid-cols-[52px_minmax(0,1fr)_minmax(0,1fr)_64px_32px] sm:px-4">
                <span>Parcelas</span>
                <span className="text-right">Parcela</span>
                <span className="text-right">Total a cobrar</span>
                <span className="hidden text-right sm:block">Taxa</span>
                <span />
              </div>
              {rows.map((r) => (
                <div
                  key={r.n}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSel(r.n)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSel(r.n);
                  }}
                  className={cn(
                    "grid h-11 cursor-pointer grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_30px] items-center gap-2.5 border-b border-border/60 px-3 text-sm transition last:border-b-0 sm:grid-cols-[52px_minmax(0,1fr)_minmax(0,1fr)_64px_32px] sm:px-4",
                    sel === r.n ? "bg-primary/[0.12] shadow-[inset_3px_0_0_#2b8be6]" : "hover:bg-white/[0.03]",
                  )}
                >
                  <span className="font-extrabold text-foreground">{r.n}x</span>
                  {r.isValid ? (
                    <>
                      <span className="num whitespace-nowrap text-right text-foreground">
                        {brl(r.n > 1 ? r.perInstallment : r.charge)}
                      </span>
                      <span className="num whitespace-nowrap text-right font-bold text-foreground">
                        {brl(r.charge)}
                      </span>
                    </>
                  ) : (
                    <span className="col-span-2 text-right text-xs font-medium text-destructive">Taxa inválida</span>
                  )}
                  <span className="num hidden whitespace-nowrap text-right text-[13px] text-muted-foreground sm:block">
                    {r.fee.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}%
                  </span>
                  <button
                    type="button"
                    title="Copiar esta parcela"
                    aria-label={`Copiar ${r.n}x`}
                    disabled={!r.isValid}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSel(r.n);
                      void copyOne(r);
                    }}
                    className="grid h-[30px] w-[30px] place-items-center rounded-lg text-muted-foreground transition hover:bg-white/[0.06] hover:text-foreground disabled:opacity-30"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
