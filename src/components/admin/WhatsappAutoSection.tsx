import { friendlyError } from "@/utils/validation";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { registerWhatsappHook, sendTestWhatsapp } from "@/lib/whatsapp.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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
    followups_auto: false,
  });
  const [testPhone, setTestPhone] = useState("");
  const [chave, setChave] = useState("");
  const chaveLimpa = chave.trim().toUpperCase();
  const chaveValida = /^AV-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(chaveLimpa);

  // Chave criada na extensão (Configurações › Envios automáticos). O banco guarda só o hash.
  const salvarChave = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase as any).rpc("wa_ext_chave_definir", { p_chave: chaveLimpa });
      if (error) throw error;
    },
    onSuccess: () => {
      setChave("");
      toast.success("Chave salva! Na extensão, clique em “Já colei, testar”.");
    },
    onError: (e: any) => toast.error(friendlyError(e, "Não foi possível salvar a chave")),
  });

  useEffect(() => {
    if (data)
      setF({
        enabled: data.enabled,
        followups_auto: data.followups_auto,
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
    onError: (e: any) => toast.error(friendlyError(e, "Falha ao salvar")),
  });

  const runTest = useMutation({
    mutationFn: () => test({ data: { phone: testPhone, message: "Teste Auravit: envio automático funcionando ✅" } }),
    onSuccess: (r) =>
      r.ok
        ? toast.success("Teste na fila! Sai pelo WhatsApp Web em alguns segundos.")
        : toast.error(`Não entrou na fila: ${r.error}`),
    onError: (e: any) => toast.error(friendlyError(e, "Falha no teste")),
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

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-muted/40 p-4">
        <div>
          <p className="font-semibold">Lembretes automáticos</p>
          <p className="text-xs text-muted-foreground">
            Todo dia às 10h, os lembretes que vencem são enviados sozinhos e marcados como concluídos.
          </p>
        </div>
        <Switch checked={f.followups_auto} onCheckedChange={(v) => setF({ ...f, followups_auto: v })} />
      </div>
      <p className="text-xs text-muted-foreground">
        Os textos das mensagens automáticas ficam na extensão, em Mensagens › Saem sozinhas, com as variações.
      </p>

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

      <div className="flex flex-col gap-2 rounded-2xl border border-border p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-2">
          <Label htmlFor="chave-extensao">Chave da extensão</Label>
          <Input
            id="chave-extensao"
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            placeholder="AV-XXXX-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase tracking-wider"
          />
          {chaveLimpa && !chaveValida && (
            <p className="text-xs font-semibold text-destructive">
              {chaveLimpa.length > 17
                ? "Esta chave é do formato antigo, comprido. Na extensão, clique em “Criar chave nova” e cole a curta aqui."
                : "A chave tem o formato AV-XXXX-XXXX-XXXX. Confira se copiou inteira."}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Crie na extensão em Configurações › Envios automáticos, copie e cole aqui. Colar uma chave nova desliga a
            anterior.
          </p>
        </div>
        <Button onClick={() => salvarChave.mutate()} disabled={salvarChave.isPending || !chaveValida}>
          {salvarChave.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <KeyRound className="mr-2 h-4 w-4" />
          )}
          Salvar chave
        </Button>
      </div>
    </div>
  );
}
