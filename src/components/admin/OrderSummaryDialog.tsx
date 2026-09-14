import { toast } from "sonner";
import type { Client, Order } from "@/types";
import { ORDER_STATUS_LABEL } from "@/types";
import { brl, formatDate, maskPhone } from "@/utils/format";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const PAYMENT_LABEL: Record<string, string> = {
  pix: "Pix",
  cartao: "Cartão de crédito",
  credito: "Cartão de crédito",
  debito: "Cartão de débito",
  dinheiro: "Dinheiro",
  boleto: "Boleto",
};

function buildAddress(client?: Client | null) {
  if (!client) return "";
  return [
    [client.street, client.number].filter(Boolean).join(", "),
    client.complement,
    client.neighborhood,
    [client.city, client.state].filter(Boolean).join(" - "),
    client.cep,
    (client as any).reference ? `Ref.: ${(client as any).reference}` : "",
  ]
    .filter((p) => p && String(p).trim())
    .join(" | ");
}

function buildOrderAddress(order: Order, client?: Client | null) {
  const snapshot = [
    [order.deliveryStreet, order.deliveryNumber].filter(Boolean).join(", "),
    order.deliveryComplement,
    order.deliveryNeighborhood,
    [order.deliveryCity, order.deliveryState].filter(Boolean).join(" - "),
    order.deliveryCep,
    order.deliveryReference ? `Ref.: ${order.deliveryReference}` : "",
  ].filter((part) => part && String(part).trim()).join(" | ");
  return snapshot || buildAddress(client);
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="text-[11px] uppercase tracking-wider text-[#8d99a6]">{label}</span>
      <span className="text-right text-[13px] font-medium text-[#f5f7f8]">{value}</span>
    </div>
  );
}

export function OrderSummaryDialog({
  open, order, client, onClose,
}: {
  open: boolean;
  order: Order | null;
  client?: Client | null;
  onClose: () => void;
}) {
  if (!order) return null;

  const address = buildOrderAddress(order, client);
  const payment = order.paymentMethod ? (PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod) : "Não informado";

  const asText = [
    `Pedido de ${order.clientName} (${maskPhone(order.clientPhone)})`,
    `Status: ${ORDER_STATUS_LABEL[order.status]}`,
    `Data: ${formatDate(order.createdAt)}`,
    order.deliveryDate ? `Entrega: ${order.deliveryDate}` : "",
    "",
    ...order.items.map(
      (it) =>
        `${it.quantity}x ${it.name}${it.variant === "unit" ? " (ampola)" : " (caixa)"} — ${brl(it.lineTotal ?? it.price * it.quantity)}`,
    ),
    "",
    `Subtotal: ${brl(order.subtotal)}`,
    order.discountAmount ? `Desconto: -${brl(order.discountAmount)}` : "",
    order.deliveryFee ? `Frete: ${brl(order.deliveryFee)}` : "",
    `Total: ${brl(order.total)}`,
    `Pagamento: ${payment}${order.installments ? ` em ${order.installments}x` : ""}${order.paymentReceived ? " (recebido)" : ""}`,
    address ? `Endereço: ${address}` : "",
    order.notes ? `Observações: ${order.notes}` : "",
  ]
    .filter((l) => l !== "")
    .join("\n");

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="admin-shell-content max-w-lg overflow-hidden rounded-2xl border border-[#292e33] bg-[#0f1113] p-0">
        <DialogHeader className="border-b border-[#292e33] px-5 py-4">
          <DialogTitle className="font-display text-lg text-[#f5f7f8]">Resumo do pedido</DialogTitle>
        </DialogHeader>

        <div className="max-h-[65vh] overflow-y-auto px-5 py-4">
          <div className="rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3">
            <Row label="Cliente" value={order.clientName} />
            <Row label="WhatsApp" value={maskPhone(order.clientPhone)} />
            <Row label="Status" value={ORDER_STATUS_LABEL[order.status]} />
            <Row label="Data do pedido" value={formatDate(order.createdAt)} />
            {order.deliveryDate && <Row label="Data de entrega" value={order.deliveryDate} />}
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#8d99a6]">Itens</p>
          <div className="mt-2 overflow-hidden rounded-xl border border-[#292e33]">
            {order.items.map((it, i) => (
              <div key={it.id ?? i} className="flex items-center justify-between gap-3 border-b border-[#292e33] px-4 py-3 last:border-b-0">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-[#f5f7f8]">{it.name}</p>
                  <p className="text-[11px] text-[#8d99a6]">
                    {it.variant === "unit" ? "Ampola" : "Caixa"} · {it.quantity}x · {brl(it.price)}
                  </p>
                </div>
                <span className="num shrink-0 text-[13px] font-semibold text-[#f5f7f8]">
                  {brl(it.lineTotal ?? it.price * it.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3">
            <Row label="Subtotal" value={brl(order.subtotal)} />
            {order.discountAmount > 0 && <Row label="Desconto" value={`- ${brl(order.discountAmount)}`} />}
            {order.deliveryFee > 0 && <Row label="Frete" value={brl(order.deliveryFee)} />}
            <Row label="Total" value={<span className="text-[15px] font-bold">{brl(order.total)}</span>} />
            <Row label="Pagamento" value={`${payment}${order.installments ? ` · ${order.installments}x` : ""}${order.paymentReceived ? " · recebido" : ""}`} />
            {order.deliveryType && <Row label="Entrega" value={order.deliveryType === "motoboy" ? "Motoboy" : "Transportadora"} />}
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#8d99a6]">Endereço de entrega</p>
          <p className="mt-2 rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3 text-[13px] text-[#f5f7f8]">
            {address || "Não informado"}
          </p>

          {order.notes?.trim() && (
            <>
              <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#8d99a6]">Observações</p>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3 text-[13px] text-[#f5f7f8]">
                {order.notes}
              </p>
            </>
          )}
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
