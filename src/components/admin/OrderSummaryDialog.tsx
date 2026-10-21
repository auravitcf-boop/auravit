import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import type { Client, Order } from "@/types";
import { ORDER_STATUS_LABEL } from "@/types";
import { brl, formatDate, maskPhone } from "@/utils/format";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { AppSettings } from "@/services/db";
import { calculateCreditCharge } from "@/utils/payment-fees";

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

function addressLines(order: Order, client?: Client | null) {
  const hasSnapshot = Boolean(order.deliveryStreet?.trim());
  const source = hasSnapshot ? {
    street: order.deliveryStreet, number: order.deliveryNumber, complement: order.deliveryComplement,
    neighborhood: order.deliveryNeighborhood, city: order.deliveryCity, state: order.deliveryState,
    cep: order.deliveryCep, reference: order.deliveryReference,
  } : client;
  if (!source) return [];
  return [
    [source.street, source.number].filter(Boolean).join(", "),
    source.complement,
    source.neighborhood,
    [source.city, source.state].filter(Boolean).join(" - "),
    source.cep ? `CEP ${source.cep}` : "",
    source.reference ? `Referência: ${source.reference}` : "",
  ].filter((part) => part && String(part).trim());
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
  open, order, client, settings, onClose,
}: {
  open: boolean;
  order: Order | null;
  client?: Client | null;
  settings?: AppSettings;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Set<number>>(new Set());
  useEffect(() => { setPicked(new Set()); }, [order?.id]);
  if (!order) return null;
  const togglePick = (i: number) => setPicked((p) => { const n = new Set(p); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const totalUnits = order.items.reduce((s, it) => s + it.quantity, 0);

  const address = buildOrderAddress(order, client);
  const payment = order.paymentMethod ? (PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod) : "Não informado";
  const addressParts = addressLines(order, client);
  const credit = order.paymentMethod === "cartao"
    ? calculateCreditCharge(order.total, order.installments ?? 1, settings as unknown as Record<string, unknown>)
    : null;

  const asText = [
    `Pedido de ${order.clientName} (${maskPhone(order.clientPhone)})`,
    `Status: ${ORDER_STATUS_LABEL[order.status]}`,
    `Data: ${formatDate(order.createdAt)}`,
    order.deliveryDate ? `Entrega: ${order.deliveryDate}` : "",
    "",
    `SEPARAÇÃO (${totalUnits} un.)`,
    ...order.items.map(
      (it) =>
        `[ ] ${it.quantity}x ${it.name}${it.variant === "unit" ? " (ampola)" : " (caixa)"} — ${brl(it.lineTotal ?? it.price * it.quantity)}`,
    ),
    order.deliveryType ? `Entrega: ${order.deliveryType === "motoboy" ? "Motoboy" : "Transportadora"}` : "",
    "",
    `Subtotal: ${brl(order.subtotal)}`,
    order.discountAmount ? `Desconto: -${brl(order.discountAmount)}` : "",
    order.deliveryFee ? `Frete: ${brl(order.deliveryFee)}` : "",
    `Total: ${brl(order.total)}`,
    `Pagamento: ${payment}${credit ? ` em ${credit.installments}x de ${brl(credit.perInstallment)}` : ""}${order.paymentReceived ? " (recebido)" : ""}`,
    credit ? `Valor a cobrar: ${brl(credit.charge)}` : "",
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

          <div className="mt-5 flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#8d99a6]">Separação</p>
            <span className="text-[11px] font-semibold text-[#8d99a6]">{picked.size}/{order.items.length} itens · {totalUnits} un.</span>
          </div>
          <div className="mt-2 overflow-hidden rounded-xl border border-[#292e33]">
            {order.items.map((it, i) => {
              const done = picked.has(i);
              return (
                <button type="button" key={it.id ?? i} onClick={() => togglePick(i)}
                  className={`flex w-full items-center gap-3 border-b border-[#292e33] px-4 py-3 text-left last:border-b-0 transition-colors ${done ? "bg-[#36d98b]/10" : "hover:bg-[#15171a]"}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${done ? "border-[#36d98b] bg-[#36d98b] text-[#0f1113]" : "border-[#4a525a]"}`}>
                    {done && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="num shrink-0 text-[18px] font-bold text-[#4da3ff]">{it.quantity}x</span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[13px] font-medium ${done ? "text-[#8d99a6] line-through" : "text-[#f5f7f8]"}`}>{it.name}</p>
                    <p className="text-[11px] uppercase text-[#8d99a6]">{it.variant === "unit" ? "Ampola" : "Caixa"} · {brl(it.price)}</p>
                  </div>
                  <span className="num shrink-0 text-[13px] font-semibold text-[#f5f7f8]">{brl(it.lineTotal ?? it.price * it.quantity)}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#8d99a6]">Valores</p>
          <div className="mt-2 rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3">
            <Row label="Subtotal" value={brl(order.subtotal)} />
            {order.discountAmount > 0 && <Row label="Desconto" value={`- ${brl(order.discountAmount)}`} />}
            {order.deliveryFee > 0 && <Row label="Frete" value={brl(order.deliveryFee)} />}
            <Row label="Total" value={<span className="text-[15px] font-bold">{brl(order.total)}</span>} />
            {order.deliveryType && <Row label="Entrega" value={order.deliveryType === "motoboy" ? "Motoboy" : "Transportadora"} />}
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#8d99a6]">Forma de pagamento</p>
          <div className="mt-2 rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3">
            <Row label="Forma" value={`${payment}${order.paymentReceived ? " · recebido" : ""}`} />
            {credit && <Row label="Parcelamento" value={`${credit.installments}x de ${brl(credit.perInstallment)}`} />}
            {credit && <Row label="Valor a cobrar" value={<span className="text-[15px] font-bold">{brl(credit.charge)}</span>} />}
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#8d99a6]">Endereço de entrega</p>
          <div className="mt-2 rounded-xl border border-[#292e33] bg-[#15171a] px-4 py-3 text-[13px] text-[#f5f7f8]">
            {addressParts.length ? addressParts.map((line, index) => <p key={`${line}-${index}`} className={index ? "mt-1 text-[#c8cdd2]" : "font-medium"}>{line}</p>) : "Não informado"}
          </div>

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
