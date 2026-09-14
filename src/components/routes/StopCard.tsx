import { MapPin, MessageCircle, ChevronDown, CheckCircle2, Calculator, ArrowRight, ExternalLink } from "lucide-react";
import { useAppSettings } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import { PAYMENT_LABELS, type PaymentMethod } from "@/types";
import { cn } from "@/lib/utils";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

  const visiblePaymentMethod = paymentMethod === "dinheiro" ? null : paymentMethod;
  const payLabel = visiblePaymentMethod
    ? (PAYMENT_LABELS[visiblePaymentMethod as PaymentMethod] ?? String(visiblePaymentMethod)) + (installments && installments > 1 ? ` (${installments}x)` : "")
    : "A combinar";

  return (
    <div className={cn(
      "group relative overflow-hidden rounded-2xl border border-[#292e33] bg-[#171a1d] p-6 transition-all duration-300 hover:border-[#0870C9]/30 hover:shadow-2xl",
      done && "opacity-60 grayscale-[0.2]"
    )}>
      {done ? (
        <div className="flex items-center justify-between cursor-pointer" onClick={onToggleDone}>
          <div className="flex items-center gap-4 min-w-0">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0870C9]/10 border border-[#0870C9]/20 text-[#0870C9] shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm font-bold text-[#f5f7f8] truncate">{clientName || "Cliente"}</span>
              <span className="text-[10px] font-bold text-[#0870C9] uppercase tracking-widest">Entregue</span>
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
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0870C9]/10 border border-[#0870C9]/20 text-[11px] font-bold text-[#0870C9] shadow-sm">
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
                  {(["pix", "cartao"] as PaymentMethod[]).map((m) => (
                    <DropdownMenuItem
                      key={m}
                      onClick={() => onUpdatePayment?.(m)}
                      className="rounded-lg py-2.5 text-xs font-medium text-[#f5f7f8] focus:bg-[#202428] focus:text-[#f5f7f8] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {m === 'pix' && <span className="flex h-5 w-5 items-center justify-center rounded bg-emerald-500/10 text-[10px]">📱</span>}
                        {m === 'cartao' && <span className="flex h-5 w-5 items-center justify-center rounded bg-blue-500/10 text-[10px]">💳</span>}
                        {PAYMENT_LABELS[m]}
                      </div>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {visiblePaymentMethod === "cartao" && (
            <div className="mt-5 overflow-hidden rounded-xl border border-[#292e33] bg-[#202428]/20 p-4">
              <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/60">
                {installments ? `Parcelas: ${installments}x` : "Configurar Parcelamento"}
              </Label>
              <Select
                value={installments ? String(installments) : undefined}
                onValueChange={(v) => onUpdateInstallments?.(Number(v))}
              >
                <SelectTrigger className="mt-3 h-11 rounded-lg border-[#292e33] bg-[#171a1d] text-[#8d99a6] focus:ring-[#0870C9]/30">
                  <SelectValue placeholder="Selecione o total a cobrar" />
                </SelectTrigger>
                <SelectContent className="rounded-lg border-[#292e33] bg-[#171a1d] text-[#8d99a6]">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((parcela) => {
                    const totalComTaxa = calculateCreditCharge(amount, parcela, fees as unknown as Record<string, unknown>).charge;
                    const label = parcela === 1 ? "À vista" : `${parcela}x`;
                    return (
                      <SelectItem
                        key={parcela}
                        value={String(parcela)}
                        className="text-xs focus:bg-[#0870C9]/10 focus:text-[#0870C9]"
                      >
                        {label}: {brl(totalComTaxa)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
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
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#0870C9] px-6 text-[10px] font-bold uppercase tracking-widest text-white transition-all hover:bg-[#0870C9]/90 active:scale-95 shadow-lg shadow-[#0870C9]/20">
                <CheckCircle2 className="h-3.5 w-3.5" /> Entregue
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
