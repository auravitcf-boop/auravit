import { MapPin, MessageCircle, ChevronDown, CheckCircle2, Calculator, ArrowRight, ExternalLink, ShieldCheck } from "lucide-react";
import { useAppSettings } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import { PAYMENT_LABELS, type PaymentMethod } from "@/types";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function waLink(phone: string, text?: string) {
  const d = (phone ?? "").replace(/\D/g, "");
  const num = d.length > 11 ? d : `55${d}`;
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return d ? `https://wa.me/${num}${q}` : `https://wa.me/${q}`;
}

export function mapsLink(address: string) {
  const cleanAddress = (address || "").trim();
  if (!cleanAddress) return "#";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddress)}`;
}

export function StopCard({
  index, clientName, whatsapp, address, amount, paymentMethod, installments, done, onToggleDone, onUpdatePayment, onUpdateInstallments,
}: {
  index: number;
  clientName: string;
  whatsapp: string;
  address: string;
  amount: number;
  paymentMethod?: PaymentMethod | string | null;
  installments?: number;
  done?: boolean;
  onToggleDone?: () => void;
  onUpdatePayment?: (method: PaymentMethod) => void;
  onUpdateInstallments?: (n: number) => void;
}) {
  const { data: fees } = useAppSettings();
  const [detailsOpen, setDetailsOpen] = useState(!installments);

  const payLabel = paymentMethod
    ? (PAYMENT_LABELS[paymentMethod as PaymentMethod] ?? String(paymentMethod)) + (installments && installments > 1 ? ` (${installments}x)` : "")
    : "A combinar";

  return (
    <div className={cn(
      "group relative overflow-hidden rounded-2xl border border-border/40 bg-card p-6 transition-all duration-300 hover:border-border hover:shadow-xl",
      done && "opacity-60 grayscale-[0.2]"
    )}>
      {done ? (
        <div className="flex items-center justify-between cursor-pointer" onClick={onToggleDone}>
          <div className="flex items-center gap-4 min-w-0">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm font-bold text-foreground truncate">{clientName || "Cliente"}</span>
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Entregue</span>
            </div>
          </div>
          <div className="text-right">
             <div className="num font-display text-base font-bold text-foreground/60">{brl(amount)}</div>
             <div className="text-[9px] font-bold uppercase tracking-tighter text-muted-foreground/40">{payLabel}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/10 border border-primary/20 text-[11px] font-bold text-primary shadow-sm">
                  {index + 1}
                </span>
                <span className="truncate text-base font-bold tracking-tight text-foreground">{clientName || "Cliente"}</span>
              </div>
              <div className="mt-2 flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
                <p className="text-xs leading-relaxed text-muted-foreground/60">{address || "Endereço não informado"}</p>
              </div>
            </div>
            <div className="text-right">
              <div className="num font-display text-2xl font-bold tracking-tight text-foreground">{brl(amount)}</div>
              
              <DropdownMenu>
                <DropdownMenuTrigger className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 transition hover:text-primary outline-none">
                  {payLabel}
                  <ChevronDown className="h-3 w-3" />
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-56 rounded-xl border-border bg-popover p-1 shadow-2xl">
                  <div className="px-2.5 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/40">Alterar Pagamento</div>
                  {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                    <DropdownMenuItem
                      key={m}
                      onClick={() => onUpdatePayment?.(m)}
                      className="rounded-lg py-2.5 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {m === 'pix' && <span className="flex h-5 w-5 items-center justify-center rounded bg-emerald-500/10 text-[10px]">📱</span>}
                        {m === 'cartao' && <span className="flex h-5 w-5 items-center justify-center rounded bg-blue-500/10 text-[10px]">💳</span>}
                        {m === 'debito' && <span className="flex h-5 w-5 items-center justify-center rounded bg-sky-500/10 text-[10px]">💳</span>}
                        {PAYMENT_LABELS[m]}
                      </div>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {(paymentMethod === "cartao" || paymentMethod === "debito") && (
            <div className="mt-5 overflow-hidden rounded-xl border border-border/40 bg-muted/5 p-4">
              {paymentMethod === "cartao" ? (
                <div>
                  <details className="group" open={detailsOpen} onToggle={(e) => setDetailsOpen((e.target as HTMLDetailsElement).open)}>
                    <summary className="flex cursor-pointer items-center justify-between list-none outline-none">
                      <div className="flex items-center gap-2">
                        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">
                          {installments ? `Parcelas: ${installments}x` : "Configurar Parcelamento"}
                        </p>
                      </div>
                      <ChevronDown className="h-3 w-3 text-muted-foreground/40 transition-transform group-open:rotate-180" />
                    </summary>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((parcela) => {
                        const feeKey = `feeCredit${parcela}x` as keyof typeof fees;
                        const feeRate = (fees as any)?.[feeKey] ?? 0;
                        
                        const totalComTaxa = amount / (1 - (feeRate / 100));
                        const isSelected = installments === parcela;
                        
                        return (
                          <button 
                            key={parcela} 
                            type="button"
                            onClick={() => {
                              onUpdateInstallments?.(parcela);
                              setDetailsOpen(false);
                            }}
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-xs transition-all active:scale-95",
                              isSelected 
                                ? "border-primary/30 bg-primary/10 text-primary font-bold shadow-sm" 
                                : "border-border/40 bg-card text-muted-foreground hover:border-border hover:bg-muted"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <span className={cn("num font-bold", isSelected ? "text-primary" : "text-muted-foreground/40")}>{parcela}x</span>
                              <div className="flex flex-col items-start">
                                <span className="num font-bold">{brl(totalComTaxa)}</span>
                                {parcela === 1 && <span className="text-[8px] font-black uppercase tracking-tighter text-muted-foreground/40">À vista</span>}
                              </div>
                            </div>
                            {isSelected && <ShieldCheck className="h-3.5 w-3.5 text-primary" />}
                          </button>
                        );
                      })}
                    </div>
                  </details>
                </div>
              ) : (
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">
                      Valor no Débito
                    </p>
                    <Calculator className="h-3 w-3 text-muted-foreground/40" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/40 bg-card p-3">
                    <span className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest">Taxa ({fees?.feeDebit ?? 1.5}%)</span>
                    <span className="num font-bold text-foreground text-sm tracking-tight">{brl(amount / (1 - ((fees?.feeDebit ?? 1.5) / 100)))}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border/20 pt-4">
            <div className="flex items-center gap-2">
              <a href={waLink(whatsapp)} target="_blank" rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 text-[10px] font-bold uppercase tracking-widest text-emerald-500 transition-all hover:bg-emerald-500/10 active:scale-95 shadow-sm shadow-emerald-500/5">
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <a href={mapsLink(address)} target="_blank" rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-sky-500/20 bg-sky-500/5 px-4 text-[10px] font-bold uppercase tracking-widest text-sky-500 transition-all hover:bg-sky-500/10 active:scale-95 shadow-sm shadow-sky-500/5">
                <ExternalLink className="h-3.5 w-3.5" /> Maps
              </a>
            </div>
            {onToggleDone && (
              <button onClick={onToggleDone}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-6 text-[10px] font-bold uppercase tracking-widest text-primary-foreground transition-all hover:bg-primary/90 active:scale-95 shadow-lg shadow-primary/20">
                <CheckCircle2 className="h-3.5 w-3.5" /> Entregue
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
