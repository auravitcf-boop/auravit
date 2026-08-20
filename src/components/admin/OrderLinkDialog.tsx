import { useState, useMemo, useEffect } from "react";
import { Copy, Link, MessageCircle, X, Check, Pencil, Save } from "lucide-react";
import { toast } from "sonner";

import type { Order } from "@/types";
import { waNumber } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const TEMPLATE_KEY = "auravit:order-link-msg-template";

const DEFAULT_TEMPLATE = `Olá {nome}! 👋

Seu pedido está quase finalizado, acesse o link e preencha as suas informações:

{link}

Aguardamos você! 💚`;

function loadTemplate(): string {
  if (typeof window === "undefined") return DEFAULT_TEMPLATE;
  try {
    return localStorage.getItem(TEMPLATE_KEY) || DEFAULT_TEMPLATE;
  } catch {
    return DEFAULT_TEMPLATE;
  }
}

function saveTemplate(t: string) {
  try { localStorage.setItem(TEMPLATE_KEY, t); } catch { /* noop */ }
}

function renderMessage(template: string, values: { nome: string; link: string }): string {
  return template
    .replace(/\{nome\}/gi, values.nome || "cliente")
    .replace(/\{link\}/gi, values.link || "");
}

export function OrderLinkDialog({
  open, order, onClose,
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
}) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const [template, setTemplate] = useState<string>(() => loadTemplate());
  const [editingTemplate, setEditingTemplate] = useState(false);
  const [draftTemplate, setDraftTemplate] = useState(template);

  const orderUrl = useMemo(() => {
    if (!order?.secureToken) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/pedido/${order.secureToken}`;
  }, [order?.secureToken]);

  const number = useMemo(() => waNumber(order?.clientPhone), [order?.clientPhone]);

  const firstName = useMemo(() => {
    return (order?.clientName || "").split(" ")[0] || "";
  }, [order?.clientName]);

  const [customName, setCustomName] = useState(firstName);

  useEffect(() => {
    if (open) {
      const t = loadTemplate();
      setTemplate(t);
      setDraftTemplate(t);
      setEditingTemplate(false);
      setCustomName(firstName);
      setCopiedLink(false);
      setCopiedMessage(false);
    }
  }, [open, firstName]);

  const whatsappMessage = useMemo(() => {
    return renderMessage(template, { nome: customName, link: orderUrl });
  }, [template, customName, orderUrl]);

  const persistTemplate = () => {
    saveTemplate(draftTemplate);
    setTemplate(draftTemplate);
    setEditingTemplate(false);
    toast.success("Modelo salvo");
  };

  const cancelEditTemplate = () => {
    setDraftTemplate(template);
    setEditingTemplate(false);
  };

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
                  {copiedLink ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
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

            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Nome do cliente na mensagem
                </Label>
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Primeiro nome"
                  className="h-11 border-border/50 bg-muted/10 text-sm text-foreground rounded-lg"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Modelo da mensagem
                  </Label>
                  {editingTemplate ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={cancelEditTemplate}
                        className="text-[11px] font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-md hover:bg-accent"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={persistTemplate}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary/80 px-2 py-1 rounded-md hover:bg-primary/10"
                      >
                        <Save className="h-3 w-3" /> Salvar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setDraftTemplate(template); setEditingTemplate(true); }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:underline"
                    >
                      <Pencil className="h-3 w-3" /> Editar modelo
                    </button>
                  )}
                </div>

                {editingTemplate ? (
                  <Textarea
                    value={draftTemplate}
                    onChange={(e) => setDraftTemplate(e.target.value)}
                    placeholder={DEFAULT_TEMPLATE}
                    className="min-h-[140px] border-border/50 bg-muted/10 text-sm text-foreground rounded-xl resize-none"
                  />
                ) : (
                  <Textarea
                    value={template}
                    readOnly
                    className="min-h-[140px] border-border/50 bg-muted/10 text-sm text-foreground rounded-xl resize-none"
                  />
                )}
                <p className="text-[11px] text-muted-foreground">
                  Placeholders: <code>{"{nome}"}</code> e <code>{"{link}"}</code>.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Pré-visualização</div>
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
