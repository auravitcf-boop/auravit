import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { registerWhatsappHook, sendTestWhatsapp } from "@/lib/whatsapp.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const KEY = ["whatsapp_settings"];

export function useWhatsappSettings() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_settings").select("*").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

export function WhatsappAutoSection() {
  const qc = useQueryClient();
  const { data } = useWhatsappSettings();
  const register = useServerFn(registerWhatsappHook);
  const test = useServerFn(sendTestWhatsapp);
  const [f, setF] = useState({
    enabled: false,
    msg_confirmed: "",
    msg_delivering: "",
    msg_delivered: "",
    msg_dispatched: "",
    followups_auto: false,
    msg_followup: "",
  });
  const [testPhone, setTestPhone] = useState("");

  useEffect(() => {
    if (data)
      setF({
        enabled: data.enabled,
        msg_confirmed: data.msg_confirmed,
        msg_delivering: data.msg_delivering,
        msg_delivered: data.msg_delivered,
        msg_dispatched: data.msg_dispatched,
        followups_auto: data.followups_auto,
        msg_followup: data.msg_followup,
      });
  }, [data]);

  const save = useMutation({
    mutationFn: async (next: typeof f) => {
      const { error } = await supabase
        .from("whatsapp_settings")
        .update({ ...next, updated_at: new Date().toISOString() })
        .eq("id", 1);
      if (error) throw error;
      await register();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      toast.success("WhatsApp automático salvo!");
    },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao salvar"),
  });

  const runTest = useMutation({
    mutationFn: () => test({ data: { phone: testPhone, message: "Teste Auravit: envio automático funcionando ✅" } }),
    onSuccess: (r) =>
      r.ok
        ? toast.success("Teste na fila! Sai pelo WhatsApp Web em alguns segundos.")
        : toast.error(`Não entrou na fila: ${r.error}`),
    onError: (e: any) => toast.error(e?.message ?? "Falha no teste"),
  });

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-muted/40 p-4">
        <div>
          <p className="font-semibold">
            {f.enabled ? "Ligado — mensagens saem sozinhas" : "Desligado — envio manual, como hoje"}
          </p>
          <p className="text-xs text-muted-foreground">
            Sai pela extensão Auravit no WhatsApp Web. Com o Chrome fechado, as mensagens esperam na fila e saem quando
            você abrir.
          </p>
        </div>
        <Switch
          checked={f.enabled}
          onCheckedChange={(v) => {
            const n = { ...f, enabled: v };
            setF(n);
            save.mutate(n);
          }}
        />
      </div>

      {(
        [
          ["msg_confirmed", "Pedido confirmado"],
          ["msg_delivering", "Motoboy"],
          ["msg_delivered", "Entregue"],
          ["msg_dispatched", "Transportadora"],
        ] as const
      ).map(([k, label]) => (
        <div key={k} className="space-y-2">
          <Label>{label}</Label>
          <Textarea rows={2} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        </div>
      ))}
      <p className="-mt-3 text-xs text-muted-foreground">
        Variáveis: {"{nome}"}, {"{codigo}"}, {"{total}"}, {"{link_rastreio}"} (link do rastreio com o código do pedido).
        Modelos do menu do pedido marcados com um status substituem estes textos.
      </p>

      <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold">Follow-ups automáticos</p>
            <p className="text-xs text-muted-foreground">
              Todo dia às 10h, os follow-ups que vencem são enviados sozinhos e marcados como concluídos.
            </p>
          </div>
          <Switch checked={f.followups_auto} onCheckedChange={(v) => setF({ ...f, followups_auto: v })} />
        </div>
        <Textarea rows={3} value={f.msg_followup} onChange={(e) => setF({ ...f, msg_followup: e.target.value })} />
        <p className="text-xs text-muted-foreground">
          Variáveis: {"{primeiro_nome}"}, {"{nome}"}, {"{itens}"}, {"{nota}"}.
        </p>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => save.mutate(f)} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Salvar
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-border p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-2">
          <Label>Enviar teste para</Label>
          <Input
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="(21) 99999-9999"
            inputMode="tel"
          />
        </div>
        <Button
          variant="outline"
          onClick={() => runTest.mutate()}
          disabled={runTest.isPending || testPhone.replace(/\D/g, "").length < 10}
        >
          {runTest.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
          Enviar teste
        </Button>
      </div>
    </div>
  );
}
