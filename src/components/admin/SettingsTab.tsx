import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2, Link2, Loader2,
  ShieldCheck, RefreshCw, AlertTriangle,
  Percent, CreditCard, Save, Plus, Trash2, Truck, MessageSquare
} from "lucide-react";
import { MessageTemplateSection } from "@/components/admin/MessageTemplateSection";
import { toast } from "sonner";
import { brl } from "@/utils/format";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";
import { DeliveryAreasSection } from "@/components/admin/DeliveryAreasSection";
import { CollapsibleSection } from "@/components/admin/CollapsibleSection";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getGoogleContactsStatus, testGoogleContacts,
  updateIntegrationSettings,
} from "@/lib/google-contacts.functions";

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
      <div className="grid min-h-[40vh] place-items-center text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Carregando configurações…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="relative overflow-hidden rounded-lg border border-border bg-card p-6 shadow-elegant sm:p-7">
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
    <div className="flex flex-col gap-8 max-w-4xl mx-auto admin-shell">
      <CollapsibleSection
        icon={<Percent className="h-5 w-5 text-muted-foreground" />}
        title="Configuração de Taxas"
        description="Defina as taxas para pagamentos via Cartão."
      >
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4 p-4 rounded-md bg-muted/5 border border-border/50 shadow-sm transition-all hover:border-primary/20">
              <Label className="text-[14px] text-foreground font-medium">Débito</Label>
              <div className="relative w-32">
                <Input
                  type="number" step="0.01"
                  value={fees.feeDebit}
                  onChange={(e) => setFees(f => ({ ...f, feeDebit: Number(e.target.value) }))}
                  className="bg-muted/30 border-border pr-8 text-right text-foreground focus:border-primary rounded-md"


                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">%</span>

              </div>
            </div>
            
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
              <div key={n} className="flex items-center justify-between gap-4 p-4 rounded-md bg-muted/5 border border-border/50 shadow-sm transition-all hover:border-primary/20">
                <Label className="text-[14px] text-foreground font-medium">Crédito {n}x</Label>
                <div className="relative w-32">
                  <Input
                    type="number" step="0.01"
                    value={(fees as any)[`feeCredit${n}x`]}
                    onChange={(e) => setFees(f => ({ ...f, [`feeCredit${n}x`]: Number(e.target.value) }))}
                    className="bg-muted/30 border-border pr-8 text-right text-foreground focus:border-primary rounded-md"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">%</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex justify-end">
            <Button
              className="rounded-lg px-8 h-10 bg-primary hover:bg-primary/90 text-white font-bold shadow-lg transition-all border-none"
              onClick={() => updateFees.mutate(fees, { onSuccess: () => toast.success("Taxas atualizadas com sucesso!") })}
              disabled={updateFees.isPending}
            >
              {updateFees.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Salvar Taxas
            </Button>
          </div>
      </CollapsibleSection>

      <DeliveryAreasSection />

      <CollapsibleSection
        icon={<MessageSquare className="h-5 w-5 text-muted-foreground" />}
        title="Modelo de Mensagens"
        description="Personalize a mensagem automática de finalização de pedido no WhatsApp."
      >
        <MessageTemplateSection
          initialValue={appSettings?.whatsappTemplate || ""}
          onSave={async (val) => {
             await updateFees.mutateAsync({ whatsappTemplate: val });
          }}
          isSaving={updateFees.isPending}
        />
      </CollapsibleSection>


    </div>

  );
}
