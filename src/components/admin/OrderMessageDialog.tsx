import { orderTrackingLink, pickupPointText } from "@/lib/whatsapp-message";
import { useEffect, useMemo, useState } from "react";
import { Copy, MessageCircle, Pencil, Save, X } from "lucide-react";
import { toast } from "sonner";

import type { Order } from "@/types";
import { brl } from "@/utils/format";
import { buildOrderLink } from "@/lib/public-url";
import { waNumber } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const TEMPLATE_KEY = "auravit:order-msg-template:v2";

export const DEFAULT_TEMPLATE = `Olá {cliente}! 👋

Recebemos seu pedido na Auravit. Segue o resumo:

{itens}

Subtotal: {subtotal}
Frete: {frete}
Total: {total}

Aguardamos a confirmação para prosseguir com o seu pedido! 💚`;

export function loadTemplate(): string {
  if (typeof window === "undefined") return DEFAULT_TEMPLATE;
  try {
    return localStorage.getItem(TEMPLATE_KEY) || DEFAULT_TEMPLATE;
  } catch {
    return DEFAULT_TEMPLATE;
  }
}

export function saveTemplate(t: string) {
  try {
    localStorage.setItem(TEMPLATE_KEY, t);
  } catch {
    /* noop */
  }
}

function formatDeliveryDate(iso: string | null | undefined): string {
  if (!iso) return "a combinar";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "a combinar";
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function renderOrderMessage(template: string, order: Order): string {
  const firstName = (order.clientName || "").split(" ")[0] || order.clientName || "";
  const itens = order.items
    .map((it) => {
      const baseName = (it.name || "").replace(/\s*·\s*(Caixa|Ampola)\s*$/i, "").trim();
      const suffix = it.variant === "box" ? " · Caixa" : it.variant === "unit" ? " · Ampola" : "";
      return `* ${it.quantity}x ${baseName}${suffix} — ${brl((it.price || 0) * (it.quantity || 0))}`;
    })
    .join("\n");
  const map: Record<string, string> = {
    "{cliente}": firstName,
    "{cliente_completo}": order.clientName || "",
    "{itens}": itens,
    "{subtotal}": brl(order.subtotal || 0),
    "{desconto}": brl(order.discountAmount || 0),
    "{frete}": (order.deliveryFee || 0) > 0 ? brl(order.deliveryFee) : "grátis",
    "{total}": brl(order.total || 0),
    "{entrega}": formatDeliveryDate(order.deliveryDate),
    "{observacoes}": order.notes?.trim() || "—",
    "{link_rastreio}": orderTrackingLink(order.id),
    "{ponto_retirada}": pickupPointText(order.pickupPoint),
  };
  return template.replace(/\{[a-z_]+\}/gi, (m) => map[m.toLowerCase()] ?? m);
}

/** Mensagem do pedido do admin no Pix: só a frase e o link (sem https://), que abre direto no Pix. */
export function pixLinkMessage(order: Order): string | null {
  if (!order.secureToken && !order.shortCode) return null;
  const link = buildOrderLink(order.secureToken ?? "", order.shortCode).replace(/^https?:\/\//, "");
  // Pago em parte (pedido editado depois de pago): avisa quanto falta.
  const falta = !order.paymentReceived && (order.paidAmount ?? 0) > 0 ? order.total - (order.paidAmount ?? 0) : 0;
  const antes = falta > 0.009 ? `Seu pedido mudou e ficou faltando ${brl(falta)}.\n` : "";
  return `${antes}Pague com Pix aqui 👇
${link}`;
}

export function OrderMessageDialog({
  open,
  order,
  onClose,
  pixLink = false,
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
  /** Logo depois de criar um pedido no Pix: a mensagem é só o link do Pix. */
  pixLink?: boolean;
}) {
  const [template, setTemplate] = useState<string>(() => loadTemplate());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(template);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    const t = loadTemplate();
    setTemplate(t);
    setDraft(t);
    setEditing(false);
    if (order) setMessage((pixLink && pixLinkMessage(order)) || renderOrderMessage(t, order));
  }, [open, order, pixLink]);

  const number = useMemo(() => waNumber(order?.clientPhone), [order?.clientPhone]);

  const persistTemplate = () => {
    saveTemplate(draft);
    setTemplate(draft);
    if (order) setMessage(renderOrderMessage(draft, order));
    setEditing(false);
    // toast.success removed
  };

  const sendWhatsApp = () => {
    if (!order) return;
    if (!number) {
      return;
    }
    const text = encodeURIComponent(message);
    const waMe = `https://wa.me/${number}?text=${text}`;
    try {
      const w = window.open(waMe, "_blank", "noopener,noreferrer");
      if (w && !w.closed) return;
    } catch {
      /* noop */
    }
    try {
      window.location.href = waMe;
    } catch {
      // toast.error removed
    }
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      // toast.success removed
    } catch {
      // toast.error removed
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="admin-shell-content bg-background border border-border rounded-2xl shadow-2xl max-w-2xl p-0 overflow-hidden">
        <div className="flex max-h-[90vh] flex-col">
          <DialogHeader className="border-b border-border bg-background px-6 py-5">
            <DialogTitle className="font-display text-xl text-foreground">Mensagem do pedido</DialogTitle>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-y-auto bg-background p-6 text-foreground">
            {editing ? (
              <div className="space-y-2">
                <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Editar modelo</div>
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="min-h-[240px] border-border bg-muted/20 font-mono text-xs text-foreground rounded-md focus:border-primary transition-all"
                />
                <p className="text-[11px] text-muted-foreground">
                  Placeholders: <code>{"{cliente}"}</code>, <code>{"{cliente_completo}"}</code>,{" "}
                  <code>{"{itens}"}</code>, <code>{"{subtotal}"}</code>, <code>{"{desconto}"}</code>,{" "}
                  <code>{"{frete}"}</code>, <code>{"{total}"}</code>, <code>{"{entrega}"}</code>,{" "}
                  <code>{"{observacoes}"}</code>, <code>{"{link_rastreio}"}</code>, <code>{"{ponto_retirada}"}</code>.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDraft(template);
                      setEditing(false);
                    }}
                    className="rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground border border-border/50"
                  >
                    Cancelar
                  </Button>
                  <Button
                    size="sm"
                    onClick={persistTemplate}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg font-bold rounded-lg transition-all border-none"
                  >
                    <Save className="mr-1 h-4 w-4" /> Salvar modelo
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Pré-visualização</div>
                  <button
                    onClick={() => {
                      setDraft(template);
                      setEditing(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:underline"
                  >
                    <Pencil className="h-3 w-3" /> Editar modelo
                  </button>
                </div>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="min-h-[280px] border-border bg-muted/20 text-sm text-foreground rounded-xl focus:border-primary transition-all shadow-inner"
                />
                <p className="text-[11px] text-muted-foreground">
                  Você pode ajustar o texto acima antes de enviar sem alterar o modelo salvo.
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="flex-row justify-end gap-2 border-t border-border bg-background px-6 py-4">
            <Button
              variant="ghost"
              onClick={onClose}
              className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg"
            >
              <X className="mr-1 h-4 w-4" /> Fechar
            </Button>
            <Button
              variant="ghost"
              onClick={copyMessage}
              disabled={editing}
              className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg"
            >
              <Copy className="mr-1 h-4 w-4" /> Copiar
            </Button>
            <Button
              onClick={sendWhatsApp}
              disabled={editing || !number}
              className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg font-bold rounded-lg transition-all border-none"
            >
              <MessageCircle className="mr-1 h-4 w-4" /> Enviar
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
