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
      "group relative overflow-hidden rounded-2xl border border-[#292e33] bg-[#171a1d] p-6 transition-all duration-300 hover:border-[#2f806f]/30 hover:shadow-2xl",
      done && "opacity-60 grayscale-[0.2]"
    )}>
      {done ? (
        <div className="flex items-center justify-between cursor-pointer" onClick={onToggleDone}>
          <div className="flex items-center gap-4 min-w-0">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#2f806f]/10 border border-[#2f806f]/20 text-[#2f806f] shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm font-bold text-[#f5f7f8] truncate">{clientName || "Cliente"}</span>
              <span className="text-[10px] font-bold text-[#2f806f] uppercase tracking-widest">Entregue</span>
            </div>
          </div>
          <div className="text-right">
             <div className="num font-display text-base font-bold text-[#f5f7f8]/60">{brl(amount)}</div>
             <div className="text-[9px] font-bold uppercase tracking-tighter text-[#8d99a6]/40">{payLabel}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#2f806f]/10 border border-[#2f806f]/20 text-[11px] font-bold text-[#2f806f] shadow-sm">
                  {index + 1}
                </span>
                <span className="truncate text-base font-bold tracking-tight text-[#f5f7f8]">{clientName || "Cliente"}</span>
              </div>
              <div className="mt-2 flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8d99a6]/40" />
                <p className="text-xs leading-relaxed text-[#8d99a6]/60">{address || "Endereço não informado"}</p>
              </div>
            </div>
            <div className="text-right">
               <div className="num font-display text-2xl font-bold tracking-tight text-[#f5f7f8]">{brl(amount)}</div>
              
              <DropdownMenu>
                <DropdownMenuTrigger className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#8d99a6]/40 transition hover:text-[#4c9aff] outline-none">
                  {payLabel}
                  <ChevronDown className="h-3 w-3" />
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-56 rounded-xl border-[#292e33] bg-[#14171a] p-1 shadow-2xl">
                  <div className="px-2.5 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/40">Alterar Pagamento</div>
                  {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                    <DropdownMenuItem
                      key={m}
                      onClick={() => onUpdatePayment?.(m)}
                      className="rounded-lg py-2.5 text-xs font-medium text-[#f5f7f8] focus:bg-[#202428] focus:text-[#f5f7f8] cursor-pointer transition-colors"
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
            <div className="mt-5 overflow-hidden rounded-xl border border-[#292e33] bg-[#202428]/20 p-4">
              {paymentMethod === "cartao" ? (
                <div>
                  <details className="group" open={detailsOpen} onToggle={(e) => setDetailsOpen((e.target as HTMLDetailsElement).open)}>
                    <summary className="flex cursor-pointer items-center justify-between list-none outline-none">
                      <div className="flex items-center gap-2">
                        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/60">
                          {installments ? `Parcelas: ${installments}x` : "Configurar Parcelamento"}
                        </p>
                      </div>
                      <ChevronDown className="h-3 w-3 text-[#8d99a6]/40 transition-transform group-open:rotate-180" />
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
                                ? "border-[#2f806f]/30 bg-[#2f806f]/10 text-[#2f806f] font-bold shadow-sm" 
                                : "border-[#292e33] bg-[#171a1d] text-[#8d99a6] hover:border-[#2f806f]/20 hover:bg-[#202428]"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <span className={cn("num font-bold", isSelected ? "text-[#2f806f]" : "text-[#8d99a6]/40")}>{parcela}x</span>
                              <div className="flex flex-col items-start">
                                <span className="num font-bold">{brl(totalComTaxa)}</span>
                                {parcela === 1 && <span className="text-[8px] font-black uppercase tracking-tighter text-[#8d99a6]/40">À vista</span>}
                              </div>
                            </div>
                            {isSelected && <ShieldCheck className="h-3.5 w-3.5 text-[#2f806f]" />}
                          </button>
                        );
                      })}
                    </div>
                  </details>
                </div>
              ) : (
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/60">
                      Valor no Débito
                    </p>
                    <Calculator className="h-3 w-3 text-[#8d99a6]/40" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#292e33] bg-[#171a1d] p-3">
                    <span className="text-[10px] font-bold text-[#8d99a6]/40 uppercase tracking-widest">Taxa ({fees?.feeDebit ?? 1.5}%)</span>
                    <span className="num font-bold text-[#f5f7f8] text-sm tracking-tight">{brl(amount / (1 - ((fees?.feeDebit ?? 1.5) / 100)))}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#292e33] pt-4">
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
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#2f806f] px-6 text-[10px] font-bold uppercase tracking-widest text-white transition-all hover:bg-[#2f806f]/90 active:scale-95 shadow-lg shadow-[#2f806f]/20">
                <CheckCircle2 className="h-3.5 w-3.5" /> Entregue
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
