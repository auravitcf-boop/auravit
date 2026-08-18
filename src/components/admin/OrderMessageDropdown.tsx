import { useEffect, useState } from "react";
import { MessageCircle, Pencil, Save, X, Trash2, Plus, MoreVertical } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Order } from "@/types";
import { waNumber, brl } from "@/utils/format";

interface MessageTemplate {
  id: string;
  name: string;
  content: string;
}

export function OrderMessageDropdown({ 
  order, 
  trigger 
}: { 
  order: Order;
  trigger?: React.ReactNode;
}) {
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<MessageTemplate | null>(null);
  const [newName, setNewName] = useState("");
  const [newContent, setNewContent] = useState("");

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    // Current schema uses a single whatsapp_template string, but user wants multiple templates.
    // We'll store them as JSON in the whatsapp_template column for now, or check if we should use another field.
    // Since types.ts says whatsapp_template is a string, we'll JSON.stringify the templates array.
    const { data, error } = await supabase
      .from("app_settings")
      .select("whatsapp_template")
      .maybeSingle();

    if (error) {
      console.error("Error fetching templates:", error);
      return;
    }

    if (data?.whatsapp_template) {
      try {
        const parsed = JSON.parse(data.whatsapp_template);
        if (Array.isArray(parsed)) {
          setTemplates(parsed);
        }
      } catch (e) {
        // Fallback for single string template
        setTemplates([{ id: 'default', name: 'Padrão', content: data.whatsapp_template }]);
      }
    }
  };

  const saveAllTemplates = async (newTemplates: MessageTemplate[]) => {
    const { error } = await supabase
      .from("app_settings")
      .upsert({ 
        id: 1, // Assuming single settings row
        whatsapp_template: JSON.stringify(newTemplates) 
      } as any, { onConflict: 'id' });

    if (error) {
      toast.error("Erro ao salvar modelos");
      return;
    }
    setTemplates(newTemplates);
  };

  const addTemplate = (name: string, content: string) => {
    const newTpl = {
      id: crypto.randomUUID(),
      name,
      content
    };
    saveAllTemplates([...templates, newTpl]);
  };

  const updateTemplate = (id: string, name: string, content: string) => {
    const newTemplates = templates.map(t => t.id === id ? { ...t, name, content } : t);
    saveAllTemplates(newTemplates);
  };

  const removeTemplate = (id: string) => {
    const newTemplates = templates.filter(t => t.id !== id);
    saveAllTemplates(newTemplates);
  };

  const handleSend = (content: string) => {
    const firstName = (order.clientName || "").split(" ")[0];
    const itensList = order.items
      .map((it) => `* ${it.quantity}x ${it.name}${it.variant === 'box' ? ' · Caixa' : it.variant === 'unit' ? ' · Ampola' : ''}`)
      .join("\n");
    
    const map: Record<string, string> = {
      "{cliente}": firstName,
      "{itens}": itensList,
      "{subtotal}": brl(order.subtotal || 0),
      "{frete}": brl(order.deliveryFee || 0),
      "{total}": brl(order.total || 0),
    };

    const message = content.replace(/\{[a-z_]+\}/gi, (m) => map[m.toLowerCase()] ?? m);
    const number = waNumber(order.clientPhone);
    if (!number) {
      toast.error("Telefone não cadastrado");
      return;
    }

    window.open(`https://api.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(message)}`, "_blank");
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {trigger || (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-white/40 hover:text-white hover:bg-white/5">
              <MoreVertical size={16} />
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="admin-shell-content glass-strong w-64 border-white/10 p-1">
          <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/40">
            Modelos de Mensagem
          </div>
          {templates.map((t) => (
            <div key={t.id} className="group flex items-center pr-1">
              <DropdownMenuItem 
                className="flex-1 focus:bg-white/10 focus:text-white data-[highlighted]:bg-white/10 data-[highlighted]:text-white cursor-pointer"
                onClick={() => handleSend(t.content)}
              >
                <MessageCircle className="mr-2 h-3.5 w-3.5 text-white/40" />
                <span className="truncate">{t.name}</span>
              </DropdownMenuItem>
              <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={(e) => { e.stopPropagation(); setEditingTemplate(t); }}
                  className="p-1.5 text-white/40 hover:text-white"
                >
                  <LuPencil size={12} />
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); removeTemplate(t.id); }}
                  className="p-1.5 text-white/40 hover:text-red-400"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
          <DropdownMenuSeparator className="bg-white/5" />
          <DropdownMenuItem 
            className="text-white/60 focus:bg-white/10 focus:text-white data-[highlighted]:bg-white/10 data-[highlighted]:text-white cursor-pointer"
            onClick={() => setIsAdding(true)}
          >
            <Plus className="mr-2 h-3.5 w-3.5" />
            Adicionar Modelo
          </DropdownMenuItem>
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
        <DialogContent className="admin-shell-content glass-strong max-w-md p-0 overflow-hidden">
          <DialogHeader className="px-6 py-5 border-b border-white/5 bg-[#1B1E22]">
            <DialogTitle className="font-display text-xl text-white">{isAdding ? "Novo Modelo" : "Editar Modelo"}</DialogTitle>
          </DialogHeader>
          <div className="bg-[#15171A] p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-white/40">Nome do Modelo</label>
              <Input 
                value={editingTemplate ? editingTemplate.name : newName}
                onChange={(e) => editingTemplate ? setEditingTemplate({...editingTemplate, name: e.target.value}) : setNewName(e.target.value)}
                placeholder="Ex: Confirmação de Entrega"
                className="bg-[#1B1E22] border-white/10 text-white placeholder:text-white/20 focus-visible:ring-white/20"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-white/40">Conteúdo</label>
              <Textarea 
                value={editingTemplate ? editingTemplate.content : newContent}
                onChange={(e) => editingTemplate ? setEditingTemplate({...editingTemplate, content: e.target.value}) : setNewContent(e.target.value)}
                placeholder="Olá {cliente}..."
                className="bg-[#1B1E22] border-white/10 min-h-[150px] text-white placeholder:text-white/20 focus-visible:ring-white/20"
              />
              <p className="text-[10px] text-white/40">
                Variáveis: {"{cliente}, {itens}, {subtotal}, {frete}, {total}"}
              </p>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-white/5 bg-[#1B1E22]">
            <Button variant="ghost" onClick={() => { setIsAdding(false); setEditingTemplate(null); }} className="text-white/40 hover:bg-white/5 hover:text-white">Cancelar</Button>
            <Button 
              className="bg-white/10 text-white border border-white/10 hover:bg-white/15 font-bold shadow-lg" 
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

// Simple internal icon component renamed to avoid conflict
function LuPencil({ size = 16 }: { size?: number }) {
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
