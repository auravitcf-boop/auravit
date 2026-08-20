import { useState, useMemo } from "react";
import { Copy, Link, MessageCircle, X, Check } from "lucide-react";
import { toast } from "sonner";

import type { Order } from "@/types";
import { waNumber } from "@/utils/format";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function OrderLinkDialog({
  open, order, onClose,
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
}) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const orderUrl = useMemo(() => {
    if (!order?.secureToken) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/pedido/${order.secureToken}`;
  }, [order?.secureToken]);

  const number = useMemo(() => waNumber(order?.clientPhone), [order?.clientPhone]);

  const firstName = useMemo(() => {
    return (order?.clientName || "").split(" ")[0] || "cliente";
  }, [order?.clientName]);

  const whatsappMessage = useMemo(() => {
    return `Olá ${firstName}! 👋\n\nSeu pedido está quase finalizado, acesse o link e preencha as suas informações:\n\n${orderUrl}\n\nAguardamos você! 💚`;
  }, [firstName, orderUrl]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(orderUrl);
      setCopiedLink(true);
      toast.success("Link copiado!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Falha ao copiar");
    }
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopiedMessage(true);
      toast.success("Mensagem copiada!");
      setTimeout(() => setCopiedMessage(false), 2000);
    } catch {
      toast.error("Falha ao copiar");
    }
  };

  const sendWhatsApp = () => {
    if (!order || !orderUrl) return;
    const text = encodeURIComponent(whatsappMessage);
    const waMe = `https://wa.me/${number}?text=${text}`;
    window.open(waMe, "_blank", "noopener,noreferrer");
  };

  if (!order) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="admin-shell-content bg-background border border-border rounded-2xl shadow-2xl max-w-md p-0 overflow-hidden">
        <div className="flex flex-col">
          <DialogHeader className="border-b border-border/50 bg-background px-6 py-5">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="font-display text-xl text-foreground">Link do Pedido</DialogTitle>
                <p className="mt-1 text-xs text-muted-foreground">Envie este link para o cliente completar o pedido</p>
              </div>
              <span className="sr-only">Fechar</span>

            </div>
          </DialogHeader>

          <div className="p-6 space-y-6 bg-background">
            <div className="space-y-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">URL do Pedido</div>
              <div className="flex gap-2">
                <Input 
                  value={orderUrl} 
                  readOnly 
                  className="h-11 border-border/50 bg-muted/10 text-xs text-foreground font-mono"
                />
                <Button 
                  onClick={copyLink} 
                  variant="outline"
                  className="h-11 border-border/50 bg-muted/10 text-muted-foreground hover:bg-accent"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="rounded-xl bg-primary/5 border border-primary/10 p-4">
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Link className="h-4 w-4 text-primary" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-foreground">Como funciona?</div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    O cliente acessará uma página exclusiva onde poderá conferir os itens, preencher endereço e escolher a forma de pagamento (Pix ou Cartão).
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Mensagem para WhatsApp</div>
              <Textarea
                value={whatsappMessage}
                readOnly
                className="min-h-[140px] border-border/50 bg-muted/10 text-sm text-foreground rounded-xl resize-none"
              />
              <Button
                onClick={copyMessage}
                variant="outline"
                className="w-full h-11 border-border/50 bg-muted/10 text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg transition-all"
              >
                {copiedMessage ? (
                  <><Check className="mr-2 h-4 w-4 text-emerald-500" /> Mensagem copiada</>
                ) : (
                  <><Copy className="mr-2 h-4 w-4" /> Copiar mensagem</>
                )}
              </Button>
            </div>
          </div>

          <DialogFooter className="border-t border-border/50 bg-background px-6 py-4">
            <Button
              onClick={sendWhatsApp}
              disabled={!number || !orderUrl}
              className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg font-bold rounded-lg transition-all"
            >
              <MessageCircle className="mr-2 h-4 w-4" /> Enviar via WhatsApp
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
