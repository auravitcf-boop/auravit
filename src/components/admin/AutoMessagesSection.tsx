import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useWhatsappSettings } from "@/components/admin/WhatsappAutoSection";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const FIELDS = [
  { k: "msg_confirmed", label: "Pedido confirmado", vars: "{nome}, {codigo}, {total}, {link_rastreio}" },
  { k: "msg_delivering", label: "Saiu para entrega (motoboy)", vars: "{nome}, {codigo}, {total}, {link_rastreio}" },
  { k: "msg_delivered", label: "Entregue", vars: "{nome}, {codigo}, {total}, {link_rastreio}" },
  { k: "msg_dispatched", label: "Despachado (transportadora)", vars: "{nome}, {codigo}, {total}, {link_rastreio}" },
  { k: "msg_tracking", label: "Novidade do rastreio", vars: "{codigo}, {novidade}, {local}, {cidade}, {link_rastreio}" },
  { k: "msg_followup", label: "Follow-up", vars: "{primeiro_nome}, {nome}, {itens}, {nota}" },
] as const;
type Key = (typeof FIELDS)[number]["k"];

/** Textos das mensagens automáticas enviadas pela API (status, rastreio, follow-up). */
export function AutoMessagesSection() {
  const qc = useQueryClient();
  const { data } = useWhatsappSettings();
  const [f, setF] = useState<Record<Key, string>>({} as Record<Key, string>);
  useEffect(() => {
    if (data) setF(Object.fromEntries(FIELDS.map(({ k }) => [k, (data as any)[k] ?? ""])) as Record<Key, string>);
  }, [data]);
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("whatsapp_settings")
        .update({ ...f, updated_at: new Date().toISOString() })
        .eq("id", 1);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["whatsapp_settings"] });
      toast.success("Mensagens automáticas salvas!");
    },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao salvar"),
  });
  return (
    <div className="grid gap-4 border-t border-border/60 pt-6">
      <div>
        <p className="font-semibold">Mensagens automáticas</p>
        <p className="text-xs text-muted-foreground">
          Enviadas sozinhas pelo WhatsApp quando o envio automático está ligado. Modelos do menu do pedido marcados
          com um status substituem estes textos.
        </p>
      </div>
      {FIELDS.map(({ k, label, vars }) => (
        <div key={k} className="space-y-1.5">
          <Label>{label}</Label>
          <Textarea rows={3} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          <p className="text-[11px] text-muted-foreground">Variáveis: {vars}</p>
        </div>
      ))}
      <div className="flex justify-end">
        <Button onClick={() => save.mutate()} disabled={save.isPending || !data}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Salvar mensagens
        </Button>
      </div>
    </div>
  );
}
