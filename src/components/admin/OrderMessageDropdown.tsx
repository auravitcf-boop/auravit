import { useState, useEffect } from "react";
import { Plus, Trash2, Save, MessageCircle, Copy, MoreVertical, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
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
            <Button variant="ghost" size="icon" className="h-8 w-8 text-[#A7ADB5] hover:bg-[#191D22] hover:text-[#F1F3F5] rounded-md">
              <MoreVertical className="h-4 w-4" />
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="admin-shell-content bg-[#191D22] border border-[#282D33] rounded-md shadow-2xl w-64 p-0 overflow-hidden !bg-none">
          <div className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A7ADB5] border-b border-[#282D33]">
            Modelos de Mensagem
          </div>
          <div className="p-1.5">
            {templates.map((t) => (
              <div key={t.id} className="group relative mb-0.5 last:mb-0">
                <DropdownMenuItem 
                  className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium focus:bg-[#20252B] focus:text-[#F1F3F5] cursor-pointer"
                  onClick={() => handleSend(t.content)}
                >
                  <MessageCircle className="h-4 w-4 text-white/40" />
                  <span className="truncate flex-1">{t.name}</span>
                </DropdownMenuItem>
                
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center opacity-0 group-hover:opacity-100 transition-opacity !bg-[#191D22] rounded-md px-1">
                  <button 
                    onClick={(e) => { e.stopPropagation(); setEditingTemplate(t); }}
                    className="p-1.5 text-[#8b9198] hover:text-white transition-colors"
                  >
                    <Pencil size={12} />
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); removeTemplate(t.id); }}
                    className="p-1.5 text-[#8b9198] hover:text-[#ff4d4d] transition-colors"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-[#282D33] p-1.5 !bg-[#191D22]">
            <DropdownMenuItem 
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-[#A7ADB5] focus:bg-[#20252B] focus:text-[#F1F3F5] cursor-pointer"
              onClick={() => setIsAdding(true)}
            >
              <Plus className="h-4 w-4" />
              Adicionar Modelo
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Dialog para Adicionar/Editar */}
      <Dialog 
        open={isAdding || !!editingTemplate} 
        onOpenChange={(open) => {
          if (!open) {
            setIsAdding(false);
            setEditingTemplate(null);
          }
        }}
      >
        <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden max-w-md">
          <DialogHeader className="p-6 border-b border-[#282D33] bg-[#0D0F12]">
            <DialogTitle className="text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-[#3B82F6]" />
              {isAdding ? "Novo Modelo" : "Editar Modelo"}
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-5 bg-[#0D0F12]">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Nome do Modelo</label>
              <Input 
                value={editingTemplate ? editingTemplate.name : newName}
                onChange={(e) => editingTemplate ? setEditingTemplate({...editingTemplate, name: e.target.value}) : setNewName(e.target.value)}
                placeholder="Ex: Confirmação de Entrega"
                className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Conteúdo</label>
              <Textarea 
                value={editingTemplate ? editingTemplate.content : newContent}
                onChange={(e) => editingTemplate ? setEditingTemplate({...editingTemplate, content: e.target.value}) : setNewContent(e.target.value)}
                placeholder="Olá {cliente}..."
                className="border-[#282D33] bg-[#121519] min-h-[150px] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519]"
              />
              <p className="text-[10px] text-[#737A84]">
                Variáveis: {"{cliente}, {itens}, {subtotal}, {frete}, {total}"}
              </p>
            </div>
          </div>
          <DialogFooter className="bg-[#0D0F12] border-t border-[#282D33] p-6 flex justify-between items-center gap-3">
            <Button variant="ghost" onClick={() => { setIsAdding(false); setEditingTemplate(null); }} className="h-10 rounded-md text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22]">Cancelar</Button>
            <Button 
              className="h-10 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md px-10 transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20" 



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
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Simple internal icon component
function Pencil({ size = 16 }: { size?: number }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
      <path d="m15 5 4 4"/>
    </svg>
  );
}
