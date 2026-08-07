import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2, Link2, Loader2,
  ShieldCheck, RefreshCw, AlertTriangle,
  Percent, CreditCard, Save, Plus, Trash2, Truck
} from "lucide-react";
import { toast } from "sonner";
import { brl } from "@/utils/format";
import { useAppSettings, useSettingsMutations, useDeliveryConfigs, useDeliveryConfigMutations } from "@/hooks/useDb";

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
  const { data: deliveryConfigs = [] } = useDeliveryConfigs();
  const { upsert: upsertDelivery, remove: removeDelivery } = useDeliveryConfigMutations();

  const [newDistrict, setNewDistrict] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newFee, setNewFee] = useState("");

  const handleAddDelivery = async () => {
    if (!newDistrict || !newCity) return;
    try {
      await upsertDelivery.mutateAsync({
        districtName: newDistrict,
        cityName: newCity,
        fee: Number(newFee) || 0,
        isActive: true
      });
      setNewDistrict("");
      setNewCity("");
      setNewFee("");
      toast.success("Região adicionada");
    } catch (err) {
      toast.error("Erro ao adicionar região");
    }
  };

  const [webhookUrl, setWebhookUrl] = useState("");
  const [fees, setFees] = useState({
    feeCredit1x: 0,
    feeCredit2x: 0,
    feeCredit3x: 0,
    feeCredit4x: 0,
    feeCredit5x: 0,
    feeCredit6x: 0,
    feeCredit7x: 0,
    feeCredit8x: 0,
    feeCredit9x: 0,
    feeCredit10x: 0,
    feeCredit11x: 0,
    feeCredit12x: 0,
    feeDebit: 0,
  });

  useEffect(() => {
    if (appSettings) {
      setFees({
        feeCredit1x: appSettings.feeCredit1x,
        feeCredit2x: appSettings.feeCredit2x,
        feeCredit3x: appSettings.feeCredit3x,
        feeCredit4x: appSettings.feeCredit4x,
        feeCredit5x: appSettings.feeCredit5x,
        feeCredit6x: appSettings.feeCredit6x,
        feeCredit7x: appSettings.feeCredit7x,
        feeCredit8x: appSettings.feeCredit8x,
        feeCredit9x: appSettings.feeCredit9x,
        feeCredit10x: appSettings.feeCredit10x,
        feeCredit11x: appSettings.feeCredit11x,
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

          <div className="mt-8 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
              <Label className="text-[14px] text-white/80 font-medium">Débito</Label>
              <div className="relative w-32">
                <Input
                  type="number" step="0.01"
                  value={fees.feeDebit}
                  onChange={(e) => setFees(f => ({ ...f, feeDebit: Number(e.target.value) }))}
                  className="bg-black/20 border-white/10 pr-8 text-right"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-white/30">%</span>
              </div>
            </div>
            
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
              <div key={n} className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                <Label className="text-[14px] text-white/80 font-medium">Crédito {n}x</Label>
                <div className="relative w-32">
                  <Input
                    type="number" step="0.01"
                    value={(fees as any)[`feeCredit${n}x`]}
                    onChange={(e) => setFees(f => ({ ...f, [`feeCredit${n}x`]: Number(e.target.value) }))}
                    className="bg-black/20 border-white/10 pr-8 text-right"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-white/30">%</span>
                </div>
              </div>
            ))}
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
        <div className="flex items-center gap-3">
          <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
            <Truck className="h-5 w-5 text-white/80" />
          </span>
          <div>
            <h2 className="font-display text-lg leading-tight text-white">Taxas de Entrega por Bairro (Motoboy)</h2>
            <p className="text-[13px] text-white/55">Configurações de frete localizado.</p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 p-5 rounded-2xl bg-white/[0.02] border border-white/5 sm:grid-cols-4">
          <div className="space-y-2">
            <Label className="text-white/70">Bairro</Label>
            <Input
              placeholder="Ex: Centro"
              value={newDistrict}
              onChange={(e) => setNewDistrict(e.target.value)}
              className="bg-black/20 border-white/10"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-white/70">Cidade</Label>
            <Input
              placeholder="Ex: São Paulo"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              className="bg-black/20 border-white/10"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-white/70">Taxa (R$)</Label>
            <Input
              type="number"
              placeholder="0.00"
              value={newFee}
              onChange={(e) => setNewFee(e.target.value)}
              className="bg-black/20 border-white/10"
            />
          </div>
          <div className="flex items-end">
            <Button 
              onClick={handleAddDelivery}
              className="w-full gap-2 gradient-brand"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </Button>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {deliveryConfigs.map((config) => (
            <div 
              key={config.id}
              className="flex items-center justify-between rounded-2xl border border-white/5 bg-white/[0.02] p-4"
            >
              <div>
                <div className="font-display font-medium text-white">{config.districtName}</div>
                <div className="text-xs text-white/50">{config.cityName}</div>
              </div>
              <div className="flex items-center gap-6">
                <div className="font-display font-bold text-brand">{brl(config.fee)}</div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeDelivery.mutate(config.id)}
                  className="h-8 w-8 text-rose-400 hover:bg-rose-400/10 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}

          {deliveryConfigs.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center">
              <p className="text-sm text-white/40">Nenhuma região configurada.</p>
            </div>
          )}
        </div>
      </section>
    </div>

  );
}
