import { useState } from "react";
import { Check, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useOrderMutations } from "@/hooks/useDb";
import type { OrderStatus } from "@/types";
import { cn } from "@/lib/utils";


const TONE: Record<string, { label: string; color: string; icon?: any }> = {
  pending: { label: "Pendente", color: "#f5b800", icon: Clock },
  confirmed: { label: "Confirmado", color: "#4c9aff" },
  delivering: { label: "Saiu para entrega", color: "#a78bfa" },
  delivered: { label: "Entregue", color: "#36d98b", icon: CheckCircle2 },
  dispatched: { label: "Despachado", color: "#2dd4bf", icon: CheckCircle2 },
  cancelled: { label: "Cancelado", color: "#ff6464" },
};

function Badge({ status }: { status: string }) {
  const it = TONE[status] ?? TONE.pending;
  const Icon = it.icon;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-widest"
      style={{ color: it.color, backgroundColor: `${it.color}1a`, borderColor: `${it.color}33` }}
    >
      {Icon && <Icon className="h-3 w-3" />} {it.label}
    </span>
  );
}

const STATUS_OPTIONS: OrderStatus[] = ["pending", "confirmed", "delivering", "delivered", "dispatched", "cancelled"];

export function OrderStatusPicker({
  orderId,
  status,
  className,
}: {
  orderId: string;
  status: OrderStatus;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { setStatus } = useOrderMutations();
  const pending = setStatus.isPending && setStatus.variables?.id === orderId;

  const apply = (next: OrderStatus) => {
    setOpen(false);
    if (next === status) return;
    setStatus.mutate({ id: orderId, status: next });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title="Alterar status"
          className={cn(
            "relative inline-flex shrink-0 rounded-full transition hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
            pending && "opacity-60",
            className,
          )}
        >
          <Badge status={status} />
          {pending && (
            <span className="absolute inset-0 inline-flex items-center justify-center">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground" />
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        onClick={(e) => e.stopPropagation()}
        className="w-56 border-border bg-card p-1.5 text-foreground shadow-xl"
      >
        <p className="px-2 py-1.5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground/50">
          Alterar status
        </p>
        {STATUS_OPTIONS.map((s) => {
          const active = s === status;
          return (
            <button
              key={s}
              type="button"
              disabled={active}
              onClick={() => apply(s)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold transition",
                active
                  ? "cursor-default bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Badge status={s} />
              {active && <Check className="h-3.5 w-3.5 text-primary" />}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
