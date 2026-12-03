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
    group: "Pagamentos" | "Entrega" | "WhatsApp" | "Integrações";
    icon: React.ReactNode;
    title: string;
    description: string;
    status: string;
    ok: boolean;
    content: React.ReactNode;
  }[] = [
    {
      id: "fees",
      group: "Pagamentos",
      icon: <Percent className="h-6 w-6" />,
      title: "Taxas do cartão",
      description: "Parcelas de 1x a 12x",
      status: configuredFees ? `${configuredFees} ${configuredFees === 1 ? "parcela" : "parcelas"}` : "Sem taxas",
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
      group: "Pagamentos",
      icon: <QrCode className="h-6 w-6" />,
      title: "Chave Pix",
      description: "QR Code nos pedidos e nas rotas",
      status: hasPix ? "Cadastrada" : "Sem chave",
      ok: hasPix,
      content: <PixSettingsSection />,
    },
    {
      id: "areas",
      group: "Entrega",
      icon: <Bike className="h-6 w-6" />,
      title: "Áreas do motoboy",
      description: "Cidades e bairros atendidos",
      status: activeAreas ? `${activeAreas} ${activeAreas === 1 ? "área" : "áreas"}` : "Nenhuma área",
      ok: activeAreas > 0,
      content: <DeliveryAreasSection />,
    },
    {
      id: "coupons",
      group: "Pagamentos",
      icon: <Ticket className="h-6 w-6" />,
      title: "Cupons de desconto",
      description: "Frete grátis, R$ ou %",
      status: activeCoupons
        ? `${activeCoupons} ${activeCoupons === 1 ? "cupom ativo" : "cupons ativos"}`
        : "Nenhum cupom",
      ok: activeCoupons > 0,
      content: <CouponsSection />,
    },
    {
      id: "messages",
      group: "WhatsApp",
      icon: <MessageSquare className="h-6 w-6" />,
      title: "Modelos de mensagem",
      description: "Finalização, status, rastreio e follow-up",
      status: hasTemplate ? "Personalizado" : "Padrão",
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
      group: "WhatsApp",
      icon: <Send className="h-6 w-6" />,
      title: "Envio automático",
      description: "Liga ou desliga as mensagens automáticas",
      status: wa?.enabled ? "Ligado" : "Desligado",
      ok: !!wa?.enabled,
      content: <WhatsappAutoSection />,
    },
    {
      id: "google-contatos",
      group: "Integrações",
      icon: <Contact className="h-6 w-6" />,
      title: "Google Contatos",
      description: "Um contato por cliente, sem repetidos",
      status: "Ativo",
      ok: true,
      content: <GoogleDuplicatesSection />,
    },
  ];
  const current = blocks.find((b) => b.id === open);

  // Lista agrupada (rodada 9, opção A): grupos, nomes curtos, situação com ponto; cada item abre no painel lateral.
  const GROUPS = ["Pagamentos", "Entrega", "WhatsApp", "Integrações"] as const;
  return (
    <div className="max-w-[760px]">
      {GROUPS.map((g) => {
        const items = blocks.filter((b) => b.group === g);
        if (!items.length) return null;
        return (
          <section key={g} className="mb-5">
            <h2 className="mx-1 mb-2.5 text-base font-extrabold text-foreground">{g}</h2>
            <ul className="divide-y divide-[#222931] overflow-hidden rounded-xl border border-border bg-card">
              {items.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(b.id)}
                    className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-white/[0.025]"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#15304a] text-[#6db5f7] [&>svg]:h-4 [&>svg]:w-4">
                      {b.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">{b.title}</span>
                      <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{b.description}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-muted-foreground">
                      <span
                        className={`h-[7px] w-[7px] rounded-full ${b.ok ? "bg-success" : "bg-muted-foreground/40"}`}
                      />
                      {b.status}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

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
