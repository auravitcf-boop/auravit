import { useState, useEffect } from "react";
import { Bike, Loader2, Plus, Trash2, MapPin, Save, Route, ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useAlert } from "@/components/ui/AlertProvider";
import { 
  useDeliveryRules, useDeliveryRuleMutations, 
  useDeliveryBase, useDeliveryBaseMutation 
} from "@/hooks/useDb";
import { CollapsibleSection } from "@/components/admin/CollapsibleSection";
import { brl, normalizeText, maskCEP, digitsOnly } from "@/utils/format";

const FIELD = "bg-white/5 border-white/10 text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10";

export function DeliveryAreasSection() {
  const { showAlert } = useAlert();
  const { data: rules = [], isLoading } = useDeliveryRules();
  const { upsert: upsertRule, remove: removeRule } = useDeliveryRuleMutations();
  const { data: base, isLoading: baseLoading } = useDeliveryBase();
  const updateBase = useDeliveryBaseMutation();

  // Rule Form State
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [ruleType, setRuleType] = useState<'distance' | 'fixed'>('fixed');
  const [maxDistance, setMaxDistance] = useState("");
  const [fee, setFee] = useState("");
  // Internal priority set based on rule type
  const [priority, setPriority] = useState("0");

  // Base Form State
  const [baseAddress, setBaseAddress] = useState("");
  const [baseCEP, setBaseCEP] = useState("");
  const [baseNumber, setBaseNumber] = useState("");
  const [baseComplement, setBaseComplement] = useState("");
  const [baseCity, setBaseCity] = useState("");
  const [baseState, setBaseState] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [baseFee, setBaseFee] = useState("");
  const [kmRate, setKmRate] = useState("");
  const [minFee, setMinFee] = useState("");


  useEffect(() => {
    if (base) {
      setBaseAddress(base.address || "");
      setBaseCEP(base.cep || "");
      setBaseNumber(base.number || "");
      setBaseComplement(base.complement || "");
      setBaseCity(base.city || "");
      setBaseState(base.state || "");
      setLat(base.latitude ? String(base.latitude) : "");
      setLng(base.longitude ? String(base.longitude) : "");
      setBaseFee(String(base.baseFee || 0));
      setKmRate(String(base.kmRate || 0));
      setMinFee(String(base.minFee || 0));
    }
  }, [base]);


  const addRule = async () => {
    const c = city.trim();
    const value = Number(String(fee).replace(",", ".")) || 0;
    const dist = ruleType === 'distance' ? (maxDistance ? Number(maxDistance) : null) : null;

    if (c.length < 2) {
      showAlert({ title: "Dados incompletos", description: "Informe a cidade.", type: "warning" });
      return;
    }

    // Commercial Priority Logic: Region (20) > Distance Tier (10) > City Base (5)
    let autoPriority = 5;
    if (region.trim()) autoPriority = 20;
    else if (ruleType === 'distance') autoPriority = dist ? 10 : 5;

    try {
      await upsertRule.mutateAsync({
        city: c,
        region: region.trim() || null,
        ruleType,
        maxDistanceKm: dist,
        fee: value,
        priority: autoPriority,
        isActive: true
      });
      setCity("");
      setRegion("");
      setMaxDistance("");
      setFee("");
    } catch {
      showAlert({ title: "Erro", description: "Não foi possível salvar a regra.", type: "error" });
    }
  };

  const handleSaveBase = async () => {
    try {
      await updateBase.mutateAsync({
        address: baseAddress,
        cep: baseCEP,
        number: baseNumber,
        complement: baseComplement,
        city: baseCity,
        state: baseState,
        latitude: lat ? Number(lat) : null,
        longitude: lng ? Number(lng) : null,
        baseFee: Number(baseFee) || 0,
        kmRate: Number(kmRate) || 0,
        minFee: Number(minFee) || 0,
      });
      showAlert({ title: "Sucesso", description: "Base de operação atualizada.", type: "success" });
    } catch {
      showAlert({ title: "Erro", description: "Falha ao atualizar base.", type: "error" });
    }
  };


  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <CollapsibleSection
      icon={<Bike className="h-5 w-5 text-[#f1f3f5]/80" />}
      title="Áreas de entrega — Motoboy"
      description="Configuração da base de operação e regras de cobrança por região ou distância."
    >
      {/* Base de Operação */}
      <div className="mb-8 space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <MapPin className="h-4 w-4 text-[#3B82F6]" />
          <h4 className="text-[11px] font-bold uppercase tracking-widest text-white/60">Base de Operação</h4>
        </div>
        <div className="grid gap-4 rounded-lg border border-white/5 bg-white/[0.04] p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2 lg:col-span-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Endereço</Label>
              <Input value={baseAddress} onChange={(e) => setBaseAddress(e.target.value)} placeholder="Rua, Avenida..." className={FIELD} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">CEP</Label>
              <div className="relative">
                <Input 
                  value={baseCEP} 
                  onChange={(e) => setBaseCEP(maskCEP(e.target.value))} 
                  onBlur={async () => {
                    const cep = digitsOnly(baseCEP);
                    if (cep.length === 8) {
                      try {
                        const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
                        const data = await res.json();
                        if (!data.erro) {
                          setBaseAddress(data.logradouro || "");
                          setBaseCity(data.localidade || "");
                          setBaseState(data.uf || "");
                        }
                      } catch (e) {}
                    }
                  }}
                  placeholder="00000-000" 
                  className={FIELD} 
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Número</Label>
              <Input value={baseNumber} onChange={(e) => setBaseNumber(e.target.value)} placeholder="Opcional" className={FIELD} />
            </div>
            <div className="space-y-2 lg:col-span-1">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Cidade</Label>
              <Input value={baseCity} onChange={(e) => setBaseCity(e.target.value)} placeholder="Ex: Cabo Frio" className={FIELD} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Estado (UF)</Label>
              <Input value={baseState} maxLength={2} onChange={(e) => setBaseState(e.target.value.toUpperCase())} placeholder="RJ" className={FIELD} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Latitude</Label>
              <Input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="-22.88..." className={FIELD} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Longitude</Label>
              <Input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="-42.02..." className={FIELD} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa Base (R$)</Label>
              <Input type="number" value={baseFee} onChange={(e) => setBaseFee(e.target.value)} placeholder="0,00" className={FIELD} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Valor p/ KM (R$)</Label>
              <Input type="number" value={kmRate} onChange={(e) => setKmRate(e.target.value)} placeholder="0,00" className={FIELD} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa Mínima (R$)</Label>
              <Input type="number" value={minFee} onChange={(e) => setMinFee(e.target.value)} placeholder="0,00" className={FIELD} />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={handleSaveBase} disabled={updateBase.isPending} className="h-9 gap-2 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-semibold rounded-lg px-6 shadow-lg shadow-blue-500/10 transition-all">
              {updateBase.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar Base
            </Button>
          </div>
        </div>
      </div>

      {/* Regras de Cobertura */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Route className="h-4 w-4 text-[#3B82F6]" />
          <h4 className="text-[11px] font-bold uppercase tracking-widest text-white/60">Regras de Cobertura</h4>
        </div>
        
        <div className="grid gap-4 rounded-lg border border-white/5 bg-white/[0.04] p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2 lg:col-span-1">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Cidade</Label>
            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex: Macaé" className={FIELD} />
          </div>
          <div className="space-y-2 lg:col-span-1">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Região/Bairro</Label>
            <Input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Opcional" className={FIELD} />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Tipo de Regra</Label>
            <Select value={ruleType} onValueChange={(v: any) => setRuleType(v)}>
              <SelectTrigger className={FIELD}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1B1E22] border-white/10 text-white">
                <SelectItem value="fixed">Região/Valor Fixo</SelectItem>
                <SelectItem value="distance">Faixa de Distância</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">
              {ruleType === 'distance' ? "Distância (km)" : "—"}
            </Label>
            <div className="flex items-center gap-2">
              <Input 
                type="number" 
                value={maxDistance} 
                disabled={ruleType === 'fixed'} 
                onChange={(e) => setMaxDistance(e.target.value)} 
                placeholder={ruleType === 'distance' ? "Ex: 33" : "Sem limite"} 
                className={FIELD} 
              />
              {ruleType === 'distance' && <span className="text-[10px] text-white/40 font-bold uppercase">km</span>}
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa (R$)</Label>
            <Input type="number" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="0,00" className={FIELD} />
          </div>
          <div className="flex items-end lg:col-span-2">
            <Button 
              onClick={addRule} 
              disabled={upsertRule.isPending} 
              className="w-full h-10 gap-2 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-semibold rounded-lg shadow-lg shadow-blue-500/10 transition-all"
            >
              {upsertRule.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Adicionar Regra
            </Button>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {isLoading && <div className="text-sm text-[#f1f3f5]/40">Carregando regras...</div>}

          {rules.sort((a, b) => a.city.localeCompare(b.city) || (b.priority - a.priority)).map((rule) => (
            <div key={rule.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/5 bg-white/[0.04] p-4 group">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#f1f3f5]">{rule.city}</span>
                  {rule.region && <span className="text-xs text-[#3B82F6]">({rule.region})</span>}
                </div>
                <div className="text-[10px] uppercase font-bold tracking-wider text-[#8b9198]">
                  {rule.ruleType === 'distance' 
                    ? (rule.maxDistanceKm ? `Até ${rule.maxDistanceKm} km` : 'Acima do limite anterior') 
                    : (rule.region ? 'Região específica' : 'Toda a cidade')}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={rule.isActive}
                    onCheckedChange={(v) => upsertRule.mutate({ id: rule.id, isActive: v })}
                    className="data-[state=checked]:bg-[#3B82F6]"
                  />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">
                    {rule.isActive ? "Ativa" : "Inativa"}
                  </span>
                </div>

                <div className="relative w-32">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-white/40">R$</span>
                  <Input 
                    type="number" 
                    defaultValue={rule.fee} 
                    onBlur={(e) => {
                      const val = Number(e.target.value);
                      if (val !== rule.fee) {
                        upsertRule.mutate({ id: rule.id, fee: val });
                      }
                    }}
                    className="h-8 pl-8 pr-2 bg-white/5 border-white/10 text-right num text-sm font-bold text-white focus:bg-white/10"
                  />
                </div>

                {confirmId === rule.id ? (
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => { removeRule.mutate(rule.id); setConfirmId(null); }} className="h-8 bg-rose-500 text-white px-3 rounded-lg">
                      Remover
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)} className="h-8 text-white/60">
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <Button variant="ghost" size="icon" onClick={() => setConfirmId(rule.id)} className="h-8 w-8 text-rose-400 hover:bg-rose-500/10 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </CollapsibleSection>
  );
}
