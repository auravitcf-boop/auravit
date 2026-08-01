import { MapPin, MessageCircle } from "lucide-react";
import { brl } from "@/utils/format";
import { PAYMENT_LABELS, type PaymentMethod } from "@/types";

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
  index, clientName, whatsapp, address, amount, paymentMethod, done, onToggleDone,
}: {
  index: number;
  clientName: string;
  whatsapp: string;
  address: string;
  amount: number;
  paymentMethod?: PaymentMethod | string | null;
  done?: boolean;
  onToggleDone?: () => void;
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
          <div className="text-[11px] text-muted-foreground">{payLabel}</div>
        </div>
      </div>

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
            className={`ml-auto rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              done ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                   : "border-white/15 bg-white/[0.04] text-white/70 hover:bg-white/10"}`}>
            {done ? "Entregue ✓" : "Marcar entregue"}
          </button>
        )}
      </div>
    </div>
  );
}
