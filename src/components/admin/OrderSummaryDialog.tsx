import { brl } from "@/utils/format";
import { orderDisplayName } from "@/utils/format";
import { toast } from "sonner";
import type { Client, Order } from "@/types";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { AppSettings } from "@/services/db";

function deliveryLabel(order: Order) {
  if (order.deliveryType === "motoboy") return "Motoboy";
  if (order.deliveryType) return "Transportadora";
  return "A definir";
}

function paymentLabel(order: Order) {
  switch (order.paymentMethod as string | null | undefined) {
    case "pix": return "Pix";
    case "cartao":
    case "credito": return order.pixPart ? `${brl(order.total - order.pixPart)} no Cartão ${order.installments ?? 1}x + ${brl(order.pixPart)} no Pix` : `Cartão ${order.installments ?? 1}x`;
    case "debito": return "Cartão de débito";
    case "dinheiro": return "Dinheiro";
    default: return order.paymentMethod || "A definir";
  }
}

export function OrderSummaryDialog({
  open, order, onClose,
}: {
  open: boolean;
  order: Order | null;
  client?: Client | null;
  settings?: AppSettings;
  onClose: () => void;
}) {
  if (!order) return null;

  const code = `#AV${order.id.slice(0, 6).toUpperCase()}`;
  const variant = (v?: string) => (v === "unit" ? "AMPOLA" : "CAIXA");
  const delivery = deliveryLabel(order);
  const payment = paymentLabel(order);

  const asText = [
    `Pedido ${code} · ${orderDisplayName(order)}`,
    "",
    ...order.items.map((it) => `${it.quantity}x ${it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")} — ${variant(it.variant)}`),
    "",
    `Entrega: ${delivery}`,
    `Pagamento: ${payment}`,
  ].join("\n");

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="admin-shell-content flex max-h-[90svh] max-w-md flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-background p-0">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-4 pr-12 sm:px-5 sm:pr-12">
          <DialogTitle className="font-display text-lg text-foreground">Separação do pedido</DialogTitle>
          <p className="break-words text-[12px] text-muted-foreground">{code} · {orderDisplayName(order)}</p>
        </DialogHeader>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="overflow-hidden rounded-xl border border-border">
            {order.items.map((it, i) => (
              <div key={it.id ?? i} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 border-b border-border px-3 py-3 last:border-b-0 sm:flex sm:items-center">
                <span className="num shrink-0 text-[18px] font-bold text-primary">{it.quantity}x</span>
                <p className="min-w-0 flex-1 break-words text-[14px] font-medium text-foreground">{it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")}</p>
                <span className="col-start-2 w-fit shrink-0 rounded-md bg-primary/15 px-2 py-1 text-[10px] font-bold tracking-wider text-primary">
                  {variant(it.variant)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-popover px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Entrega</p>
              <p className="mt-1 text-[15px] font-semibold text-foreground">{delivery}</p>
            </div>
            <div className="rounded-xl border border-border bg-popover px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Pagamento</p>
              <p className="mt-1 text-[15px] font-semibold text-foreground">{payment}</p>
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-border px-4 py-4 sm:px-5">
          <Button
            variant="outline"
            className="h-11"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(asText);
                toast.success("Resumo copiado!");
              } catch {
                toast.error("Falha ao copiar resumo");
              }
            }}
          >
            Copiar resumo
          </Button>
          <Button className="h-11" onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
