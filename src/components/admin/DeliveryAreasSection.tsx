import { useState } from "react";
import { Bike, Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useAlert } from "@/components/ui/AlertProvider";
import { useDeliveryConfigs, useDeliveryConfigMutations } from "@/hooks/useDb";
import { CollapsibleSection } from "@/components/admin/CollapsibleSection";
import type { DeliveryConfig } from "@/services/db";
import { brl, normalizeText } from "@/utils/format";

const FIELD = "bg-white/5 border-white/10 text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10";

export function DeliveryAreasSection() {
  const { showAlert } = useAlert();
  const { data: areas = [], isLoading } = useDeliveryConfigs();
  const { upsert, remove } = useDeliveryConfigMutations();

  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");
  const [fee, setFee] = useState("");
  const [isFree, setIsFree] = useState(false);

  const add = async () => {
    const c = city.trim();
    const u = uf.trim().toUpperCase();
    const value = Number(String(fee).replace(",", ".")) || 0;

    if (c.length < 2) {
      showAlert({ title: "Dados incompletos", description: "Informe a cidade.", type: "warning" });
      return;
    }
    if (u.length !== 2) {
      showAlert({ title: "UF inválida", description: "Use a sigla do estado com 2 letras. Ex.: RJ", type: "warning" });
      return;
    }
    if (!isFree && value < 0) {
      showAlert({ title: "Taxa inválida", description: "A taxa não pode ser negativa.", type: "warning" });
      return;
    }
    const duplicated = areas.some(
      (a) => normalizeText(a.cityName) === normalizeText(c) && (a.state || "").toUpperCase() === u,
    );
    if (duplicated) {
      showAlert({ title: "Cidade já cadastrada", description: `${c}/${u} já está na lista.`, type: "warning" });
      return;
    }

    try {
      await upsert.mutateAsync({ cityName: c, state: u, fee: value, isFree, isActive: true });
      setCity("");
      setFee("");
      setIsFree(false);
    } catch {
      showAlert({ title: "Não foi possível salvar", description: "Tente novamente em instantes.", type: "error" });
    }
  };

  const [confirmId, setConfirmId] = useState<string | null>(null);


  return (
    <CollapsibleSection
      icon={<Bike className="h-5 w-5 text-[#f1f3f5]/80" />}
      title="Áreas de entrega — Motoboy"
      description="Cidades atendidas por motoboy e o valor cobrado (ou frete grátis)."
    >
      <div className="grid gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2 lg:col-span-2">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Cidade</Label>
          <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex.: Macaé" className={FIELD} />
        </div>
        <div className="space-y-2">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">UF</Label>
          <Input value={uf} maxLength={2} onChange={(e) => setUf(e.target.value.toUpperCase())} placeholder="RJ" className={FIELD} />
        </div>
        <div className="space-y-2">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa (R$)</Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={isFree ? "" : fee}
            disabled={isFree}
            onChange={(e) => setFee(e.target.value)}
            placeholder={isFree ? "Grátis" : "0,00"}
            className={`${FIELD} disabled:opacity-50`}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 sm:col-span-2 lg:col-span-3">
          <Checkbox checked={isFree} onCheckedChange={(v) => setIsFree(!!v)} />
          <span className="text-sm text-[#f1f3f5]/70">Frete grátis nesta área</span>
        </label>

        <div className="flex items-end sm:col-span-2">
          <Button onClick={add} disabled={upsert.isPending} className="w-full gap-2 bg-[#1683f7] hover:bg-[#1683f7]/90 text-white border-0 shadow-[0_4px_12px_rgba(22,131,247,0.3)]">
            {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Adicionar área
          </Button>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {isLoading && <div className="text-sm text-[#f1f3f5]/40">Carregando áreas...</div>}

        {areas.map((area) => (
          <div
            key={area.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-4"
          >
            <div className="min-w-0">
              <div className="font-bold text-[#f1f3f5]">{area.cityName}</div>
              <div className="text-[10px] uppercase font-bold tracking-wider text-[#8b9198]">{area.state || "—"}</div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-2">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa</Label>
                {area.isFree ? (
                  <span className="rounded-full border border-[#19c987]/25 bg-[#19c987]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#19c987]">
                    Grátis
                  </span>
                ) : (
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    defaultValue={area.fee}
                    onBlur={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      if (v !== area.fee) upsert.mutate({ id: area.id, fee: v, isFree: false });
                    }}
                    className={`h-9 w-28 ${FIELD} tabular-nums`}
                  />
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={area.isFree}
                  onCheckedChange={(v) => upsert.mutate({ id: area.id, isFree: !!v, fee: v ? 0 : area.fee })}
                />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Grátis</span>
              </label>

              <div className="flex items-center gap-2">
                <Switch
                  checked={area.isActive}
                  onCheckedChange={(v) => upsert.mutate({ id: area.id, isActive: v })}
                />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">{area.isActive ? "Ativa" : "Inativa"}</span>
              </div>

              <div className="w-24 text-right font-display font-bold tabular-nums text-brand">
                {area.isFree ? "Grátis" : brl(area.fee)}
              </div>

              {confirmId === area.id ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => { remove.mutate(area.id); setConfirmId(null); }}
                    className="h-8 bg-rose-500 text-white hover:bg-rose-600"
                  >
                    Remover
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)} className="h-8 text-white/60">
                    Cancelar
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setConfirmId(area.id)}
                  className="h-8 w-8 text-rose-400 hover:bg-rose-400/10 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ))}

        {!isLoading && areas.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center">
            <p className="text-sm text-white/50">Nenhuma área cadastrada.</p>
            <p className="mt-1 text-xs text-white/35">
              Sem áreas ativas, o checkout mostra apenas o envio padrão.
            </p>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}
