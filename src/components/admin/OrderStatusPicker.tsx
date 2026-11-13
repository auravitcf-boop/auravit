import { useState } from "react";
import { ArrowRight, Bike, Check, CheckCircle2, Clock, Hourglass, Loader2, Truck, X } from "lucide-react";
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
const tone = (s: string) => TONE[s] ?? TONE.pending;
const label = (s: string) => ORDER_STATUS_LABEL[s as OrderStatus] ?? s;

function Badge({ status }: { status: string }) {
  const it = tone(status);
  const Icon = it.icon;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-widest"
      style={{ color: it.color, backgroundColor: `${it.color}1a`, borderColor: `${it.color}33` }}
    >
      <Icon className="h-3 w-3" /> {label(status)}
    </span>
  );
}

/** Menu na ordem do caminho do pedido. Os códigos salvos no banco não mudam. */
const MENU: OrderStatus[] = ["waiting_client", "confirmed", "delivering", "dispatched", "delivered"];
/** Pedido antigo "pendente" conta como Aguardando no menu. */
const norm = (s: OrderStatus): OrderStatus => (s === "pending" ? "waiting_client" : s);
/** Próximo passo de cada status (destacado na lista). */
const NEXT: Record<string, OrderStatus[]> = {
  waiting_client: ["confirmed"],
  confirmed: ["delivering", "dispatched"],
  delivering: ["delivered"],
  dispatched: ["delivered"],
};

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
  const cur = norm(status);
  const next = NEXT[cur] ?? [];

  const apply = (s: OrderStatus) => {
    setOpen(false);
    if (s === status) return;
    setStatus.mutate({ id: orderId, status: s });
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
        className="w-64 border-border bg-card p-1.5 text-foreground shadow-xl"
      >
        <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold text-muted-foreground">Mudar status</p>
        {MENU.map((s) => {
          const Icon = tone(s).icon;
          const on = s === cur;
          const isNext = next.includes(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => apply(s)}
              className={cn(
                "mb-0.5 flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-sm transition",
                on
                  ? "border-transparent bg-secondary font-semibold text-foreground"
                  : isNext
                    ? "font-semibold"
                    : "border-transparent text-foreground/85 hover:bg-secondary",
              )}
              style={isNext ? { borderColor: `${tone(s).color}66`, backgroundColor: `${tone(s).color}14` } : undefined}
            >
              <Icon className="h-4 w-4" style={{ color: tone(s).color }} />
              <span className="flex-1">{label(s)}</span>
              {on && <span className="text-[10px] font-medium text-muted-foreground">atual</span>}
              {isNext && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold" style={{ color: tone(s).color }}>
                  próximo <ArrowRight className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
