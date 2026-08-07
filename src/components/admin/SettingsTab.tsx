import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2, Link2, Loader2,
  ShieldCheck, RefreshCw, AlertTriangle,
  Percent, CreditCard, Save
} from "lucide-react";
import { toast } from "sonner";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";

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
    <div className="flex flex-col gap-8 max-w-4xl mx-auto">
      <section className={CARD}>
        <div className="pointer-events-none absolute -left-16 -top-20 h-52 w-52 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
              <Percent className="h-5 w-5 text-white/80" />
            </span>
            <div>
              <h2 className="font-display text-lg leading-tight text-white">Configuração de Taxas</h2>
              <p className="text-[13px] text-white/55">Defina as taxas para pagamentos via Cartão.</p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label className="text-[12px] text-white/50 uppercase tracking-wider">Débito (%)</Label>
              <div className="relative">
                <Input
                  type="number" step="0.01"
                  value={fees.feeDebit}
                  onChange={(e) => setFees(f => ({ ...f, feeDebit: Number(e.target.value) }))}
                  className="bg-black/20 border-white/10 pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/30">%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[12px] text-white/50 uppercase tracking-wider">Crédito 1x (%)</Label>
              <div className="relative">
                <Input
                  type="number" step="0.01"
                  value={fees.feeCredit1x}
                  onChange={(e) => setFees(f => ({ ...f, feeCredit1x: Number(e.target.value) }))}
                  className="bg-black/20 border-white/10 pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/30">%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[12px] text-white/50 uppercase tracking-wider">Crédito 2x (%)</Label>
              <div className="relative">
                <Input
                  type="number" step="0.01"
                  value={fees.feeCredit2x}
                  onChange={(e) => setFees(f => ({ ...f, feeCredit2x: Number(e.target.value) }))}
                  className="bg-black/20 border-white/10 pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/30">%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[12px] text-white/50 uppercase tracking-wider">Crédito até 12x (%)</Label>
              <div className="relative">
                <Input
                  type="number" step="0.01"
                  value={fees.feeCredit12x}
                  onChange={(e) => setFees(f => ({ ...f, feeCredit12x: Number(e.target.value) }))}
                  className="bg-black/20 border-white/10 pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/30">%</span>
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-end">
            <Button
              className="rounded-full px-8 h-10 gradient-brand"
              onClick={() => updateFees.mutate(fees, { onSuccess: () => toast.success("Taxas atualizadas com sucesso!") })}
              disabled={updateFees.isPending}
            >
              {updateFees.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Salvar Taxas
            </Button>
          </div>
        </div>
      </section>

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
        </div>
      </section>
    </div>
  );
}
