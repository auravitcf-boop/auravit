import { useState, useEffect, useRef, Fragment } from "react";
import { Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface MessageTemplateSectionProps {
  initialValue: string;
  onSave: (value: string) => Promise<void>;
  isSaving: boolean;
  onCancel?: () => void;
}

const MAX = 2000;

const variables = [
  { name: "{numero_do_pedido}", label: "Nº do pedido", sample: "#AV876C6B" },
  { name: "{lista_de_itens}", label: "Itens", sample: "2x Produto exemplo (Caixa) - R$ 900,00\n1x Produto exemplo (Ampola) - R$ 90,00" },
  { name: "{subtotal}", label: "Subtotal", sample: "990,00" },
  { name: "{frete}", label: "Frete", sample: "15,00" },
  { name: "{total}", label: "Total", sample: "1.005,00" },
  { name: "{forma_de_pagamento}", label: "Pagamento", sample: "Cartão de crédito" },
  { name: "{parcelas}", label: "Parcelas", sample: "5x de R$ 218,55" },
  { name: "{valor_parcela}", label: "Valor da parcela", sample: "218,55" },
  { name: "{taxa_cartao}", label: "Taxa do cartão", sample: "87,75" },
];

function fill(t: string) {
  return variables.reduce((acc, v) => acc.split(v.name).join(v.sample), t);
}

/** Renders WhatsApp-style *bold* segments. */
function WhatsText({ text }: { text: string }) {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\*[^*\n]+\*$/.test(p) ? <strong key={i}>{p.slice(1, -1)}</strong> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

export function MessageTemplateSection({ initialValue, onSave, isSaving, onCancel }: MessageTemplateSectionProps) {
  const [template, setTemplate] = useState(initialValue);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setTemplate(initialValue);
  }, [initialValue]);

  const handleSave = async () => {
    try {
      await onSave(template);
      toast.success("Modelo de mensagem salvo com sucesso!");
    } catch {
      toast.error("Erro ao salvar o modelo de mensagem.");
    }
  };

  const insert = (name: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? template.length;
    const end = el?.selectionEnd ?? template.length;
    const next = (template.slice(0, start) + name + template.slice(end)).slice(0, MAX);
    setTemplate(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + name.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="wa-template" className="text-sm font-semibold">Mensagem</Label>
            <Textarea
              id="wa-template"
              ref={ref}
              value={template}
              maxLength={MAX}
              onChange={(e) => setTemplate(e.target.value)}
              placeholder="Quero finalizar meu pedido! {numero_do_pedido}"
              className="min-h-[260px] resize-y rounded-xl p-4 text-sm leading-relaxed"
            />
            <p className="text-right text-xs text-muted-foreground">{template.length}/{MAX}</p>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Variáveis disponíveis</Label>
            <div className="flex flex-wrap gap-2">
              {variables.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  onClick={() => insert(v.name)}
                  title={`Inserir ${v.label}`}
                  className="rounded-lg border border-border bg-muted/20 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10"
                >
                  {v.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-2">
          <Label className="text-sm font-semibold">Prévia</Label>
          <div className="min-h-[260px] rounded-xl border border-border bg-muted/20 p-4">
            {template.trim() ? (
              <div className="ml-auto w-fit max-w-[90%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-primary/20 px-4 py-3 text-sm leading-relaxed text-foreground">
                <WhatsText text={fill(template)} />
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">Escreva a mensagem para ver a prévia.</p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Valores de exemplo. No pedido real entram os dados do cliente.</p>
        </div>
      </div>

      <div className="-mx-6 flex flex-col-reverse gap-2 border-t border-border/60 px-6 pt-5 sm:flex-row sm:justify-end">
        {onCancel && <Button variant="outline" className="h-11 rounded-lg px-6" onClick={onCancel}>Cancelar</Button>}
        <Button onClick={handleSave} disabled={isSaving} className="h-11 rounded-lg px-8 font-bold">
          {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Salvar modelo
        </Button>
      </div>
    </div>
  );
}
