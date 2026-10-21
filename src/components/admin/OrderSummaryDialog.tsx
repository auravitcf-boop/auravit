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
    case "credito": return `Cartão ${order.installments ?? 1}x`;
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
    `Pedido ${code} · ${order.clientName}`,
    "",
    ...order.items.map((it) => `${it.quantity}x ${it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")} — ${variant(it.variant)}`),
    "",
    `Entrega: ${delivery}`,
    `Pagamento: ${payment}`,
  ].join("\n");

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="admin-shell-content max-w-md overflow-hidden rounded-2xl border border-[#292e33] bg-[#0f1113] p-0">
        <DialogHeader className="border-b border-[#292e33] px-5 py-4">
          <DialogTitle className="font-display text-lg text-[#f5f7f8]">Separação do pedido</DialogTitle>
          <p className="text-[12px] text-[#8d99a6]">{code} · {order.clientName}</p>
        </DialogHeader>

        <div className="max-h-[65vh] overflow-y-auto px-5 py-4">
          <div className="overflow-hidden rounded-xl border border-[#292e33]">
            {order.items.map((it, i) => (
              <div key={it.id ?? i} className="flex items-center gap-3 border-b border-[#292e33] px-4 py-3 last:border-b-0">
                <span className="num shrink-0 text-[18px] font-bold text-[#4da3ff]">{it.quantity}x</span>
                <p className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#f5f7f8]">{it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")}</p>
                <span className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-bold tracking-wider ${it.variant === "unit" ? "bg-[#f5a623]/15 text-[#f5a623]" : "bg-[#0870C9]/15 text-[#4da3ff]"}`}>
                  {variant(it.variant)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#8d99a6]">Entrega</p>
              <p className="mt-1 text-[15px] font-semibold text-[#f5f7f8]">{delivery}</p>
            </div>
            <div className="rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#8d99a6]">Pagamento</p>
              <p className="mt-1 text-[15px] font-semibold text-[#f5f7f8]">{payment}</p>
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-[#292e33] px-5 py-4">
          <Button
            variant="outline"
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
          <Button onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
