import { useState, useEffect } from "react";
import { Plus, Trash2, Save, MessageCircle, Copy, MoreVertical, X, Pencil, Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";
import type { Order } from "@/types";
import { renderOrderMessage } from "./OrderMessageDialog";
import { waNumber } from "@/utils/format";

export interface MessageTemplate {
  id: string;
  name: string;
  content: string;
}

const STORAGE_KEY = "auravit:custom-message-templates:v1";

export function useMessageTemplates() {
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setTemplates(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse templates", e);
      }
    } else {
      // Default templates
      const defaults: MessageTemplate[] = [
        {
          id: "confirmation",
          name: "Confirmação de Pedido",
          content: `Olá {cliente}! 👋\n\nRecebemos seu pedido na Auravit. Segue o resumo:\n\n{itens}\n\nSubtotal: {subtotal}\nFrete: {frete}\nTotal: {total}\n\nAguardamos a confirmação para prosseguir com o seu pedido! 💚`
        },
        {
          id: "delivering",
          name: "Saiu para entrega",
          content: `Olá {cliente}! 👋\n\nBoas notícias! Seu pedido da Auravit já saiu para entrega e logo chegará até você. 🚚💨`
        }
      ];
      setTemplates(defaults);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
    }
  }, []);

  const saveTemplates = (newTemplates: MessageTemplate[]) => {
    setTemplates(newTemplates);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newTemplates));
  };

  const addTemplate = (name: string, content: string) => {
    const newTemplate = {
      id: Math.random().toString(36).substring(2, 9),
      name,
      content
    };
    saveTemplates([...templates, newTemplate]);
  };

  const updateTemplate = (id: string, name: string, content: string) => {
    saveTemplates(templates.map(t => t.id === id ? { ...t, name, content } : t));
  };

  const removeTemplate = (id: string) => {
    saveTemplates(templates.filter(t => t.id !== id));
  };

  return { templates, addTemplate, updateTemplate, removeTemplate };
}

