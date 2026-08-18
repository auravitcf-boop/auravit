import { MapPin, MessageCircle, ChevronDown, CheckCircle2, Calculator, ArrowRight, ExternalLink, ShieldCheck } from "lucide-react";
import { useAppSettings } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import { PAYMENT_LABELS, type PaymentMethod } from "@/types";
import { useState } from "react";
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
  // Use the universal search URL that works better as a direct intent on mobile
  const cleanAddress = (address || "").trim();
  if (!cleanAddress) return "#";
  // Fallback for native apps
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddress)}`;
}

export function StopCard({
  index, clientName, whatsapp, address, amount, paymentMethod, installments,
  paymentMethod2, amount2, installments2,
  done, onToggleDone, onUpdatePayment, onUpdateInstallments, onUpdateMultiPayment,
}: {
  index: number;
  clientName: string;
  whatsapp: string;
  address: string;
  amount: number;
  paymentMethod?: PaymentMethod | string | null;
  installments?: number;
  paymentMethod2?: PaymentMethod | string | null;
  amount2?: number | null;
  installments2?: number | null;
  done?: boolean;
  onToggleDone?: () => void;
  onUpdatePayment?: (method: PaymentMethod) => void;
  onUpdateInstallments?: (n: number) => void;
  onUpdateMultiPayment?: (data: { method2: PaymentMethod | null; amount2: number | null; installments2: number | null }) => void;
}) {
  const { data: fees } = useAppSettings();
  const [detailsOpen, setDetailsOpen] = useState(!installments);


  const payLabel = paymentMethod
    ? (PAYMENT_LABELS[paymentMethod as PaymentMethod] ?? String(paymentMethod)) + 
      (installments && installments > 1 ? ` (${installments}x)` : "") +
      (paymentMethod2 ? ` + ${PAYMENT_LABELS[paymentMethod2 as PaymentMethod] ?? String(paymentMethod2)}` : "")
    : "A combinar";

  const [isMultiPayment, setIsMultiPayment] = useState(!!paymentMethod2);
  const [localAmount2, setLocalAmount2] = useState(amount2?.toString() || "");

  const handleAmount2Blur = () => {
    const val = parseFloat(localAmount2);
    if (!isNaN(val)) {
      onUpdateMultiPayment?.({ 
        method2: (paymentMethod2 as PaymentMethod) || "pix", 
        amount2: val, 
        installments2: installments2 || 1 
      });
    }
  };

  const handleRemoveMulti = () => {
    setIsMultiPayment(false);
    onUpdateMultiPayment?.({ method2: null, amount2: null, installments2: null });
  };


  return (
    <div className={`surface border border-white/5 rounded-2xl p-4 transition-all duration-300 ${done ? "opacity-40 scale-[0.98] blur-[0.5px]" : ""}`}>
      {done && (
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5 opacity-60">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">Entrega Concluída</span>
          </div>
          <button onClick={onToggleDone} className="text-[10px] text-white/20 hover:text-white transition uppercase font-bold">Desfazer</button>
        </div>
      )}
      <div className={`flex flex-wrap items-start justify-between gap-3 ${done ? "pointer-events-none select-none" : ""}`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-primary/15 text-[11px] font-semibold text-primary">
              {index + 1}
            </span>
            <span className="truncate font-medium">{clientName || "Cliente"}</span>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">{address || "Endereço não informado"}</p>
        </div>
        <div className="text-right">
          <div className="font-display text-lg font-bold tabular-nums">{brl(amount)}</div>
          
          <DropdownMenu>
            <DropdownMenuTrigger className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground transition hover:text-white outline-none">
              {payLabel}
              <ChevronDown className="h-3 w-3 opacity-50" />
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="glass border-white/10 bg-[#1b1e22]/95 backdrop-blur-xl rounded-2xl p-1 w-52">
              <div className="px-2 py-1.5 text-[10px] font-bold text-white/30 uppercase tracking-widest">Alterar Pagamento</div>
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                <DropdownMenuItem
                  key={m}
                  onClick={() => onUpdatePayment?.(m)}
                  className="text-xs text-white/70 focus:bg-white/10 focus:text-white rounded-xl py-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {m === 'pix' && <span className="text-emerald-400">📱</span>}
                    {m === 'cartao' && <span className="text-blue-400">💳</span>}
                    {m === 'dinheiro' && <span className="text-amber-400">💵</span>}
                    {m === 'debito' && <span className="text-sky-400">💳</span>}
                    {PAYMENT_LABELS[m]}
                  </div>
                </DropdownMenuItem>
              ))}
              <div className="border-t border-white/5 my-1" />
              <DropdownMenuItem
                onClick={() => setIsMultiPayment(true)}
                className="text-xs text-brand focus:bg-primary/10 rounded-xl py-2 cursor-pointer font-medium"
              >
                ➕ Duas formas de pagamento
              </DropdownMenuItem>
            </DropdownMenuContent>

          </DropdownMenu>
        </div>
      </div>

      {isMultiPayment && (
        <div className="mt-3 p-3 rounded-xl border border-brand/20 bg-primary/5 space-y-3 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-brand">Segunda Forma</span>
            <button onClick={handleRemoveMulti} className="text-[10px] text-red-400 hover:underline">Remover</button>
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-muted-foreground uppercase block mb-1">Método</label>
              <select 
                value={paymentMethod2 || "pix"}
                onChange={(e) => onUpdateMultiPayment?.({ 
                  method2: e.target.value as PaymentMethod, 
                  amount2: amount2 || 0, 
                  installments2: installments2 || 1 
                })}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs outline-none"
              >
                {Object.entries(PAYMENT_LABELS).map(([val, label]) => (
                  <option key={val} value={val} className="bg-[#1b1e22]">{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[9px] text-muted-foreground uppercase block mb-1">Valor</label>
              <input 
                type="number"
                value={localAmount2}
                onChange={(e) => setLocalAmount2(e.target.value)}
                onBlur={handleAmount2Blur}
                placeholder="0.00"
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs outline-none"
              />
            </div>
          </div>

          {(paymentMethod2 === "cartao") && (
            <div className="grid grid-cols-4 gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
                <button
                  key={n}
                  onClick={() => onUpdateMultiPayment?.({ 
                    method2: "cartao", 
                    amount2: amount2 || 0, 
                    installments2: n 
                  })}
                  className={`py-1 text-[10px] rounded-lg border transition ${
                    installments2 === n ? "bg-primary border-primary text-white" : "border-white/10 bg-white/5 text-muted-foreground"
                  }`}
                >
                  {n}x
                </button>
              ))}
            </div>
          )}
          
          <div className="text-[10px] text-muted-foreground pt-1 border-t border-white/5">
            Principal: {brl(amount - (amount2 || 0))} | Segunda: {brl(amount2 || 0)}
          </div>
        </div>
      )}


      {(paymentMethod === "cartao" || paymentMethod === "debito") && (
        <div className="mt-3 overflow-hidden rounded-xl border border-white/5 bg-white/[0.02]">
          {paymentMethod === "cartao" ? (
            <div className="p-3">
              <details className="group" open={detailsOpen} onToggle={(e) => setDetailsOpen((e.target as HTMLDetailsElement).open)}>
                <summary className="flex cursor-pointer items-center justify-between list-none outline-none">

                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {installments ? `Parcelas: ${installments}x` : "Escolha as Parcelas"}
                    </p>
                  </div>
                  <ChevronDown className="h-3 w-3 text-white/20 transition-transform group-open:rotate-180" />
                </summary>
                
                <div className="grid gap-1 mt-3">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((parcela) => {
                    const feeKey = `feeCredit${parcela}x` as keyof typeof fees;
                    const feeRate = (fees as any)?.[feeKey] ?? 0;
                    
                    const totalComTaxa = amount / (1 - (feeRate / 100));
                    const valorParcela = totalComTaxa / parcela;
                    const isSelected = installments === parcela;
                    
                    return (
                      <button 
                        key={parcela} 
                      type="button"
                      onClick={() => {
                        onUpdateInstallments?.(parcela);
                        setDetailsOpen(false);
                      }}

                        className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm transition-all active:scale-[0.98] ${
                          isSelected 
                            ? "border-primary bg-primary/20 text-white font-semibold shadow-lg shadow-primary/10" 
                            : "border-white/5 bg-white/[0.02] text-white/90 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className="flex w-6 items-center">
                            <span className={isSelected ? "text-white" : "text-white/50"}>{parcela}x</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold tabular-nums">{brl(valorParcela)}</span>
                            {parcela === 1 && <span className={`text-[9px] uppercase font-bold ml-1 ${isSelected ? "text-white/80" : "text-brand/60"}`}>À vista</span>}
                          </div>
                        </div>
                        {isSelected && <ShieldCheck className="h-4 w-4 text-primary" />}
                      </button>
                    );
                  })}
                </div>
              </details>
            </div>
          ) : (
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Valor no Débito
                </p>
                <Calculator className="h-3 w-3 text-white/20" />
              </div>
              <div className="flex items-center justify-between py-1.5 text-xs">
                <span className="text-white/50">Taxa de Débito ({fees?.feeDebit ?? 1.5}%)</span>
                <span className="font-semibold text-white/90 tabular-nums">{brl(amount / (1 - ((fees?.feeDebit ?? 1.5) / 100)))}</span>
              </div>
            </div>
          )}
        </div>
      )}


      <div className="mt-3 flex flex-wrap gap-2">
        <a href={waLink(whatsapp)} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400 transition hover:bg-emerald-500/20">
          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
        </a>
        <a href={mapsLink(address)} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-400 transition hover:bg-sky-500/20">
          <ExternalLink className="h-3.5 w-3.5" /> Google Maps
        </a>
        {onToggleDone && (
          <button onClick={onToggleDone}
            className={`ml-auto flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition shadow-lg ${
              done ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300 shadow-emerald-500/10"
                   : "border-primary/40 bg-primary/20 text-white hover:bg-primary/30"}`}>
            {done ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Entregue</span>
              </>
            ) : (
              "Marcar como entregue"
            )}
          </button>
        )}
      </div>
    </div>
  );
}
