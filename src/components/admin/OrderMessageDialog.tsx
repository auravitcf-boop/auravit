import { useEffect, useMemo, useState } from "react";
import { Copy, MessageCircle, Pencil, Save, X } from "lucide-react";
import { toast } from "sonner";

import type { Order } from "@/types";
import { brl } from "@/utils/format";
import { waNumber } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const TEMPLATE_KEY = "auravit:order-msg-template:v2";

export const DEFAULT_TEMPLATE =
  `Olá {cliente}! 👋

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
  try { localStorage.setItem(TEMPLATE_KEY, t); } catch { /* noop */ }
}

function formatDeliveryDate(iso: string | null | undefined): string {
  if (!iso) return "a combinar";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "a combinar";
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
  });
}

export function renderOrderMessage(template: string, order: Order): string {
  const firstName = (order.clientName || "").split(" ")[0] || order.clientName || "";
  const itens = order.items
    .map((it) => `* ${it.quantity}x ${it.name}${it.variant === 'box' ? ' · Caixa' : it.variant === 'unit' ? ' · Ampola' : ''} — ${brl((it.price || 0) * (it.quantity || 0))}`)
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
  };
  return template.replace(/\{[a-z_]+\}/gi, (m) => map[m.toLowerCase()] ?? m);
}

export function OrderMessageDialog({
  open, order, onClose,
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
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
    if (order) setMessage(renderOrderMessage(t, order));
  }, [open, order]);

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
    } catch { /* noop */ }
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
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl max-w-2xl p-0 overflow-hidden">
        <div className="flex max-h-[90vh] flex-col">
          <DialogHeader className="border-b border-[#282D33] bg-[#0D0F12] px-6 py-5">
            <DialogTitle className="text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-[#3B82F6]" />
              Mensagem do pedido
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-y-auto bg-[#0D0F12] p-6 text-[#F1F3F5]">
            {editing ? (
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#A7ADB5]">
                  Editar modelo
                </div>
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="min-h-[240px] border-[#282D33] bg-[#121519] font-mono text-xs text-[#F1F3F5] rounded-md"
                />
                <p className="text-[11px] text-[#737A84]">
                  Placeholders: <code>{"{cliente}"}</code>, <code>{"{cliente_completo}"}</code>, <code>{"{itens}"}</code>, <code>{"{subtotal}"}</code>, <code>{"{desconto}"}</code>, <code>{"{frete}"}</code>, <code>{"{total}"}</code>, <code>{"{entrega}"}</code>, <code>{"{observacoes}"}</code>.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <Button variant="ghost" size="sm" onClick={() => { setDraft(template); setEditing(false); }} className="rounded-md text-[#A7ADB5] hover:bg-[#20252B] hover:text-[#F1F3F5]">
                    Cancelar
                  </Button>
                  <Button size="sm" onClick={persistTemplate} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white shadow-lg font-bold rounded-md transition-all">
                    <Save className="mr-1 h-4 w-4" /> Salvar modelo
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#A7ADB5]">
                    Pré-visualização
                  </div>
                  <button
                    onClick={() => { setDraft(template); setEditing(true); }}
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#3B82F6] hover:text-[#3B82F6]/80"
                  >
                    <Pencil className="h-3 w-3" /> Editar modelo
                  </button>
                </div>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="min-h-[280px] border-[#282D33] bg-[#121519] text-sm text-[#F1F3F5] rounded-md"
                />
                <p className="text-[11px] text-[#737A84]">
                  Você pode ajustar o texto acima antes de enviar sem alterar o modelo salvo.
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="flex-row justify-end gap-2 border-t border-[#282D33] bg-[#0D0F12] px-6 py-4">
            <Button variant="ghost" onClick={onClose} className="text-[#A7ADB5] hover:bg-[#20252B] hover:text-[#F1F3F5] rounded-md">
              <X className="mr-1 h-4 w-4" /> Fechar
            </Button>
            <Button variant="ghost" onClick={copyMessage} disabled={editing} className="text-[#A7ADB5] hover:bg-[#20252B] hover:text-[#F1F3F5] rounded-md">
              <Copy className="mr-1 h-4 w-4" /> Copiar
            </Button>
            <Button
              onClick={sendWhatsApp}
              disabled={editing || !number}
              className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white shadow-lg font-bold rounded-md transition-all"
            >
              <MessageCircle className="mr-1 h-4 w-4" /> Enviar
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