export function OrderMessageDropdown({ 
  order, 
  trigger 
}: { 
  order: Order; 
  trigger?: React.ReactNode 
}) {
  const { templates, addTemplate, updateTemplate, removeTemplate } = useMessageTemplates();
  const [editingTemplate, setEditingTemplate] = useState<MessageTemplate | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newContent, setNewContent] = useState("");

  const handleSend = (templateContent: string) => {
    const message = renderOrderMessage(templateContent, order);
    const number = waNumber(order.clientPhone);
    if (!number) {
      toast.error("Número de telefone inválido");
      return;
    }
    const text = encodeURIComponent(message);
    window.open(`https://wa.me/${number}?text=${text}`, "_blank");
  };

  const handleCopy = async (templateContent: string) => {
    const message = renderOrderMessage(templateContent, order);
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Mensagem copiada!");
    } catch (err) {
      toast.error("Erro ao copiar mensagem");
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {trigger || (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg transition-all border border-transparent hover:border-border">
              <MoreVertical className="h-4 w-4" />
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="admin-shell-content bg-popover border border-border rounded-xl shadow-2xl w-64 p-0 overflow-hidden">
          <div className="px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground border-b border-border bg-popover">
            Modelos de Mensagem
          </div>
          <div className="p-1.5 space-y-0.5">
            {templates.length === 0 ? (
              <div className="py-8 px-4 text-center">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Nenhum modelo</p>
              </div>
            ) : (
              templates.map((t) => (
                <div key={t.id} className="group relative">
                  <DropdownMenuItem 
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground focus:bg-accent focus:text-foreground cursor-pointer transition-all pr-16"
                    onClick={() => handleSend(t.content)}
                  >
                    <MessageCircle className="h-4 w-4 text-muted-foreground group-focus:text-primary transition-colors" />
                    <span className="truncate flex-1">{t.name}</span>
                  </DropdownMenuItem>
                  
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center opacity-0 group-hover:opacity-100 transition-all bg-popover rounded-lg p-0.5 border border-border shadow-sm">
                    <button 
                      onClick={(e) => { e.stopPropagation(); setEditingTemplate(t); }}
                      className="p-1.5 text-muted-foreground hover:text-primary transition-colors"
                      title="Editar"
                    >
                      <Pencil size={12} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); removeTemplate(t.id); }}
                      className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                      title="Excluir"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-border p-1.5 bg-popover">
            <DropdownMenuItem 
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold text-primary focus:bg-primary/10 focus:text-primary cursor-pointer transition-all"
              onClick={() => setIsAdding(true)}
            >
              <Plus className="h-4 w-4" />
              Novo Modelo
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog 
        open={isAdding || !!editingTemplate} 
        onOpenChange={(open) => {
          if (!open) {
            setIsAdding(false);
            setEditingTemplate(null);
          }
        }}
      >
        <DialogContent className="admin-shell-content max-w-lg overflow-hidden border border-border bg-card p-0 shadow-2xl">
          <DialogHeader className="border-b border-border bg-card p-6">
            <DialogTitle className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {isAdding ? <Plus className="h-5 w-5" /> : <Pencil className="h-5 w-5" />}
              </div>
              {isAdding ? "Novo Modelo" : "Editar Modelo"}
            </DialogTitle>
          </DialogHeader>

          <div className="px-6 py-6 space-y-6">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Nome do Modelo</Label>
                <Input 
                  value={editingTemplate ? editingTemplate.name : newName}
                  onChange={(e) => editingTemplate ? setEditingTemplate({...editingTemplate, name: e.target.value}) : setNewName(e.target.value)}
                  placeholder="Ex: Confirmação de Entrega"
                  className="h-11 bg-muted/30 border-border text-foreground focus:border-primary rounded-lg transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Conteúdo da Mensagem</Label>
                  <Sparkles className="h-3.5 w-3.5 text-primary/50" />
                </div>
                <Textarea 
                  value={editingTemplate ? editingTemplate.content : newContent}
                  onChange={(e) => editingTemplate ? setEditingTemplate({...editingTemplate, content: e.target.value}) : setNewContent(e.target.value)}
                  placeholder="Olá {cliente}, seu pedido..."
                  className="min-h-[160px] bg-muted/30 border-border text-foreground focus:border-primary rounded-lg resize-none leading-relaxed transition-all p-4"
                />
              </div>

              <div className="rounded-xl bg-card border border-border p-4 space-y-3">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Plus className="h-3 w-3" />
                  Variáveis Disponíveis
                </div>
                <div className="flex flex-wrap gap-2">
                  {["{cliente}", "{itens}", "{subtotal}", "{frete}", "{total}"].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        const setter = editingTemplate ? (val: string) => setEditingTemplate({...editingTemplate, content: val}) : setNewContent;
                        const curr = editingTemplate ? editingTemplate.content : newContent;
                        setter(curr + v);
                      }}
                      className="px-2.5 py-1 rounded-md bg-muted/30 border border-border text-[10px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-all"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-between gap-3 border-t border-border bg-card p-4 sm:p-6">
            <Button 
              variant="ghost" 
              onClick={() => { setIsAdding(false); setEditingTemplate(null); }} 
              className="h-11 flex-1 text-muted-foreground hover:bg-accent hover:text-foreground rounded-xl border border-border"
            >
              Cancelar
            </Button>
            <Button 
              className="h-11 flex-[2] bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98] border-none" 
              onClick={() => {
                if (isAdding) {
                  addTemplate(newName, newContent);
                  setNewName("");
                  setNewContent("");
                  setIsAdding(false);
                } else if (editingTemplate) {
                  updateTemplate(editingTemplate.id, editingTemplate.name, editingTemplate.content);
                  setEditingTemplate(null);
                }
              }}
            >
              <Check className="mr-2 h-4 w-4" />
              Salvar Modelo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

