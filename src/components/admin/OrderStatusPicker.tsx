import { useState } from "react";
import { Bike, Check, CheckCircle2, Clock, Hourglass, Loader2, Truck, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useOrderMutations } from "@/hooks/useDb";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/types";
import { cn } from "@/lib/utils";

/** Cor e ícone de cada status. O nome vem de ORDER_STATUS_LABEL (o mesmo em todo o sistema). */
const TONE: Record<string, { color: string; icon: typeof Clock }> = {
  pending: { color: "#f5b800", icon: Hourglass },
  waiting_client: { color: "#fb923c", icon: Clock },
  confirmed: { color: "#4c9aff", icon: Check },
  delivering: { color: "#a78bfa", icon: Bike },
  dispatched: { color: "#2dd4bf", icon: Truck },
  delivered: { color: "#36d98b", icon: CheckCircle2 },
  cancelled: { color: "#ff6464", icon: X },
};

function Badge({ status }: { status: string }) {
  const it = TONE[status] ?? TONE.pending;
  const Icon = it.icon;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-widest"
      style={{ color: it.color, backgroundColor: `${it.color}1a`, borderColor: `${it.color}33` }}
    >
      <Icon className="h-3 w-3" /> {ORDER_STATUS_LABEL[status as OrderStatus] ?? status}
    </span>
  );
}

/** Menu na ordem do caminho do pedido. Os códigos salvos no banco não mudam. */
const STATUS_GROUPS: { title: string; items: OrderStatus[] }[] = [
  { title: "Em aberto", items: ["waiting_client", "confirmed"] },
  { title: "Enviado", items: ["delivering", "dispatched"] },
  { title: "Finalizado", items: ["delivered"] },
];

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
        className="w-60 border-border bg-card p-1.5 text-foreground shadow-xl"
      >
        <p className="px-2 py-1.5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground/50">
          Alterar status
        </p>
        {STATUS_GROUPS.map((g) => (
          <div key={g.title} className="pb-1">
            <p className="px-2 pb-1 pt-2 text-[10px] font-semibold text-muted-foreground">{g.title}</p>
            {g.items.map((s) => {
              const active = s === status;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={active}
                  onClick={() => apply(s)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold transition",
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
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
