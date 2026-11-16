import { useState, useMemo, useEffect } from "react";
import { Copy, Check, Pencil, Save, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useWhatsappSend } from "@/hooks/useWhatsappSend";
import { toast } from "sonner";

import type { Order } from "@/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";
import { buildOrderLink } from "@/lib/public-url";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const DEFAULT_TEMPLATE = `Olá {nome}! 👋

Seu pedido está quase finalizado, acesse o link e preencha as suas informações:

{link}

Aguardamos você! 💚`;

function renderMessage(template: string, values: { nome: string; link: string }): string {
  return template.replace(/\{nome\}/gi, values.nome || "cliente").replace(/\{link\}/gi, values.link || "");
}

export function OrderLinkDialog({ open, order, onClose }: { open: boolean; order: Order | null; onClose: () => void }) {
  const [copiedMessage, setCopiedMessage] = useState(false);
  const { data: settings } = useAppSettings();
  const { update } = useSettingsMutations();
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const [editingTemplate, setEditingTemplate] = useState(false);
  const [draftTemplate, setDraftTemplate] = useState(template);

  const orderUrl = useMemo(() => {
    if (!order?.secureToken) return "";
    return buildOrderLink(order.secureToken, order.shortCode);
  }, [order?.secureToken, order?.shortCode]);

  const firstName = useMemo(() => {
    return (order?.clientName || "").split(" ")[0] || "";
  }, [order?.clientName]);

  useEffect(() => {
    if (open) {
      const t = settings?.orderLinkTemplate || DEFAULT_TEMPLATE;
      setTemplate(t);
      setDraftTemplate(t);
      setEditingTemplate(false);
      setCopiedMessage(false);
    }
  }, [open, firstName, settings?.orderLinkTemplate]);

  const whatsappMessage = useMemo(() => {
    return renderMessage(template, { nome: firstName, link: orderUrl });
  }, [template, firstName, orderUrl]);

  const persistTemplate = async () => {
    await update.mutateAsync({ orderLinkTemplate: draftTemplate });
    setTemplate(draftTemplate);
    setEditingTemplate(false);
    toast.success("Mensagem padrão salva");
  };

  const cancelEditTemplate = () => {
    setDraftTemplate(template);
    setEditingTemplate(false);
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

  const waSend = useWhatsappSend();
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  useEffect(() => {
    if (open) setPhone(order?.clientPhone || "");
  }, [open, order?.clientPhone]);
  const sendApi = async () => {
    if (phone.replace(/\D/g, "").length < 10) {
      toast.error("Informe o telefone do cliente");
      return;
    }
    setSending(true);
    await waSend(phone, whatsappMessage, "order_link", order?.id);
    setSending(false);
  };

  if (!order) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="admin-shell-content bg-background border border-border rounded-2xl shadow-2xl max-w-md p-0 overflow-hidden">
        <div className="flex flex-col">
          <DialogHeader className="border-b border-border/50 bg-background px-6 py-5">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="font-display text-xl text-foreground">Compartilhar pedido</DialogTitle>
                <p className="mt-1 text-xs text-muted-foreground">Copie a mensagem pronta ou altere o modelo padrão.</p>
              </div>
              <span className="sr-only">Fechar</span>
            </div>
          </DialogHeader>

          <div className="space-y-4 bg-background p-6">
            <Textarea
              value={editingTemplate ? draftTemplate : whatsappMessage}
              onChange={(e) => setDraftTemplate(e.target.value)}
              readOnly={!editingTemplate}
              className="min-h-[180px] border-border/50 bg-muted/10 text-sm text-foreground rounded-xl resize-none"
            />
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-end">
                  {editingTemplate ? (
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={cancelEditTemplate}
                        className="h-8 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={persistTemplate}
                        disabled={update.isPending}
                        className="h-8 text-[11px] font-semibold text-primary hover:text-primary"
                      >
                        <Save className="h-3 w-3" /> Salvar
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDraftTemplate(template);
                        setEditingTemplate(true);
                      }}
                      className="h-8 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="h-3 w-3" /> Editar modelo
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col gap-2 border-t border-border/50 bg-background px-6 py-4 sm:flex-col sm:space-x-0">
            <div className="flex w-full gap-2">
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Telefone do cliente"
                inputMode="tel"
                className="h-11 min-w-0 flex-1 rounded-lg"
              />
              <Button
                onClick={sendApi}
                disabled={!orderUrl || sending}
                variant="outline"
                className="h-11 shrink-0 rounded-lg font-bold"
              >
                <Send className="mr-2 h-4 w-4" /> {sending ? "Enviando…" : "Enviar pela API"}
              </Button>
            </div>
            <Button
              onClick={copyMessage}
              disabled={!orderUrl}
              className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg font-bold rounded-lg transition-all"
            >
              {copiedMessage ? (
                <>
                  <Check className="mr-2 h-4 w-4" /> Mensagem copiada
                </>
              ) : (
                <>
                  <Copy className="mr-2 h-4 w-4" /> Copiar mensagem com link
                </>
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
