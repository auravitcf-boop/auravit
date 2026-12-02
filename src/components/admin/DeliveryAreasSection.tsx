import { useMemo, useState } from "react";
import { Bike, Loader2, Plus, Trash2, MapPin, Search, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAlert } from "@/components/ui/AlertProvider";
import { useDeliveryRules, useDeliveryRuleMutations } from "@/hooks/useDb";
import { CollapsibleSection } from "@/components/admin/CollapsibleSection";
import { CarriersSection } from "@/components/admin/CarriersSection";
import { brl } from "@/utils/format";
import type { DeliveryRule } from "@/services/db";

const FIELD = "bg-input border-border text-foreground placeholder:text-muted-foreground/50 focus:bg-input";

const normalize = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

type CityGroup = {
  key: string;
  city: string;
  cityRule: DeliveryRule | null;
  districts: DeliveryRule[];
};

export function DeliveryAreasSection() {
  const { showAlert } = useAlert();
  const { data: rules = [], isLoading } = useDeliveryRules();
  const { upsert: upsertRule, remove: removeRule } = useDeliveryRuleMutations();

  const [city, setCity] = useState("");
  const [fee, setFee] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [districtDraft, setDistrictDraft] = useState<Record<string, { name: string; fee: string }>>({});

  const addCity = async () => {
    const cityName = city.trim();
    const feeValue = Number(String(fee).replace(",", ".")) || 0;

    if (cityName.length < 2) {
      showAlert({ title: "Dados incompletos", description: "Informe o nome da cidade.", type: "warning" });
      return;
    }

    try {
      await upsertRule.mutateAsync({
        city: cityName,
        fee: feeValue,
        isActive: true,
        ruleType: "fixed",
        priority: 0,
      });
      setCity("");
      setFee("");
      showAlert({ title: "Sucesso", description: "Cidade adicionada com sucesso.", type: "success" });
    } catch {
      showAlert({ title: "Erro", description: "Não foi possível adicionar a cidade.", type: "error" });
    }
  };

  const addDistrict = async (group: CityGroup) => {
    const draft = districtDraft[group.key] ?? { name: "", fee: "" };
    const name = draft.name.trim();
    if (name.length < 2) {
      showAlert({ title: "Dados incompletos", description: "Informe o nome do bairro.", type: "warning" });
      return;
    }
    const feeValue = Number(String(draft.fee).replace(",", ".")) || 0;
    try {
      await upsertRule.mutateAsync({
        city: group.city,
        region: name,
        fee: feeValue,
        isActive: true,
        ruleType: "fixed",
        priority: 10,
      });
      setDistrictDraft((prev) => ({ ...prev, [group.key]: { name: "", fee: "" } }));
      showAlert({ title: "Sucesso", description: "Bairro adicionado com sucesso.", type: "success" });
    } catch {
      showAlert({ title: "Erro", description: "Não foi possível adicionar o bairro.", type: "error" });
    }
  };

  const groups: CityGroup[] = useMemo(() => {
    const map = new Map<string, CityGroup>();
    for (const r of rules) {
      const key = normalize(r.city);
      if (!map.has(key)) map.set(key, { key, city: r.city, cityRule: null, districts: [] });
      const g = map.get(key)!;
      if (r.region) g.districts.push(r);
      else g.cityRule = r;
    }
    const list = Array.from(map.values());
    for (const g of list) g.districts.sort((a, b) => (a.region ?? "").localeCompare(b.region ?? ""));
    return list.sort((a, b) => a.city.localeCompare(b.city));
  }, [rules]);

  const term = normalize(searchTerm);
  const filteredGroups = useMemo(() => {
    if (!term) return groups;
    return groups
      .map((g) => {
        const cityMatch = normalize(g.city).includes(term);
        const districts = cityMatch ? g.districts : g.districts.filter((d) => normalize(d.region ?? "").includes(term));
        return cityMatch || districts.length > 0 ? { ...g, districts } : null;
      })
      .filter(Boolean) as CityGroup[];
  }, [groups, term]);

  const isOpen = (key: string) => (term ? true : !!expanded[key]);

  return (
    <CollapsibleSection
      icon={<Bike className="h-5 w-5 text-muted-foreground" />}
      title="Áreas de entrega — Motoboy"
      description="Gerencie as cidades e bairros onde a entrega por motoboy está disponível."
    >
      <div className="space-y-6">
        {/* Formulário de Adição */}
        <div className="grid gap-4 rounded-lg border border-border bg-card p-6">
          <div className="flex items-center gap-2 mb-2">
            <Plus className="h-4 w-4 text-primary" />
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Adicionar Nova Cidade
            </h4>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Cidade</Label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex: Cabo Frio"
                className={FIELD}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Taxa padrão (R$)
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">R$</span>
                <Input
                  type="number"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="0,00"
                  className={`${FIELD} pl-8`}
                />
              </div>
              <p className="text-[9px] text-muted-foreground">
                Usada quando o bairro não estiver cadastrado. Sem taxa, o motoboy atende só os bairros cadastrados.
              </p>
            </div>
            <div className="flex items-end">
              <Button
                onClick={addCity}
                disabled={upsertRule.isPending}
                className="w-full h-10 gap-2 bg-primary hover:bg-primary/90 text-white font-bold rounded-lg shadow-lg shadow-primary/10 transition-all border-none"
              >
                {upsertRule.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Adicionar Cidade
              </Button>
            </div>
          </div>
        </div>

        {/* Lista de Cidades */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Cidades Cadastradas
              </h4>
            </div>
            <div className="relative w-48">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cidade ou bairro..."
                className="h-8 pl-8 text-[10px] bg-input border-border text-foreground"
              />
            </div>
          </div>

          <div className="grid gap-2">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : filteredGroups.length === 0 ? (
              <div className="text-center py-8 rounded-lg border border-dashed border-border text-muted-foreground text-xs">
                Nenhuma cidade cadastrada para entrega por motoboy.
              </div>
            ) : (
              filteredGroups.map((group) => {
                const open = isOpen(group.key);
                const draft = districtDraft[group.key] ?? { name: "", fee: "" };
                return (
                  <div key={group.key} className="rounded-lg border border-border bg-card overflow-hidden">
                    {/* Cabeçalho da cidade */}
                    <div className="flex flex-wrap items-center gap-3 p-4">
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => ({ ...prev, [group.key]: !prev[group.key] }))}
                        className="flex basis-full min-w-0 items-center gap-3 text-left"
                      >
                        <ChevronRight
                          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-foreground break-words">{group.city}</div>
                          <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground mt-0.5">
                            {group.districts.length} {group.districts.length === 1 ? "bairro" : "bairros"}
                            {" · "}
                            {group.cityRule
                              ? group.cityRule.fee > 0
                                ? `Padrão ${brl(group.cityRule.fee)}`
                                : "Só os bairros cadastrados"
                              : "Só os bairros cadastrados"}
                          </div>
                        </div>
                      </button>

                      {group.cityRule && (
                        <div className="flex w-full flex-wrap items-end gap-3 pl-7">
                          <div className="flex items-center gap-2 pr-2 border-r border-border">
                            <Switch
                              checked={group.cityRule.isActive}
                              onCheckedChange={(v) => upsertRule.mutate({ id: group.cityRule!.id, isActive: v })}
                              className="data-[state=checked]:bg-primary scale-75"
                            />
                            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              {group.cityRule.isActive ? "Ativa" : "Inativa"}
                            </span>
                          </div>

                          <div className="space-y-0.5">
                            <span className="block text-[8px] font-bold uppercase tracking-wider text-muted-foreground">
                              Motoboy
                            </span>
                            <div className="relative w-24 sm:w-28">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                                R$
                              </span>
                              <Input
                                type="number"
                                defaultValue={group.cityRule.fee}
                                onBlur={(e) => {
                                  const val = Number(e.target.value);
                                  if (val !== group.cityRule!.fee)
                                    upsertRule.mutate({ id: group.cityRule!.id, fee: val });
                                }}
                                className="h-8 pl-7 pr-2 bg-input border-border text-right text-xs font-bold text-foreground"
                              />
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <span className="block text-[8px] font-bold uppercase tracking-wider text-muted-foreground">
                              Transportadora
                            </span>
                            <div className="relative w-24 sm:w-28">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                                R$
                              </span>
                              <Input
                                type="number"
                                aria-label="Valor transportadora"
                                defaultValue={group.cityRule.carrierFee ?? ""}
                                placeholder="Padrão"
                                onBlur={(e) => {
                                  const raw = e.target.value.trim();
                                  const val = raw === "" ? null : Number(raw.replace(",", "."));
                                  if (val !== (group.cityRule!.carrierFee ?? null))
                                    upsertRule.mutate({ id: group.cityRule!.id, carrierFee: val });
                                }}
                                className="h-8 pl-7 pr-2 bg-input border-border text-right text-xs font-bold text-foreground"
                              />
                            </div>
                          </div>

                          {confirmId === group.cityRule.id ? (
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                onClick={() => {
                                  removeRule.mutate(group.cityRule!.id);
                                  setConfirmId(null);
                                }}
                                className="h-8 bg-rose-500 hover:bg-rose-600 text-white text-[10px] px-2 rounded-md"
                              >
                                Confirmar
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmId(null)}
                                className="h-8 text-muted-foreground hover:text-foreground text-[10px]"
                              >
                                X
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setConfirmId(group.cityRule!.id)}
                              className="h-8 w-8 text-rose-500/50 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bairros */}
                    {open && (
                      <div className="border-t border-border bg-background/40 p-4 space-y-2">
                        {group.districts.length === 0 ? (
                          <p className="text-[11px] text-muted-foreground">
                            {group.cityRule && group.cityRule.fee > 0
                              ? "Nenhum bairro cadastrado: vale a taxa da cidade."
                              : "Sem taxa da cidade e sem bairros: o motoboy não atende aqui."}
                          </p>
                        ) : (
                          group.districts.map((d) => (
                            <div
                              key={d.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2"
                            >
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-semibold text-foreground truncate">{d.region}</div>
                                <div className="text-[9px] uppercase font-bold tracking-wider text-muted-foreground">
                                  {d.fee > 0 ? brl(d.fee) : "Sem taxa"}
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Switch
                                  checked={d.isActive}
                                  onCheckedChange={(v) => upsertRule.mutate({ id: d.id, isActive: v })}
                                  className="data-[state=checked]:bg-primary scale-75"
                                />
                                <div className="relative w-24">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                                    R$
                                  </span>
                                  <Input
                                    type="number"
                                    defaultValue={d.fee}
                                    onBlur={(e) => {
                                      const val = Number(e.target.value);
                                      if (val !== d.fee) upsertRule.mutate({ id: d.id, fee: val });
                                    }}
                                    className="h-8 pl-6 pr-2 bg-input border-border text-right text-xs font-bold text-foreground"
                                  />
                                </div>
                                {confirmId === d.id ? (
                                  <div className="flex items-center gap-1">
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        removeRule.mutate(d.id);
                                        setConfirmId(null);
                                      }}
                                      className="h-8 bg-rose-500 hover:bg-rose-600 text-white text-[10px] px-2 rounded-md"
                                    >
                                      Confirmar
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setConfirmId(null)}
                                      className="h-8 text-muted-foreground hover:text-foreground text-[10px]"
                                    >
                                      X
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setConfirmId(d.id)}
                                    className="h-8 w-8 text-rose-500/50 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))
                        )}

                        {/* Adicionar bairro */}
                        <div className="flex flex-wrap items-end gap-2 pt-2">
                          <div className="flex-1 min-w-[160px] space-y-1">
                            <Label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              Novo bairro
                            </Label>
                            <Input
                              value={draft.name}
                              onChange={(e) =>
                                setDistrictDraft((prev) => ({
                                  ...prev,
                                  [group.key]: { ...draft, name: e.target.value },
                                }))
                              }
                              placeholder="Ex: Centro"
                              className={`${FIELD} h-9 text-xs`}
                            />
                          </div>
                          <div className="w-28 space-y-1">
                            <Label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              Taxa
                            </Label>
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                                R$
                              </span>
                              <Input
                                type="number"
                                value={draft.fee}
                                onChange={(e) =>
                                  setDistrictDraft((prev) => ({
                                    ...prev,
                                    [group.key]: { ...draft, fee: e.target.value },
                                  }))
                                }
                                placeholder="0,00"
                                className={`${FIELD} h-9 pl-6 text-xs`}
                              />
                            </div>
                          </div>
                          <Button
                            onClick={() => addDistrict(group)}
                            disabled={upsertRule.isPending}
                            className="h-9 gap-2 bg-primary hover:bg-primary/90 text-white text-xs font-bold rounded-lg border-none"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Adicionar bairro
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
        <CarriersSection />
      </div>
    </CollapsibleSection>
  );
}
