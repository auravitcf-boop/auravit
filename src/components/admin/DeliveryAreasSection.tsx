import { useState } from "react";
import { Bike, Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useAlert } from "@/components/ui/AlertProvider";
import { useDeliveryConfigs, useDeliveryConfigMutations } from "@/hooks/useDb";
import type { DeliveryConfig } from "@/services/db";
import { brl, normalizeText } from "@/utils/format";

const CARD =
  "relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:p-7";

const FIELD = "bg-black/20 border-white/10 text-white placeholder:text-white/30";

export function DeliveryAreasSection() {
  const { showAlert } = useAlert();
  const { data: areas = [], isLoading } = useDeliveryConfigs();
  const { upsert, remove } = useDeliveryConfigMutations();

  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");
  const [fee, setFee] = useState("");
  const [isFree, setIsFree] = useState(false);

  const add = async () => {
    const d = district.trim();
    const c = city.trim();
    const u = uf.trim().toUpperCase();
    const value = Number(String(fee).replace(",", ".")) || 0;

    if (d.length < 2 || c.length < 2) {
      showAlert({ title: "Dados incompletos", description: "Informe o bairro e a cidade.", type: "warning" });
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
      (a) => normalizeText(a.districtName) === normalizeText(d) && normalizeText(a.cityName) === normalizeText(c),
    );
    if (duplicated) {
      showAlert({ title: "Área já cadastrada", description: `${d} / ${c} já está na lista.`, type: "warning" });
      return;
    }

    try {
      await upsert.mutateAsync({ districtName: d, cityName: c, state: u, fee: value, isFree, isActive: true });
      setDistrict("");
      setCity("");
      setFee("");
      setIsFree(false);
    } catch {
      showAlert({ title: "Não foi possível salvar", description: "Tente novamente em instantes.", type: "error" });
    }
  };

  const [confirmId, setConfirmId] = useState<string | null>(null);


  return (
    <section className={CARD}>
      <div className="flex items-center gap-3">
        <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
          <Bike className="h-5 w-5 text-white/80" />
        </span>
        <div>
          <h2 className="font-display text-lg leading-tight text-white">Áreas de entrega — Motoboy</h2>
          <p className="text-[13px] text-white/55">
            Bairros atendidos por motoboy e o valor cobrado (ou frete grátis).
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-2 lg:col-span-2">
          <Label className="text-white/70">Bairro</Label>
          <Input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Ex.: Centro" className={FIELD} />
        </div>
        <div className="space-y-2">
          <Label className="text-white/70">Cidade</Label>
          <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex.: Macaé" className={FIELD} />
        </div>
        <div className="space-y-2">
          <Label className="text-white/70">UF</Label>
          <Input value={uf} maxLength={2} onChange={(e) => setUf(e.target.value.toUpperCase())} placeholder="RJ" className={FIELD} />
        </div>
        <div className="space-y-2">
          <Label className="text-white/70">Taxa (R$)</Label>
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
          <span className="text-sm text-white/70">Frete grátis nesta área</span>
        </label>

        <div className="flex items-end sm:col-span-2">
          <Button onClick={add} disabled={upsert.isPending} className="w-full gap-2 gradient-brand">
            {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Adicionar área
          </Button>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {isLoading && <div className="text-sm text-white/40">Carregando áreas...</div>}

        {areas.map((area) => (
          <div
            key={area.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-4"
          >
            <div className="min-w-0">
              <div className="font-display font-medium text-white">{area.districtName}</div>
              <div className="text-xs text-white/50">
                {area.cityName}
                {area.state ? `/${area.state}` : ""}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-2">
                <Label className="text-xs text-white/50">Taxa</Label>
                {area.isFree ? (
                  <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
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
                <span className="text-xs text-white/60">Grátis</span>
              </label>

              <div className="flex items-center gap-2">
                <Switch
                  checked={area.isActive}
                  onCheckedChange={(v) => upsert.mutate({ id: area.id, isActive: v })}
                />
                <span className="text-xs text-white/60">{area.isActive ? "Ativa" : "Inativa"}</span>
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
    </section>
  );
}
