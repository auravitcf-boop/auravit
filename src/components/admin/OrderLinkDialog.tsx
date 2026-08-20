import { useState, useMemo } from "react";
import { Copy, Link, MessageCircle, X } from "lucide-react";
import { toast } from "sonner";

import type { Order } from "@/types";
import { waNumber } from "@/utils/format";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function OrderLinkDialog({
  open, order, onClose,
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const orderUrl = useMemo(() => {
    if (!order?.secureToken) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/pedido/${order.secureToken}`;
  }, [order?.secureToken]);

  const number = useMemo(() => waNumber(order?.clientPhone), [order?.clientPhone]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(orderUrl);
      setCopied(true);
      toast.success("Link copiado!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Falha ao copiar");
    }
  };

  const sendWhatsApp = () => {
    if (!order || !orderUrl) return;
    const firstName = (order.clientName || "").split(" ")[0] || "cliente";
    const text = encodeURIComponent(
      `Olá ${firstName}! 👋\n\nAqui está o link para você conferir os itens do seu pedido e preencher os dados de entrega e pagamento:\n\n${orderUrl}\n\nAguardamos sua confirmação! 💚`
    );
    const waMe = `https://wa.me/${number}?text=${text}`;
    window.open(waMe, "_blank", "noopener,noreferrer");
  };

  if (!order) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="admin-shell-content bg-[#1B1E22] border-white/10 rounded-lg shadow-2xl max-w-md p-0 overflow-hidden">
        <div className="flex flex-col">
          <DialogHeader className="border-b border-white/5 bg-[#1B1E22] px-6 py-5">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="font-display text-xl text-[#f1f3f5]">Link do Pedido</DialogTitle>
                <p className="mt-1 text-xs text-[#8b9198]">Envie este link para o cliente completar o pedido</p>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="rounded-lg hover:bg-white/10">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-6 bg-[#15171A]">
            <div className="space-y-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">URL do Pedido</div>
              <div className="flex gap-2">
                <Input 
                  value={orderUrl} 
                  readOnly 
                  className="h-11 border-white/10 bg-white/5 text-xs text-[#f1f3f5] font-mono"
                />
                <Button 
                  onClick={copyLink} 
                  variant="outline"
                  className="h-11 border-white/10 bg-white/5 text-[#8b9198] hover:bg-white/10"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="rounded-lg bg-[#3B82F6]/5 border border-[#3B82F6]/10 p-4">
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-lg bg-[#3B82F6]/10 flex items-center justify-center shrink-0">
                  <Link className="h-4 w-4 text-[#3B82F6]" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#f1f3f5]">Como funciona?</div>
                  <p className="text-[11px] text-[#8b9198] leading-relaxed">
                    O cliente acessará uma página exclusiva onde poderá conferir os itens, preencher endereço e escolher a forma de pagamento (Pix ou Cartão).
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-white/10 bg-[#1B1E22] px-6 py-4">
            <Button
              onClick={sendWhatsApp}
              disabled={!number || !orderUrl}
              className="w-full h-11 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white shadow-lg font-bold rounded-lg transition-all"
            >
              <MessageCircle className="mr-2 h-4 w-4" /> Enviar via WhatsApp
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
