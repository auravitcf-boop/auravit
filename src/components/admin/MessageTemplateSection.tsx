import { useState, useEffect } from "react";
import { MessageSquare, Save, Loader2, Info } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface MessageTemplateSectionProps {
  initialValue: string;
  onSave: (value: string) => Promise<void>;
  isSaving: boolean;
}

export function MessageTemplateSection({
  initialValue,
  onSave,
  isSaving,
}: MessageTemplateSectionProps) {
  const [template, setTemplate] = useState(initialValue);

  useEffect(() => {
    setTemplate(initialValue);
  }, [initialValue]);

  const handleSave = async () => {
    try {
      await onSave(template);
      toast.success("Modelo de mensagem salvo com sucesso!");
    } catch (error) {
      toast.error("Erro ao salvar o modelo de mensagem.");
    }
  };

  const variables = [
    { name: "{numero_do_pedido}", label: "ID do Pedido" },
    { name: "{lista_de_itens}", label: "Itens comprados" },
    { name: "{subtotal}", label: "Subtotal" },
    { name: "{frete}", label: "Valor do frete" },
    { name: "{total}", label: "Valor total" },
    { name: "{forma_de_pagamento}", label: "Pagamento" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Modelo da Mensagem WhatsApp</label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button className="text-white/40 hover:text-white/60">
                  <Info className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs bg-slate-900 border-white/10 text-white">
                <p>Use as variáveis abaixo para personalizar a mensagem automática enviada ao WhatsApp do cliente.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <Textarea
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          placeholder="Digite o modelo da mensagem..."
          className="min-h-[200px] border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] font-mono text-sm focus:bg-[#121519] rounded-md"
        />

        <div className="flex flex-wrap gap-2">
          {variables.map((v) => (
            <button
              key={v.name}
              onClick={() => setTemplate((prev) => prev + v.name)}
              className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-tight bg-[#15181C] border border-[#282D33] rounded-md text-[#A7ADB5] hover:bg-[#1B1E22] hover:text-[#F1F3F5] transition-colors shadow-sm"
              title={`Inserir ${v.label}`}
            >
              {v.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="h-10 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md px-10 transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20"
        >
          {isSaving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Salvar Modelo
        </Button>
      </div>
    </div>
  );
}
