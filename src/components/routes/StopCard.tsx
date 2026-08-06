import { MapPin, MessageCircle, ChevronDown, CheckCircle2 } from "lucide-react";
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
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || "")}`;
}

export function StopCard({
  index, clientName, whatsapp, address, amount, paymentMethod, done, onToggleDone, onUpdatePayment,
}: {
  index: number;
  clientName: string;
  whatsapp: string;
  address: string;
  amount: number;
  paymentMethod?: PaymentMethod | string | null;
  done?: boolean;
  onToggleDone?: () => void;
  onUpdatePayment?: (method: PaymentMethod) => void;
}) {
  const payLabel = paymentMethod
    ? (PAYMENT_LABELS[paymentMethod as PaymentMethod] ?? String(paymentMethod))
    : "A combinar";

  return (
    <div className={`glass-panel rounded-2xl p-4 ${done ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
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
            <DropdownMenuContent align="end" className="glass border-white/10 bg-black/80 backdrop-blur-xl">
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                <DropdownMenuItem
                  key={m}
                  onClick={() => onUpdatePayment?.(m)}
                  className="text-xs text-white/70 focus:bg-white/10 focus:text-white"
                >
                  {PAYMENT_LABELS[m]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {paymentMethod === "cartao" && (
        <div className="mt-3 overflow-hidden rounded-xl border border-white/5 bg-white/[0.02] p-3">
          <p className="mb-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Simulação de Parcelamento
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[1, 2, 3, 4, 5, 6, 10, 12].map((parcela) => {
              // Simulação simples: 1x sem juros, demais com juros progressivos (exemplo ilustrativo)
              const rate = parcela === 1 ? 1 : 1 + (parcela * 0.02);
              const totalComJuros = amount * rate;
              const valorParcela = totalComJuros / parcela;
              return (
                <div key={parcela} className="flex justify-between border-b border-white/5 py-1 last:border-0">
                  <span className="text-white/50">{parcela}x</span>
                  <span className="font-medium text-white/90">{brl(valorParcela)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <a href={waLink(whatsapp)} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400 transition hover:bg-emerald-500/20">
          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
        </a>
        <a href={mapsLink(address)} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-400 transition hover:bg-sky-500/20">
          <MapPin className="h-3.5 w-3.5" /> Google Maps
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
