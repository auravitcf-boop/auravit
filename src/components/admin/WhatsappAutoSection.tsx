import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getWhatsappKeyStatus, registerWhatsappHook, sendTestWhatsapp } from "@/lib/whatsapp.functions";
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
  const keyStatus = useServerFn(getWhatsappKeyStatus);
  const register = useServerFn(registerWhatsappHook);
  const test = useServerFn(sendTestWhatsapp);
  const { data: key } = useQuery({ queryKey: ["wa-key"], queryFn: () => keyStatus() });
  const [f, setF] = useState({ enabled: false, endpoint: "", auth_header: "", auth_prefix: "", body_template: "", msg_confirmed: "", msg_delivering: "", msg_delivered: "", msg_dispatched: "", followups_auto: false, msg_followup: "" });
  const [testPhone, setTestPhone] = useState("");

  useEffect(() => {
    if (data) setF({ enabled: data.enabled, endpoint: data.endpoint, auth_header: data.auth_header, auth_prefix: data.auth_prefix, body_template: data.body_template, msg_confirmed: data.msg_confirmed, msg_delivering: data.msg_delivering, msg_delivered: data.msg_delivered, msg_dispatched: data.msg_dispatched, followups_auto: data.followups_auto, msg_followup: data.msg_followup });
  }, [data]);

  const save = useMutation({
    mutationFn: async (next: typeof f) => {
      if (next.enabled && !/^https:\/\//.test(next.endpoint)) throw new Error("Informe o endereço da API (https://...)");
      try { JSON.parse(next.body_template.replace(/\{phone\}|\{message\}/g, "x")); } catch { throw new Error("Formato do envio inválido"); }
      const { error } = await supabase.from("whatsapp_settings").update({ ...next, updated_at: new Date().toISOString() }).eq("id", 1);
      if (error) throw error;
      await register();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast.success("WhatsApp automático salvo!"); },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao salvar"),
  });

  const runTest = useMutation({
    mutationFn: () => test({ data: { phone: testPhone, message: "Teste Auravit: envio automático funcionando ✅" } }),
    onSuccess: (r) => (r.ok ? toast.success("Mensagem de teste enviada!") : toast.error(`A API não respondeu bem: ${r.error}`)),
    onError: (e: any) => toast.error(e?.message ?? "Falha no teste"),
  });

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-muted/40 p-4">
        <div>
          <p className="font-semibold">{f.enabled ? "Ligado — mensagens saem sozinhas" : "Desligado — envio manual, como hoje"}</p>
          <p className="text-xs text-muted-foreground">Se a API falhar, nada trava: o pedido segue e você envia pelo botão manual.</p>
        </div>
        <Switch checked={f.enabled} onCheckedChange={(v) => { const n = { ...f, enabled: v }; setF(n); save.mutate(n); }} />
      </div>

      <div className="space-y-2">
        <Label>Endereço da API da extensão</Label>
        <Input value={f.endpoint} onChange={(e) => setF({ ...f, endpoint: e.target.value })} placeholder="https://api-whatsapp.wascript.com.br/api/enviar-texto/{token}" />
        <p className="text-xs text-muted-foreground">Deixe {"{token}"} no endereço: a chave é colocada ali automaticamente.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Nome do cabeçalho da chave</Label>
          <Input value={f.auth_header} onChange={(e) => setF({ ...f, auth_header: e.target.value })} placeholder="Authorization" />
        </div>
        <div className="space-y-2">
          <Label>Prefixo da chave</Label>
          <Input value={f.auth_prefix} onChange={(e) => setF({ ...f, auth_prefix: e.target.value })} placeholder="Bearer " />
        </div>
      </div>
      <p className={`text-xs ${key?.hasKey ? "text-muted-foreground" : "text-destructive"}`}>
        {key?.hasKey ? "Chave da API guardada com segurança." : "Chave da API ainda não cadastrada."}
      </p>
      <div className="space-y-2">
        <Label>Formato do envio</Label>
        <Textarea rows={2} className="font-mono text-xs" value={f.body_template} onChange={(e) => setF({ ...f, body_template: e.target.value })} />
        <p className="text-xs text-muted-foreground">Use {"{phone}"} e {"{message}"} onde a extensão espera o número e o texto.</p>
      </div>

      {([["msg_confirmed", "Pedido confirmado"], ["msg_delivering", "Saiu para entrega"], ["msg_delivered", "Entregue"], ["msg_dispatched", "Despachado (transportadora)"]] as const).map(([k, label]) => (
        <div key={k} className="space-y-2">
          <Label>{label}</Label>
          <Textarea rows={2} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        </div>
      ))}
      <p className="-mt-3 text-xs text-muted-foreground">Variáveis: {"{nome}"}, {"{codigo}"}, {"{total}"}. Modelos do menu do pedido marcados com um status substituem estes textos.</p>

      <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold">Follow-ups automáticos</p>
            <p className="text-xs text-muted-foreground">Todo dia às 10h, os follow-ups que vencem são enviados sozinhos e marcados como concluídos.</p>
          </div>
          <Switch checked={f.followups_auto} onCheckedChange={(v) => setF({ ...f, followups_auto: v })} />
        </div>
        <Textarea rows={3} value={f.msg_followup} onChange={(e) => setF({ ...f, msg_followup: e.target.value })} />
        <p className="text-xs text-muted-foreground">Variáveis: {"{primeiro_nome}"}, {"{nome}"}, {"{itens}"}, {"{nota}"}.</p>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => save.mutate(f)} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Salvar
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-border p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-2">
          <Label>Enviar teste para</Label>
          <Input value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="(21) 99999-9999" inputMode="tel" />
        </div>
        <Button variant="outline" onClick={() => runTest.mutate()} disabled={runTest.isPending || testPhone.replace(/\D/g, "").length < 10}>
          {runTest.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Enviar teste
        </Button>
      </div>
    </div>
  );
}
