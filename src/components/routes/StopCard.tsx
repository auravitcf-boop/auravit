import { MapPin, MessageCircle, ChevronDown, CheckCircle2, Calculator, ArrowRight, ExternalLink, QrCode } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PixQrDialog } from "./PixQrDialog";
import { useAppSettings } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import { PAYMENT_LABELS, type PaymentMethod } from "@/types";
import { cn } from "@/lib/utils";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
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
  const [pixOpen, setPixOpen] = useState(false);

  const visiblePaymentMethod = paymentMethod === "dinheiro" ? null : paymentMethod;
  const payLabel = visiblePaymentMethod
    ? (PAYMENT_LABELS[visiblePaymentMethod as PaymentMethod] ?? String(visiblePaymentMethod)) + (installments && installments > 1 ? ` (${installments}x)` : "")
    : "A combinar";

  return (
    <div className={cn(
      "group relative overflow-hidden rounded-lg border border-border bg-card p-5 shadow-subtle transition-all duration-300 hover:border-primary/30 hover:shadow-card sm:p-6",
      done && "opacity-60 grayscale-[0.2]"
    )}>
      {done ? (
        <div className="flex items-center justify-between cursor-pointer" onClick={onToggleDone}>
          <div className="flex items-center gap-4 min-w-0">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold text-foreground">{clientName || "Cliente"}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-primary">Entregue</span>
            </div>
          </div>
          <div className="text-right">
             <div className="num font-display text-base font-bold text-foreground">{brl(amount)}</div>
             <div className="text-[9px] font-bold uppercase tracking-tighter text-muted-foreground">{payLabel}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-primary/20 bg-primary/10 text-[11px] font-bold text-primary shadow-sm">
                  {index + 1}
                </span>
                <span className="truncate text-base font-bold tracking-tight text-foreground">{clientName || "Cliente"}</span>
              </div>
              <div className="mt-2 flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <p className="text-xs leading-relaxed text-muted-foreground">{address || "Endereço não informado"}</p>
              </div>
            </div>
            <div className="text-right">
               <div className="flex items-center justify-end gap-2">
                 {visiblePaymentMethod === "pix" && (
                   <button
                     type="button"
                     aria-label="Gerar QR Code Pix"
                     title="Gerar QR Code Pix"
                     onClick={() => {
                       if (!fees?.pixKey || !fees?.pixName || !fees?.pixCity) return toast.error("Cadastre a chave Pix em Configurações");
                       setPixOpen(true);
                     }}
                     className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-400"
                   >
                     <QrCode className="h-5 w-5" />
                   </button>
                 )}
                 <div className="num font-display text-2xl font-bold tracking-tight text-foreground">{brl(amount)}</div>
               </div>
               {pixOpen && fees && (
                 <PixQrDialog open={pixOpen} onClose={() => setPixOpen(false)} amount={amount} clientName={clientName}
                   pixKey={fees.pixKey} pixName={fees.pixName} pixCity={fees.pixCity} />
               )}
              
              <DropdownMenu>
                <DropdownMenuTrigger className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground outline-none transition hover:text-primary">
                  {payLabel}
                  <ChevronDown className="h-3 w-3" />
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-56 rounded-lg border-border bg-popover p-1 shadow-card">
                  <div className="px-2.5 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Alterar Pagamento</div>
                  {(["pix", "cartao"] as PaymentMethod[]).map((m) => (
                    <DropdownMenuItem
                      key={m}
                      onClick={() => onUpdatePayment?.(m)}
                      className="cursor-pointer rounded-lg py-2.5 text-xs font-medium text-popover-foreground transition-colors focus:bg-accent focus:text-accent-foreground"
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
            <div className="mt-5 overflow-hidden rounded-lg border border-border bg-muted p-4">
              <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                {installments ? `Parcelas: ${installments}x` : "Configurar Parcelamento"}
              </Label>
              <Select
                value={installments ? String(installments) : undefined}
                onValueChange={(v) => onUpdateInstallments?.(Number(v))}
              >
                <SelectTrigger className="mt-3 h-11 rounded-lg border-border bg-background text-foreground focus:ring-primary/30">
                  <SelectValue placeholder="Selecione o total a cobrar" />
                </SelectTrigger>
                <SelectContent className="rounded-lg border-border bg-popover text-popover-foreground">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((parcela) => {
                    const totalComTaxa = calculateCreditCharge(amount, parcela, fees as unknown as Record<string, unknown>).charge;
                    const label = parcela === 1 ? "À vista" : `${parcela}x`;
                    return (
                      <SelectItem
                        key={parcela}
                        value={String(parcela)}
                        className="text-xs focus:bg-accent focus:text-accent-foreground"
                      >
                        {label}: {brl(totalComTaxa)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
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
              <Button onClick={onToggleDone}
                className="h-9 rounded-lg px-6 text-[10px] font-bold uppercase tracking-widest shadow-sm">
                <CheckCircle2 className="h-3.5 w-3.5" /> Entregue
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
