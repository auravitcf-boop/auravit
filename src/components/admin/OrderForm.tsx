import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { useDeliveryRules, useDeliveryBase } from "@/hooks/useDb";
import { normalizeText } from "@/utils/format";
import { X, Search, User, Phone, Plus, Package, Trash2, ChevronDown, Check, Percent, Link } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { brl } from "@/utils/format";
import type { Order, OrderItem, Product, Client, DiscountType, PaymentMethod } from "@/types";
import { computeOrderTotals, hasAmpouleVariant } from "@/types";
import { cn } from "@/lib/utils";

export function OrderForm({
  initial,
  products,
  clients,
  onClose,
  onSubmit,
}: {
  initial?: Order | null;
  products: Product[];
  clients: Client[];
  onClose: () => void;
  onSubmit: (input: any) => Promise<void>;
}) {
  const [clientId, setClientId] = useState(initial?.clientId || "");
  const [items, setItems] = useState<OrderItem[]>(initial?.items || []);
  const [discountType, setDiscountType] = useState<DiscountType>(initial?.discountType || "none");
  const [discountValue, setDiscountValue] = useState(initial?.discountValue || 0);
  const [deliveryFee, setDeliveryFee] = useState(initial?.deliveryFee || 0);
  const { data: deliveryRules = [] } = useDeliveryRules();
  const { data: deliveryBase } = useDeliveryBase();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>((initial?.paymentMethod as any) || "pix");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<Client | null>(
    clients.find((c) => c.id === initial?.clientId) || null
  );
  const [createViaLink, setCreateViaLink] = useState(false);
  const [shippingMethod, setShippingMethod] = useState<"motoboy" | "standard">("motoboy");

  // Effect to auto-calculate delivery fee when client is selected
  useEffect(() => {
    if (!selectedClient || initial) return;
    
    const city = normalizeText(selectedClient.city || "");
    const district = normalizeText(selectedClient.neighborhood || "");
    
    if (!city) {
      setDeliveryFee(50); // Fallback standard
      setShippingMethod("standard");
      return;
    }

    const cityRules = deliveryRules.filter(r => r.isActive && normalizeText(r.city) === city);
    cityRules.sort((a, b) => b.priority - a.priority);

    const regionMatch = cityRules.find(r => r.region && normalizeText(r.region) === district);
    if (regionMatch) {
      setDeliveryFee(regionMatch.fee);
      setShippingMethod("motoboy");
      return;
    }

    const cityMatch = cityRules.find(r => r.ruleType === 'fixed' && !r.region);
    if (cityMatch) {
      setDeliveryFee(cityMatch.fee);
      setShippingMethod("motoboy");
    } else {
      setDeliveryFee(50);
      setShippingMethod("standard");
    }
  }, [selectedClient, deliveryRules, initial]);


  const filteredClients = useMemo(() => {
    if (!clientSearch.trim()) return [];
    const search = clientSearch.toLowerCase();
    const searchDigits = clientSearch.replace(/\D/g, "");
    
    return clients.filter((c) => 
      c.name.toLowerCase().includes(search) ||
      (searchDigits && c.whatsapp.replace(/\D/g, "").includes(searchDigits))
    );
  }, [clientSearch, clients]);

  const totals = computeOrderTotals(items, discountType, discountValue, deliveryFee);

  const handleCreateOrder = async () => {
    if (!createViaLink && !selectedClient) {
      toast.error("Por favor, selecione ou cadastre um cliente.");
      return;
    }
    
    let clientName = selectedClient?.name || "";
    let clientPhone = selectedClient?.whatsapp || "";
    let clientId = selectedClient?.id || null;

    if (createViaLink && !selectedClient) {
      const nameInput = document.getElementById('new-client-name') as HTMLInputElement;
      const phoneInput = document.getElementById('new-client-phone') as HTMLInputElement;
      clientName = nameInput?.value || "";
      clientPhone = phoneInput?.value || "";

      if (!clientName || !clientPhone) {
        toast.error("Preencha nome e WhatsApp para o pedido por link.");
        return;
      }
    }

    if (items.length === 0) {
      toast.error("Adicione pelo menos um produto ao pedido.");
      return;
    }
    
    try {
      await onSubmit({
        clientId: (clientId && clientId.startsWith('temp-')) ? null : clientId,
        clientName,
        clientPhone,
        items,
        discountType,
        discountValue,
        deliveryFee,
        paymentMethod,
        notes,
        status: createViaLink ? "waiting_client" : (initial?.status || "pending"),
        origin: createViaLink ? "link" : "site",
      });
    } catch (error) {
      console.error("Erro ao criar pedido:", error);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0D0F12] text-[#F1F3F5] overflow-hidden">
      <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
        {/* CONFIGURAÇÃO DE LINK */}
        {!initial && (
          <div className="bg-[#111418] border border-[#282D33] p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link className="h-4 w-4 text-[#3B82F6]" />
                <span className="text-sm font-bold">Pedido por Link</span>
              </div>
              <button 
                onClick={() => setCreateViaLink(!createViaLink)}
                className={cn(
                  "w-10 h-5 rounded-full transition-colors relative",
                  createViaLink ? "bg-[#3B82F6]" : "bg-white/10"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                  createViaLink ? "left-6" : "left-1"
                )} />
              </button>
            </div>
            <p className="text-[10px] text-[#A1A7AE]">
              {createViaLink 
                ? "O cliente receberá um link para preencher seus dados e escolher o pagamento."
                : "Você preenche todos os dados e confirma o pedido manualmente."}
            </p>
          </div>
        )}

        {/* CLIENTE */}
        {/* CLIENTE */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#A1A7AE]">Cliente</h3>
          {!selectedClient ? (
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-[#8b9198]" />
                <Input 
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Buscar por nome ou telefone..."
                  className="h-10 pl-9 bg-[#121519] border-[#282D33] text-[#F1F3F5] rounded-md focus:bg-[#121519]"
                />
                {filteredClients.length > 0 && (
                  <div className="absolute top-full z-20 w-full mt-1 bg-[#191D22] border border-[#282D33] rounded-lg overflow-hidden shadow-xl max-h-60 overflow-y-auto">
                    {filteredClients.map(c => (
                      <button key={c.id} onClick={() => { setSelectedClient(c); setClientSearch(""); }} className="w-full text-left p-3 hover:bg-white/5 border-b border-white/5 last:border-0 text-sm">
                        <div className="font-bold text-[#F1F3F5]">{c.name}</div>
                        <div className="text-[10px] text-[#A1A7AE]">{c.whatsapp}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              
              <details className="group/new-client">
                <summary className="flex items-center justify-between p-4 bg-[#121519] border border-[#282D33] rounded-md cursor-pointer hover:bg-white/5 transition-colors list-none">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-[#3B82F6]/10 flex items-center justify-center">
                      <Plus className="h-4 w-4 text-[#3B82F6]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold">Cadastrar Novo Cliente</div>
                      <div className="text-[10px] text-[#8b9198]">Se o cliente não existir, clique aqui</div>
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 text-[#8b9198] group-open/new-client:rotate-180 transition-transform" />
                </summary>

                <div className="p-6 pt-2 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Nome Completo</label>
                      <Input 
                        className="bg-[#121519] border-[#282D33] text-[#F1F3F5] text-sm h-10 rounded-md focus:bg-[#121519]"
                        placeholder="Ex: João Silva" 
                        id="new-client-name"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">WhatsApp</label>
                      <Input 
                        className="bg-[#121519] border-[#282D33] text-[#F1F3F5] text-sm h-10 rounded-md focus:bg-[#121519]" 
                        placeholder="Ex: 22988367127" 
                        id="new-client-phone"
                      />
                    </div>
                  </div>

                  <Button 
                    variant="outline" 
                    className="w-full border-[#282D33] hover:border-[#F1F3F5]/30 hover:bg-white/5 text-xs h-10 font-bold rounded-md"
                    onClick={async (e) => {
                      e.preventDefault();
                      const nameInput = document.getElementById('new-client-name') as HTMLInputElement;
                      const phoneInput = document.getElementById('new-client-phone') as HTMLInputElement;
                      const name = nameInput?.value;
                      const phone = phoneInput?.value;
                      
                      if (!name || !phone) {
                        toast.error("Preencha nome e WhatsApp do novo cliente.");
                        return;
                      }
                      
                      setSelectedClient({
                        id: `temp-${Date.now()}`,
                        name,
                        whatsapp: phone,
                        createdAt: Date.now()
                      });
                      
                      if (nameInput) nameInput.value = "";
                      if (phoneInput) phoneInput.value = "";
                    }}
                  >
                    Confirmar e Selecionar
                  </Button>
                </div>
              </details>
            </div>
          ) : (
            <div className="bg-[#121519] border border-[#282D33] p-4 rounded-md flex items-center justify-between group">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-white/5 flex items-center justify-center">
                  <User className="h-5 w-5 text-white/40" />
                </div>
                <div>
                  <div className="font-bold text-sm text-[#F1F3F5]">{selectedClient.name}</div>
                  <div className="text-[10px] text-[#A1A7AE] flex items-center gap-1.5">
                    <Phone className="h-2.5 w-2.5" />
                    {selectedClient.whatsapp}
                  </div>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setSelectedClient(null)}
                className="text-[#8b9198] hover:text-[#F1F3F5] opacity-0 group-hover:opacity-100 transition-opacity"
              >
                Alterar
              </Button>
            </div>
          )}
        </div>

        {/* PRODUTOS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#A1A7AE]">Produtos</h3>
            <ProductPicker products={products} onPick={(id: string, v: "unit" | "box") => {
              const p = products.find(p => p.id === id);
              if (!p) return;
              const price = v === "box" ? p.price : p.ampoulePrice!;
              const newItem: OrderItem = { 
                productId: id, 
                name: p.name, 
                quantity: 1, 
                price, 
                lineTotal: price,
                variant: v,
                dosesPerUnit: p.dosesPerUnit || 1,
                weeksPerDose: p.weeksPerDose || 1
              };
              setItems(prev => [...prev, newItem]);
            }} />
          </div>
          {items.map((item, idx) => (
            <div key={idx} className="bg-[#121519] p-3 rounded-md border border-[#282D33] flex items-center gap-3 group">
              <Package className="h-4 w-4 text-white/40" />
              <div className="flex-1">
                <div className="text-sm font-medium">{item.name} <span className="text-[10px] text-[#A1A7AE] ml-2">({item.variant === 'unit' ? 'Ampola' : 'Caixa'})</span></div>
                <div className="text-[10px] text-[#A1A7AE] mt-0.5">{brl(item.price)} cada</div>
              </div>
              
              <div className="flex items-center gap-2 bg-[#0D0F12] rounded-md border border-[#282D33] p-1">
                <button 
                  onClick={() => {
                    setItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: Math.max(1, it.quantity - 1), lineTotal: it.price * Math.max(1, it.quantity - 1) } : it))
                  }}
                  className="w-6 h-6 flex items-center justify-center hover:bg-white/5 rounded text-[#A1A7AE]"
                >-</button>
                <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                <button 
                  onClick={() => {
                    setItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: it.quantity + 1, lineTotal: it.price * (it.quantity + 1) } : it))
                  }}
                  className="w-6 h-6 flex items-center justify-center hover:bg-white/5 rounded text-[#A1A7AE]"
                >+</button>
              </div>

              <div className="font-bold text-sm min-w-[70px] text-right">{brl(item.lineTotal || 0)}</div>
              
              <Button size="icon" variant="ghost" className="h-8 w-8 text-red-400 hover:bg-red-400/10 hover:text-red-400" onClick={() => setItems(items.filter((_, i) => i !== idx))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {items.length > 0 && selectedClient && !initial && (
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Método Sugerido:</span>
              <span className={cn(
                "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                shippingMethod === "motoboy" ? "bg-[#3B82F6]/20 text-[#3B82F6]" : "bg-white/10 text-white/60"
              )}>
                {shippingMethod === "motoboy" ? "🏍️ Motoboy" : "📦 Transportadora"}
              </span>
            </div>
          )}
        </div>


        {/* RESUMO */}
        <div className="bg-[#121519] border border-[#282D33] p-4 rounded-md space-y-4">
          <div className="flex justify-between text-xs text-[#A1A7AE]">
            <span>Subtotal</span>
            <span>{brl(totals.subtotal)}</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Desconto</label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Input 
                    type="number"
                    className="h-9 bg-[#0D0F12] border-[#282D33] text-[#F1F3F5] text-sm pl-7 rounded-md focus:bg-[#0D0F12]" 
                    value={discountValue} 
                    onChange={(e) => setDiscountValue(Number(e.target.value))} 
                  />
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8b9198]">
                    {discountType === 'percent' ? <Percent className="h-3 w-3" /> : <span className="text-[10px] font-bold">R$</span>}
                  </div>
                </div>
                <Select value={discountType} onValueChange={(v: any) => setDiscountType(v)}>
                  <SelectTrigger className="h-9 w-20 bg-[#0D0F12] border-[#282D33] text-[10px] focus:ring-white/20 rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#191D22] border-[#282D33] text-[#F1F3F5] rounded-md p-1 shadow-2xl">
                    <SelectItem value="none" className="focus:bg-white/10 focus:text-[#F1F3F5]">Nenhum</SelectItem>
                    <SelectItem value="amount" className="focus:bg-white/10 focus:text-[#F1F3F5]">Fixo (R$)</SelectItem>
                    <SelectItem value="percent" className="focus:bg-white/10 focus:text-[#F1F3F5]">Porcentagem (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Taxa de Entrega</label>
              <div className="relative">
                <Input 
                  type="number"
                  className="h-9 bg-[#0D0F12] border-[#282D33] text-[#F1F3F5] text-sm pl-7 rounded-md focus:bg-[#0D0F12]" 
                  value={deliveryFee} 
                  onChange={(e) => setDeliveryFee(Number(e.target.value))} 
                />
                <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8b9198] text-[10px] font-bold">R$</div>
              </div>
            </div>
          </div>

          <div className="h-px bg-white/5" />
          
          <div className="flex justify-between items-end">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Total Final</div>
              <div className="text-2xl font-bold tracking-tight text-white">{brl(totals.total)}</div>
            </div>
            {totals.discountAmount > 0 && (
              <div className="text-[10px] text-green-400 font-medium">
                Economia de {brl(totals.discountAmount)}
              </div>
            )}
          </div>
        </div>

        {/* NOTAS */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Notas do Pedido</label>
          <Textarea 
            placeholder="Informações adicionais..."
            className="bg-[#121519] border-[#282D33] min-h-[80px] text-[#F1F3F5] text-sm rounded-md focus:bg-[#121519]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="border-t border-[#282D33] p-6 flex flex-wrap justify-between items-center gap-4 bg-[#0D0F12]">
        <div className="flex items-center gap-2">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Pagamento:</label>
          <Select 
            value={paymentMethod} 
            onValueChange={(v: any) => setPaymentMethod(v)}
          >
            <SelectTrigger className="h-9 w-40 bg-[#121519] border-[#282D33] text-xs text-[#F1F3F5] focus:ring-white/20 rounded-md">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#191D22] border-[#282D33] text-[#F1F3F5] rounded-md p-1 shadow-2xl">
              <SelectItem value="pix" className="focus:bg-white/10 focus:text-[#F1F3F5]">Pix</SelectItem>
              <SelectItem value="dinheiro" className="focus:bg-white/10 focus:text-[#F1F3F5]">Dinheiro</SelectItem>
              <SelectItem value="cartao" className="focus:bg-white/10 focus:text-[#F1F3F5]">Crédito</SelectItem>
              <SelectItem value="debito" className="focus:bg-white/10 focus:text-[#F1F3F5]">Débito</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose} className="text-[#A1A7AE] hover:text-[#F1F3F5] hover:bg-white/5">Cancelar</Button>
          <Button 
            className={cn(
              "font-bold px-8 shadow-lg border h-10 rounded-md transition-all",
              createViaLink 
                ? "bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white border-blue-400/20 shadow-blue-500/10"
                : "bg-[#15181C] hover:bg-[#1B1E22] text-[#F1F3F5] border-[#282D33]"
            )}
            onClick={handleCreateOrder}
            disabled={(!createViaLink && !selectedClient) || items.length === 0}
          >
            {initial ? 'Salvar Alterações' : createViaLink ? 'Gerar Link do Pedido' : 'Criar Pedido'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ProductPicker({ products, onPick }: { products: Product[]; onPick: (id: string, v: "unit" | "box") => void }) {
  const [term, setTerm] = useState("");
  const filtered = products.filter((p) => p.available && p.name.toLowerCase().includes(term.toLowerCase())).slice(0, 10);
  
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="h-8 gap-2 text-xs text-white/40 hover:bg-white/5 hover:text-white">
          <Plus className="h-3 w-3" /> Adicionar
        </Button>

      </PopoverTrigger>
      <PopoverContent align="end" className="admin-shell-content w-80 border-[#282D33] bg-[#191D22] p-2 rounded-md shadow-2xl z-[9999]">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8b9198]" />
          <input 
            placeholder="Buscar produto..." 
            value={term} 
            onChange={(e) => setTerm(e.target.value)} 
            className="h-10 w-full border border-[#282D33] bg-[#0D0F12] pl-10 pr-4 text-xs text-[#F1F3F5] rounded-md focus:outline-none focus:ring-1 focus:ring-white/10 transition-all" 
            autoFocus 
          />
        </div>
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {filtered.map((p) => (
            <li key={p.id} className="rounded-md p-2 transition hover:bg-white/5">
              <div className="text-[11px] font-bold text-[#f1f3f5]">{p.name}</div>
              <div className="mt-1.5 flex gap-2">
                <button onClick={() => { onPick(p.id, "box"); setTerm(""); }}
                  className="flex-1 rounded-md bg-[#121519] border border-[#282D33] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#F1F3F5] hover:bg-white/10 transition-colors">
                  Caixa · {brl(p.price)}
                </button>
                {hasAmpouleVariant(p) && (
                  <button onClick={() => { onPick(p.id, "unit"); setTerm(""); }}
                    className="flex-1 rounded-md bg-[#121519] border border-[#282D33] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#737A84] hover:bg-white/10 hover:text-[#F1F3F5] transition-colors">
                    Ampola · {brl(p.ampoulePrice!)}
                  </button>
                )}
              </div>
            </li>
          ))}
          {filtered.length === 0 && <li className="p-4 text-center text-[11px] text-[#8b9198]">Nenhum produto encontrado.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
