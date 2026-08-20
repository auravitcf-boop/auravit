import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StatusBadge } from "./DashboardTab";
import { useOrderMutations } from "@/hooks/useDb";
import type { OrderStatus } from "@/types";
import { ORDER_STATUS_LABEL } from "@/types";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: OrderStatus[] = ["pending", "confirmed", "delivering", "delivered", "cancelled"];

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
            "relative inline-flex shrink-0 rounded-full transition hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0870C9]/50",
            pending && "opacity-60",
            className,
          )}
        >
          <StatusBadge status={status} />
          {pending && (
            <span className="absolute inset-0 inline-flex items-center justify-center">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#f5f7f8]" />
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        onClick={(e) => e.stopPropagation()}
        className="w-56 border-[#292e33] bg-[#171a1d] p-1.5 text-[#f5f7f8] shadow-xl"
      >
        <p className="px-2 py-1.5 text-[9px] font-bold uppercase tracking-widest text-[#8d99a6]/50">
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
                  ? "cursor-default bg-[#202428] text-[#f5f7f8]"
                  : "text-[#8d99a6] hover:bg-[#202428] hover:text-[#f5f7f8]",
              )}
            >
              <StatusBadge status={s} />
              {active && <Check className="h-3.5 w-3.5 text-[#0870C9]" />}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
