import { useState, useEffect } from "react";
import { Loader2, Percent, Save, MessageSquare, QrCode, Bike, ChevronRight, Ticket } from "lucide-react";
import { MessageTemplateSection } from "@/components/admin/MessageTemplateSection";
import { AutoMessagesSection } from "@/components/admin/AutoMessagesSection";
import { toast } from "sonner";
import { useAppSettings, useSettingsMutations, useDeliveryRules, useCoupons } from "@/hooks/useDb";
import { DeliveryAreasSection } from "@/components/admin/DeliveryAreasSection";
import { CouponsSection } from "@/components/admin/CouponsSection";
import { BareSectionContext } from "@/components/admin/CollapsibleSection";
import { PixSettingsSection } from "@/components/admin/PixSettingsSection";
import { WhatsappAutoSection, useWhatsappSettings } from "@/components/admin/WhatsappAutoSection";
import { Send, Contact } from "lucide-react";
import { GoogleDuplicatesSection } from "@/components/admin/GoogleDuplicatesSection";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettingsTab() {
  const { data: appSettings } = useAppSettings();
  const { update: updateFees } = useSettingsMutations();
  const { data: rules = [] } = useDeliveryRules();
  const { data: coupons = [] } = useCoupons();
  const [open, setOpen] = useState<string | null>(null);
  const { data: wa } = useWhatsappSettings();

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

  const configuredFees = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(
    (n) => Number((appSettings as any)?.[`feeCredit${n}x`]) > 0,
  ).length;
  const activeAreas = rules.filter((r: any) => r.isActive ?? r.is_active ?? true).length;
  const activeCoupons = coupons.filter((c) => c.active).length;
  const hasPix = !!appSettings?.pixKey?.trim();
  const hasTemplate = !!appSettings?.whatsappTemplate?.trim();

  const blocks: {
    id: string;
    icon: React.ReactNode;
    title: string;
    description: string;
    status: string;
    ok: boolean;
    content: React.ReactNode;
  }[] = [
    {
      id: "fees",
      icon: <Percent className="h-6 w-6" />,
      title: "Configuração de Taxas",
      description: "Defina as taxas para pagamentos via cartão.",
      status: configuredFees ? `${configuredFees} parcelas configuradas` : "Nenhuma taxa configurada",
      ok: configuredFees > 0,
      content: (
        <>
          <div className="grid gap-x-10 sm:grid-cols-2">
            {[
              [1, 2, 3, 4, 5, 6],
              [7, 8, 9, 10, 11, 12],
            ].map((col, ci) => (
              <div key={ci} className="divide-y divide-border/60">
                {col.map((n) => (
                  <div key={n} className="flex items-center justify-between gap-4 py-2.5">
                    <Label htmlFor={`fee-${n}`} className="w-12 shrink-0 text-sm font-semibold">
                      {n}x
                    </Label>
                    <div className="relative w-full max-w-[220px]">
                      <Input
                        id={`fee-${n}`}
                        type="number"
                        step="0.01"
                        inputMode="decimal"
                        value={(fees as any)[`feeCredit${n}x`]}
                        onChange={(e) => setFees((f) => ({ ...f, [`feeCredit${n}x`]: Number(e.target.value) }))}
                        className="h-11 rounded-lg pr-9 text-base"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                        %
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="-mx-6 mt-6 flex flex-col-reverse gap-2 border-t border-border/60 px-6 pt-5 sm:flex-row sm:justify-end">
            <Button variant="outline" className="h-11 rounded-lg px-6" onClick={() => setOpen(null)}>
              Cancelar
            </Button>
            <Button
              className="h-11 rounded-lg px-8 font-bold"
              onClick={() =>
                updateFees.mutate(fees, { onSuccess: () => toast.success("Taxas atualizadas com sucesso!") })
              }
              disabled={updateFees.isPending}
            >
              {updateFees.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Salvar taxas
            </Button>
          </div>
        </>
      ),
    },
    {
      id: "pix",
      icon: <QrCode className="h-6 w-6" />,
      title: "Chave Pix",
      description: "Usada para gerar o QR Code Pix com o valor da entrega em Rotas.",
      status: hasPix ? "Chave cadastrada" : "Sem chave",
      ok: hasPix,
      content: <PixSettingsSection />,
    },
    {
      id: "areas",
      icon: <Bike className="h-6 w-6" />,
      title: "Áreas de entrega — Motoboy",
      description: "Gerencie as cidades e bairros atendidos pelo motoboy.",
      status: activeAreas ? `${activeAreas} ${activeAreas === 1 ? "área ativa" : "áreas ativas"}` : "Nenhuma área",
      ok: activeAreas > 0,
      content: <DeliveryAreasSection />,
    },
    {
      id: "coupons",
      icon: <Ticket className="h-6 w-6" />,
      title: "Cupons de desconto",
      description: "Crie cupons de frete grátis, desconto em R$ ou porcentagem.",
      status: activeCoupons
        ? `${activeCoupons} ${activeCoupons === 1 ? "cupom ativo" : "cupons ativos"}`
        : "Nenhum cupom",
      ok: activeCoupons > 0,
      content: <CouponsSection />,
    },
    {
      id: "messages",
      icon: <MessageSquare className="h-6 w-6" />,
      title: "Modelo de Mensagens",
      description: "Todas as mensagens do WhatsApp: finalização, status, rastreio e follow-up.",
      status: hasTemplate ? "Modelo personalizado" : "Modelo padrão",
      ok: hasTemplate,
      content: (
        <div className="grid gap-6">
        <MessageTemplateSection
          initialValue={appSettings?.whatsappTemplate || ""}
          onSave={async (val) => {
            await updateFees.mutateAsync({ whatsappTemplate: val });
          }}
          isSaving={updateFees.isPending}
          onCancel={() => setOpen(null)}
        />
        <AutoMessagesSection />
        </div>
      ),
    },
    {
      id: "wa-auto",
      icon: <Send className="h-6 w-6" />,
      title: "WhatsApp automático",
      description: "Liga ou desliga o envio automático das mensagens.",
      status: wa?.enabled ? "Ligado" : "Desligado (manual)",
      ok: !!wa?.enabled,
      content: <WhatsappAutoSection />,
    },
    {
      id: "google-contatos",
      icon: <Contact className="h-6 w-6" />,
      title: "Google Contatos",
      description: "Procura contatos repetidos no Google e apaga os extras.",
      status: "Um contato por cliente",
      ok: true,
      content: <GoogleDuplicatesSection />,
    },
  ];
  const current = blocks.find((b) => b.id === open);

  // Lista de ajustes (layout A, escolhido em 21/11/2026): uma linha por ajuste, painel lateral para editar.
  return (
    <div className="mx-auto max-w-3xl">
      <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border bg-card">
        {blocks.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              onClick={() => setOpen(b.id)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-secondary/40"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary [&>svg]:h-5 [&>svg]:w-5">
                {b.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-foreground">{b.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{b.description}</span>
              </span>
              <span className="hidden items-center gap-2 whitespace-nowrap text-sm text-muted-foreground sm:flex">
                <span className={`h-2 w-2 rounded-full ${b.ok ? "bg-success" : "bg-muted-foreground/50"}`} />
                {b.status}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>

      <Sheet open={!!current} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent
          side="right"
          className={`admin-shell-content w-full overflow-y-auto sm:max-w-xl ${current?.id === "messages" ? "lg:max-w-3xl" : ""}`}
        >
          <SheetHeader className="mb-4 text-left">
            <SheetTitle>{current?.title}</SheetTitle>
            <SheetDescription>{current?.description}</SheetDescription>
          </SheetHeader>
          <BareSectionContext.Provider value={true}>{current?.content}</BareSectionContext.Provider>
        </SheetContent>
      </Sheet>
    </div>
  );
}
