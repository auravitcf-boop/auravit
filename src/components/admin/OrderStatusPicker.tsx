import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Bike, Check, CheckCircle2, Clock, Hourglass, Loader2, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOrderMutations } from "@/hooks/useDb";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/types";
import { cn } from "@/lib/utils";

/** Cor e ícone de cada status. O nome vem de ORDER_STATUS_LABEL (o mesmo em todo o sistema). */
const TONE: Record<string, { color: string; icon: typeof Clock }> = {
  pending: { color: "#f7bd5a", icon: Hourglass },
  waiting_client: { color: "#f7bd5a", icon: Clock },
  confirmed: { color: "#6db5f7", icon: Check },
  delivering: { color: "#bda8ff", icon: Bike },
  dispatched: { color: "#4fd8c6", icon: Truck },
  delivered: { color: "#4ade9c", icon: CheckCircle2 },
  cancelled: { color: "#ff8585", icon: X },
};
const tone = (s: string) => TONE[s] ?? TONE.pending;
const label = (s: string) => ORDER_STATUS_LABEL[s as OrderStatus] ?? s;

/** Status = ponto colorido + nome (padrão do painel). */
function Badge({ status, plain }: { status: string; plain?: boolean }) {
  const it = tone(status);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-bold",
        plain ? "py-0.5" : "px-0.5 py-1",
      )}
      style={{ color: it.color }}
    >
      {!plain && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: it.color }} />}
      {label(status)}
    </span>
  );
}

/** Cor de cada status, para quem precisa pintar algo com ela. */
export const statusColor = (s: string) => tone(s).color;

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

/** Pede o código de rastreio (opcional) ao marcar o pedido como "Despachado". */
export function TrackingCodeDialog({
  open,
  onOpenChange,
  orderLabel,
  initialCode = "",
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderLabel?: string;
  initialCode?: string;
  pending?: boolean;
  onConfirm: (code: string) => void;
}) {
  const [code, setCode] = useState(initialCode);
  const saved = initialCode.trim().length > 0;

  useEffect(() => {
    if (open) setCode(initialCode);
  }, [open, initialCode]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!pending) onConfirm(code.trim());
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !pending && onOpenChange(v)}>
      <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" /> Despachado
            </DialogTitle>
            <DialogDescription>{orderLabel || "Confirme o envio do pedido."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="tracking-code">Código de rastreio (opcional)</Label>
            <Input
              id="tracking-code"
              value={code}
              maxLength={60}
              autoComplete="off"
              autoFocus
              placeholder="Ex.: BR123456789012A"
              onChange={(e) => setCode(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {saved
                ? "Este pedido já tem um código salvo. Confira antes de marcar."
                : "Se ainda não tiver o código, deixe em branco e coloque depois."}
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Marcar como enviado
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function OrderStatusPicker({
  orderId,
  status,
  trackingCode,
  orderLabel,
  className,
  plain,
}: {
  orderId: string;
  status: OrderStatus;
  trackingCode?: string;
  orderLabel?: string;
  className?: string;
  /** Só o nome colorido, sem o ponto (lista de pedidos). */
  plain?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [askTracking, setAskTracking] = useState(false);
  const { setStatus } = useOrderMutations();
  const pending = setStatus.isPending && setStatus.variables?.id === orderId;
  const cur = norm(status);
  const next = NEXT[cur] ?? [];

  const apply = (s: OrderStatus) => {
    setOpen(false);
    if (s === status) return;
    if (s === "dispatched") {
      setAskTracking(true);
      return;
    }
    setStatus.mutate({ id: orderId, status: s });
  };

  const confirmDispatch = (code: string) => {
    setStatus.mutate(
      { id: orderId, status: "dispatched", trackingCode: code },
      {
        onSuccess: () => {
          setAskTracking(false);
          toast.success(code ? `Despachado · rastreio ${code}` : "Status: Despachado");
        },
        onError: () => toast.error("Não foi possível mudar o status"),
      },
    );
  };

  return (
    <>
      <TrackingCodeDialog
        open={askTracking}
        onOpenChange={setAskTracking}
        orderLabel={orderLabel}
        initialCode={trackingCode ?? ""}
        pending={pending}
        onConfirm={confirmDispatch}
      />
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
            <Badge status={status} plain={plain} />
            {pending && (
              <span className="absolute inset-0 inline-flex items-center justify-center">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground" />
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          align={plain ? "start" : "end"}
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
                style={
                  isNext ? { borderColor: `${tone(s).color}66`, backgroundColor: `${tone(s).color}14` } : undefined
                }
              >
                <Icon className="h-4 w-4" style={{ color: tone(s).color }} />
                <span className="flex-1">{label(s)}</span>
                {on && <span className="text-[10px] font-medium text-muted-foreground">atual</span>}
                {isNext && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-bold"
                    style={{ color: tone(s).color }}
                  >
                    próximo <ArrowRight className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </PopoverContent>
      </Popover>
    </>
  );
}
