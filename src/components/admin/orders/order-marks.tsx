import { CreditCard, Truck, Bike, Banknote, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import { brl } from "@/utils/format";

export function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function parseDateInput(s: string, fallback: Date): number {
  if (!s) return fallback.getTime();
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback.getTime() : d.getTime();
}

export function formatDeliveryLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Símbolo do Pix (sem texto). */
export function PixMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M17.3 16.6a3 3 0 0 1-2.1-.9l-2.8-2.8a.6.6 0 0 0-.8 0l-2.8 2.8a3 3 0 0 1-2.1.9h-.6l3.6 3.5a2.9 2.9 0 0 0 4.1 0l3.5-3.5h0ZM6.7 7.4a3 3 0 0 1 2.1.9l2.8 2.8c.2.2.6.2.8 0l2.8-2.8a3 3 0 0 1 2.1-.9h.1l-3.6-3.5a2.9 2.9 0 0 0-4.1 0L6.1 7.4h.6Z" />
      <path d="m20.1 9.9-2.1-2.1a.4.4 0 0 1-.2.1h-.9c-.5 0-1 .2-1.3.5l-2.8 2.8a1.3 1.3 0 0 1-1.9 0L8.2 8.4c-.4-.3-.8-.5-1.3-.5H5.7l-.1-.1-2.1 2.1a2.9 2.9 0 0 0 0 4.1l2.1 2.1.1-.1h1.2c.5 0 1-.2 1.3-.5l2.8-2.8a1.4 1.4 0 0 1 1.9 0l2.8 2.8c.3.3.8.5 1.3.5h.9l.2.1 2.1-2.1a2.9 2.9 0 0 0 0-4.1Z" />
    </svg>
  );
}

/** Entrega e pagamento (borda verde = pago) do pedido, em círculos juntos. */
export function OrderMarks({
  order: o,
  small,
  className,
}: {
  order: Order;
  small?: boolean;
  className?: string;
}) {
  const ring = cn(
    "relative grid shrink-0 place-items-center rounded-full border border-border bg-secondary text-muted-foreground",
    small ? "h-[26px] w-[26px]" : "h-9 w-9",
  );
  const icon = small ? "h-3.5 w-3.5" : "h-[18px] w-[18px]";
  const DeliveryIcon = o.deliveryType === "motoboy" ? Bike : Truck;
  const pay = o.paymentMethod;
  const payName =
    pay === "pix"
      ? "Pix"
      : pay === "cartao"
        ? "Cartão"
        : pay === "dinheiro"
          ? "Dinheiro"
          : "A definir";
  const parcial = !o.paymentReceived && (o.paidAmount ?? 0) > 0;
  const payTitle = `${payName} · ${
    o.paymentReceived
      ? "pago"
      : parcial
        ? `pago em parte, falta ${brl(Math.max(0, o.total - (o.paidAmount ?? 0)))}`
        : "aguardando pagamento"
  }`;
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span className={ring} title={o.deliveryType === "motoboy" ? "Motoboy" : "Transportadora"}>
        <DeliveryIcon className={icon} />
      </span>
      <span
        className={cn(
          ring,
          o.paymentReceived && "border-[1.5px] border-success text-success",
          parcial && "border-[1.5px] border-dashed border-amber-500 text-amber-600",
        )}
        title={payTitle}
      >
        {pay === "pix" ? (
          <PixMark className={icon} />
        ) : pay === "cartao" ? (
          <CreditCard className={icon} />
        ) : pay === "dinheiro" ? (
          <Banknote className={icon} />
        ) : (
          <Clock className={icon} />
        )}
        <span className="sr-only">{payTitle}</span>
      </span>
    </div>
  );
}
