import { useState, useEffect } from "react";
import { MessageSquare, Save, Loader2, Info, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
    { name: "{parcelas}", label: "Parcelamento (ex: 5x de R$ 200,00)" },
    { name: "{valor_parcela}", label: "Valor da parcela" },
    { name: "{taxa_cartao}", label: "Acréscimo do cartão" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="space-y-6">
        {/* Header & Tooltip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MessageSquare className="h-4 w-4" />
            </div>
            <Label className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Modelo da Mensagem WhatsApp
            </Label>
          </div>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground transition-all">
                  <Info className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs border-border bg-popover text-muted-foreground p-3 shadow-xl">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-white">Instruções</p>
                  <p className="text-[10px] leading-relaxed">
                    Personalize a mensagem que será enviada automaticamente quando você clicar em "Finalizar via WhatsApp".
                    As variáveis entre chaves serão substituídas pelos dados reais do pedido.
                  </p>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Editor Area */}
        <div className="relative group rounded-xl border border-border bg-muted/5 p-1 transition-all focus-within:border-primary/50">
          <Textarea
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            placeholder="Olá! Seu pedido {numero_do_pedido} foi recebido..."
            className="min-h-[200px] bg-transparent border-none text-foreground placeholder:text-muted-foreground/50 focus-visible:ring-0 rounded-lg resize-none leading-relaxed p-4"
          />
          
          <div className="absolute bottom-3 right-3 opacity-20 pointer-events-none group-focus-within:opacity-40 transition-opacity">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
        </div>

        {/* Variables Toolbar */}
        <div className="space-y-2">
          <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Variáveis Disponíveis</Label>
          <div className="flex flex-wrap gap-1.5">
            {variables.map((v) => (
              <button
                key={v.name}
                onClick={() => setTemplate((prev) => prev + v.name)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold bg-muted/10 border border-border rounded-lg text-muted-foreground hover:border-primary/50 hover:text-foreground hover:bg-accent transition-all active:scale-95"
                title={`Inserir ${v.label}`}
              >
                <Plus className="h-2.5 w-2.5" />
                {v.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4 border-t border-border">
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="h-11 px-10 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98] border-none"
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
