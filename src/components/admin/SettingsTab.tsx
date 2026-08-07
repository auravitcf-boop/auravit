import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2, Link2, Loader2,
  ShieldCheck, RefreshCw, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getGoogleContactsStatus, testGoogleContacts,
  updateIntegrationSettings,
} from "@/lib/google-contacts.functions";

const CARD =
  "relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:p-7";

export function SettingsTab() {
  const qc = useQueryClient();
  const fetchStatus = useServerFn(getGoogleContactsStatus);
  const testConn = useServerFn(testGoogleContacts);
  const updateSettings = useServerFn(updateIntegrationSettings);
  
  const { data: appSettings } = useAppSettings();
  const { update: updateFees } = useSettingsMutations();

  const [webhookUrl, setWebhookUrl] = useState("");
  const [fees, setFees] = useState({
    feeCredit1x: 0,
    feeCredit2x: 0,
    feeCredit12x: 0,
    feeDebit: 0,
  });

  useEffect(() => {
    if (appSettings) {
      setFees({
        feeCredit1x: appSettings.feeCredit1x,
        feeCredit2x: appSettings.feeCredit2x,
        feeCredit12x: appSettings.feeCredit12x,
        feeDebit: appSettings.feeDebit,
      });
    }
  }, [appSettings]);

  const { data: status, isLoading, error } = useQuery({
    queryKey: ["google-contacts-status"],
    queryFn: async () => {
      const res = await fetchStatus();
      if (res.webhookUrl) setWebhookUrl(res.webhookUrl);
      return res;
    },
    retry: false,
  });


  const invalidate = () => qc.invalidateQueries({ queryKey: ["google-contacts-status"] });

  const mSaveWebhook = useMutation({
    mutationFn: () => updateSettings({ data: { type: "webhook", webhookUrl } }),
    onSuccess: () => { invalidate(); toast.success("Webhook salvo"); },
    onError: (e: any) => toast.error(e?.message ?? "URL inválida ou falha ao salvar"),
  });

  const mTriggerTest = useMutation({
    mutationFn: () => testConn(),
    onSuccess: () => { invalidate(); toast.success("Webhook de teste disparado!"); },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao disparar webhook"),
  });

  if (isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-sm text-white/50">
        <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Carregando configurações…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={CARD}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-300" />
          <div>
            <h2 className="font-display text-lg text-white">Não foi possível carregar</h2>
            <p className="mt-1 text-sm text-white/60">{(error as any)?.message ?? "Erro desconhecido."}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl mx-auto">
      <section className={CARD}>
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
              <Link2 className="h-5 w-5 text-white/80" />
            </span>
            <div>
              <h2 className="font-display text-lg leading-tight text-white">Configuração de Webhook (Zapier/Make)</h2>
              <p className="text-[13px] text-white/55">Envie os dados dos clientes para o Zapier ou qualquer outro serviço.</p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[12.5px] text-white/70">URL do Webhook</Label>
              <Input
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.zapier.com/hooks/catch/..."
                className="bg-black/20 border-white/10"
              />
              <p className="text-[11px] text-white/40 leading-relaxed">
                O Auravit enviará um POST JSON (compatível com Zapier Webhook) com os dados do contato sempre que um novo cliente for cadastrado.
              </p>
            </div>
            
            <div className="grid gap-3 pt-2">
              <Button
                className="w-full rounded-full h-11"
                onClick={() => mSaveWebhook.mutate()}
                disabled={!webhookUrl || mSaveWebhook.isPending}
              >
                {mSaveWebhook.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                Salvar Configuração
              </Button>
              
              <Button
                variant="outline"
                className="w-full rounded-full h-11 border-white/10 text-white/70 hover:bg-white/5"
                onClick={() => mTriggerTest.mutate()}
                disabled={!status?.syncEnabled || mTriggerTest.isPending}
              >
                {mTriggerTest.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Disparar Webhook de Teste
              </Button>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">Status do Sistema</div>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[15px] text-white">
                <CheckCircle2 className={`h-4 w-4 ${status?.syncEnabled ? "text-emerald-400" : "text-white/20"}`} />
                {status?.syncEnabled ? "Sincronização Ativa" : "Sincronização Pausada"}
              </div>
              {status?.lastSyncAt && (
                <span className="text-[11px] text-white/30">
                  Último envio: {new Date(status.lastSyncAt).toLocaleString("pt-BR")}
                </span>
              )}
            </div>
            {status?.lastError && (
              <p className="mt-3 rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-[12px] text-rose-300/80">
                {status.lastError}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
