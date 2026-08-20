import { useState } from "react";
import { Bike, Loader2, Plus, Trash2, Save, MapPin, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAlert } from "@/components/ui/AlertProvider";
import { 
  useDeliveryRules, useDeliveryRuleMutations 
} from "@/hooks/useDb";
import { CollapsibleSection } from "@/components/admin/CollapsibleSection";
import { brl } from "@/utils/format";

const FIELD = "bg-input border-border text-foreground placeholder:text-muted-foreground/50 focus:bg-input";

export function DeliveryAreasSection() {
  const { showAlert } = useAlert();
  const { data: rules = [], isLoading } = useDeliveryRules();
  const { upsert: upsertRule, remove: removeRule } = useDeliveryRuleMutations();

  // New City Form State
  const [city, setCity] = useState("");
  const [fee, setFee] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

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
        ruleType: 'fixed',
        priority: 0
      });
      setCity("");
      setFee("");
      showAlert({ title: "Sucesso", description: "Cidade adicionada com sucesso.", type: "success" });
    } catch {
      showAlert({ title: "Erro", description: "Não foi possível adicionar a cidade.", type: "error" });
    }
  };

  const filteredRules = rules
    .filter(r => !searchTerm || r.city.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => a.city.localeCompare(b.city));

  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <CollapsibleSection
      icon={<Bike className="h-5 w-5 text-muted-foreground" />}
      title="Áreas de entrega — Motoboy"
      description="Gerencie as cidades onde a entrega por motoboy está disponível."
    >
      <div className="space-y-6">
        {/* Formulário de Adição */}
        <div className="grid gap-4 rounded-lg border border-border bg-card p-6">
          <div className="flex items-center gap-2 mb-2">
            <Plus className="h-4 w-4 text-primary" />
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Adicionar Nova Cidade</h4>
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
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Taxa (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">R$</span>
                <Input 
                  type="number" 
                  value={fee} 
                  onChange={(e) => setFee(e.target.value)} 
                  placeholder="0,00 (0 = consultar)" 
                  className={`${FIELD} pl-8`} 
                />
              </div>
              <p className="text-[9px] text-muted-foreground">Deixe 0 para exibir "Consulte o valor".</p>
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
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Cidades Cadastradas</h4>
            </div>
            <div className="relative w-48">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar cidade..."
                className="h-8 pl-8 text-[10px] bg-input border-border text-foreground"
              />
            </div>
          </div>

          <div className="grid gap-2">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : filteredRules.length === 0 ? (
              <div className="text-center py-8 rounded-lg border border-dashed border-border text-muted-foreground text-xs">
                Nenhuma cidade cadastrada para entrega por motoboy.
              </div>
            ) : (
              filteredRules.map((rule) => (
                <div 
                  key={rule.id} 
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-card p-4 group hover:border-primary/20 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-foreground">{rule.city}</div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground mt-0.5">
                      {rule.fee > 0 ? `Taxa Fixa: ${brl(rule.fee)}` : "Valor a consultar"}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 pr-2 border-r border-border">
                      <Switch
                        checked={rule.isActive}
                        onCheckedChange={(v) => upsertRule.mutate({ id: rule.id, isActive: v })}
                        className="data-[state=checked]:bg-primary scale-75"
                      />
                      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                        {rule.isActive ? "Ativa" : "Inativa"}
                      </span>
                    </div>

                    <div className="relative w-28">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">R$</span>
                      <Input 
                        type="number" 
                        defaultValue={rule.fee} 
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (val !== rule.fee) {
                            upsertRule.mutate({ id: rule.id, fee: val });
                          }
                        }}
                        className="h-8 pl-7 pr-2 bg-input border-border text-right text-xs font-bold text-foreground"
                      />
                    </div>

                    {confirmId === rule.id ? (
                      <div className="flex items-center gap-1">
                        <Button 
                          size="sm" 
                          onClick={() => { removeRule.mutate(rule.id); setConfirmId(null); }} 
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
                        onClick={() => setConfirmId(rule.id)} 
                        className="h-8 w-8 text-rose-500/50 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </CollapsibleSection>
  );
}
