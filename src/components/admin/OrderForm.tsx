import { useState, useMemo, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { useDeliveryRules, useDeliveryBase } from "@/hooks/useDb";
import { normalizeText, digitsOnly, brl, maskPhone, maskCPF, maskCEP } from "@/utils/format";
import { X, Search, User, Phone, Plus, Package, Trash2, ChevronDown, Check, Percent, Link, MapPin, Loader2, Info, Truck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

  const calculateMotoboyFee = useCallback(async (clientData: any) => {
    const city = normalizeText(clientData.city || "");
    
    if (!city) return { fee: 50, method: "standard" };

    const activeRules = deliveryRules.filter(r => r.isActive);
    
    // City Match
    const cityMatch = activeRules.find(r => normalizeText(r.city) === city);
    
    if (cityMatch) {
      return { fee: cityMatch.fee, method: "motoboy" };
    }

    return { fee: 50, method: "standard" };
  }, [deliveryRules]);

  // Effect to auto-calculate delivery fee when client is selected
  useEffect(() => {
    if (!selectedClient || initial) return;
    calculateMotoboyFee(selectedClient).then(({ fee, method }) => {
      setDeliveryFee(fee);
      setShippingMethod(method as any);
    });
  }, [selectedClient, initial, calculateMotoboyFee]);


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
    <div className="flex flex-col h-full bg-card/30 backdrop-blur-xl text-foreground overflow-hidden font-sans">
      <div className="flex-1 overflow-y-auto p-8 space-y-10 custom-scrollbar">
        {/* CONFIGURAÇÃO DE LINK */}
        {!initial && (
          <div className="group relative overflow-hidden rounded-2xl border border-border/40 bg-card p-6 transition-all hover:border-border hover:shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary shadow-sm transition-transform group-hover:scale-110">
                  <Link className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-base font-bold tracking-tight block text-foreground">Pedido por Link</span>
                  <p className="text-xs font-medium text-muted-foreground/60 leading-relaxed">
                    {createViaLink 
                      ? "O cliente preenche os dados via link seguro e criptografado."
                      : "Gerenciamento manual de dados e informações do cliente."}
                  </p>
                </div>
              </div>
              <Switch 
                checked={createViaLink}
                onCheckedChange={setCreateViaLink}
                className="scale-110"
              />
            </div>
          </div>
        )}

    <div className="flex h-full flex-col bg-[#0f1113] text-[#f5f7f8]">
      <div className="flex-1 overflow-y-auto px-8 py-10 custom-scrollbar">
        {/* CLIENTE */}
        <div className="space-y-6">
          <div className="border-b border-[#292e33] pb-4">
            <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-[#f5f7f8]">Identificação do Cliente</h3>
          </div>
          
          {!selectedClient ? (
            <div className="space-y-5">
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/40 transition-colors group-focus-within:text-primary" />
                <Input 
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Pesquisar por nome ou WhatsApp..."
                  className="h-12 pl-12 bg-card border-border/60 rounded-xl focus:ring-2 focus:ring-primary/20 transition-all text-sm placeholder:text-muted-foreground/30"
                />
                {filteredClients.length > 0 && (
                  <div className="absolute top-full z-50 w-full mt-2 bg-popover border border-border rounded-xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                    <div className="p-2 space-y-1 max-h-72 overflow-y-auto custom-scrollbar">
                      {filteredClients.map(c => (
                        <button key={c.id} onClick={() => { setSelectedClient(c); setClientSearch(""); }} 
                          className="w-full text-left p-3 hover:bg-muted/50 rounded-lg transition-colors border-b border-border/10 last:border-0">
                          <div className="font-bold text-sm text-foreground">{c.name}</div>
                          <div className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest mt-0.5">{c.whatsapp}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              <details className="group/new-client overflow-hidden rounded-xl border border-dashed border-border/60 transition-all hover:border-primary/40">
                <summary className="flex items-center justify-between p-5 bg-muted/10 cursor-pointer hover:bg-muted/20 transition-all list-none">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-sm group-hover/new-client:scale-110 transition-transform">
                      <Plus className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">Novo Cadastro</div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 mt-0.5">Clique para cadastrar rapidamente</div>
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground/40 group-open/new-client:rotate-180 transition-transform" />
                </summary>

                <div className="p-6 space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Nome Completo</label>
                      <Input 
                        className="bg-muted/30 border-border text-sm h-10" 

                        placeholder="Ex: João Silva" 
                        id="new-client-name"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">WhatsApp</label>
                      <Input 
                        className="bg-muted/20 border-border text-sm h-10 rounded-lg" 

                        placeholder="Ex: 22988367127" 
                        id="new-client-phone"
                      />
                    </div>
                  </div>

                  <Button 
                    variant="outline" 
                    className="w-full border-dashed border-border hover:border-border/80 hover:bg-muted/30 text-xs h-10 font-bold"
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
            <div className="group relative overflow-hidden rounded-2xl border border-primary/20 bg-primary/5 p-6 flex items-center justify-between transition-all hover:border-primary/40 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-card border border-border/40 flex items-center justify-center text-primary shadow-inner transition-transform group-hover:scale-105">
                  <User className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-bold text-base tracking-tight text-foreground">{selectedClient.name}</div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60 flex items-center gap-2 mt-1">
                    <Phone className="h-3 w-3 text-primary/60" />
                    {selectedClient.whatsapp}
                  </div>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setSelectedClient(null)}
                className="h-9 px-4 rounded-lg text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all border border-transparent hover:border-destructive/20"
              >
                Alterar Cliente
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-border/40 pb-4">
            <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Itens do Pedido</h3>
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
          
          <div className="space-y-4">
            {items.map((item, idx) => (
              <div key={idx} className="group relative overflow-hidden rounded-xl border border-border/40 bg-card p-5 transition-all hover:border-border hover:shadow-md animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted/30 border border-border/40 text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary group-hover:border-primary/20 transition-all">
                      <Package className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground truncate">{item.name}</div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 mt-0.5">
                        {item.variant === "box" ? "Caixa" : "Ampola"} · <span className="num text-foreground/80">{brl(item.price)} cada</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-6">
                    <div className="flex items-center bg-muted/20 rounded-lg border border-border/40 p-1">
                      <button 
                        onClick={() => setItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: Math.max(1, it.quantity - 1), lineTotal: it.price * Math.max(1, it.quantity - 1) } : it))}
                        className="h-7 w-7 grid place-items-center rounded-md hover:bg-muted text-muted-foreground transition-colors"
                      >-</button>
                      <span className="num w-8 text-center text-xs font-bold">{item.quantity}</span>
                      <button 
                        onClick={() => setItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: it.quantity + 1, lineTotal: it.price * (it.quantity + 1) } : it))}
                        className="h-7 w-7 grid place-items-center rounded-md hover:bg-muted text-muted-foreground transition-colors"
                      >+</button>
                    </div>

                    <div className="font-display font-bold text-sm min-w-[80px] text-right num">{brl(item.lineTotal || 0)}</div>
                    
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                      className="h-9 w-9 p-0 text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 rounded-lg transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            
            {items.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 rounded-2xl border border-dashed border-border/40 bg-muted/5">
                <Package className="h-10 w-10 text-muted-foreground/20 mb-3" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40">Nenhum item selecionado</p>
              </div>
            )}
          </div>
          {items.length > 0 && selectedClient && !initial && (
            <div className="flex items-center gap-3 mt-4 animate-in fade-in slide-in-from-left-2 duration-300">
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/40">Logística Recomendada:</span>
              <div className={cn(
                "flex items-center gap-2 px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-widest border transition-all",
                shippingMethod === "motoboy" 
                  ? "bg-primary/10 text-primary border-primary/20 shadow-sm shadow-primary/5" 
                  : "bg-muted/30 text-muted-foreground border-border/40"
              )}>
                {shippingMethod === "motoboy" ? <><Truck className="h-3 w-3" /> Entrega via Motoboy</> : <><Package className="h-3 w-3" /> Transportadora / Envio</>}
              </div>
            </div>
          )}
        </div>


        <div className="space-y-6">
          <div className="border-b border-border/40 pb-4">
            <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Resumo & Condições</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-muted/5 border border-border/40 rounded-2xl p-6 shadow-inner">
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Tipo de Desconto</label>
                <div className="flex items-center gap-2">
                  {(["none", "amount", "percent"] as const).map((t) => (
                    <button 
                      key={t}
                      type="button"
                      onClick={() => setDiscountType(t)}
                      className={cn(
                        "flex-1 h-10 rounded-xl border text-[10px] font-bold uppercase tracking-widest transition-all active:scale-95 shadow-sm",
                        discountType === t 
                          ? "bg-primary text-primary-foreground border-primary shadow-primary/20" 
                          : "bg-card text-muted-foreground border-border/40 hover:bg-muted/50"
                      )}
                    >
                      {t === "none" ? "Sem" : t === "amount" ? "R$" : "%"}
                    </button>
                  ))}
                </div>
              </div>

              {discountType !== "none" && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                  <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">
                    Valor do Desconto {discountType === "percent" ? "(%)" : "(R$)"}
                  </label>
                  <div className="relative group">
                    <Input 
                      type="number" 
                      className="h-12 bg-card border-border/60 pl-10 rounded-xl font-bold num text-sm focus:ring-2 focus:ring-primary/20 transition-all" 
                      value={discountValue} 
                      onChange={(e) => setDiscountValue(Number(e.target.value))} 
                    />
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/40 font-bold">
                      {discountType === "percent" ? "%" : "$"}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Taxa de Entrega (R$)</label>
                  {selectedClient && (
                    <button 
                      type="button"
                      onClick={() => calculateMotoboyFee(selectedClient).then(({ fee }) => setDeliveryFee(fee))}
                      className="text-[9px] font-bold uppercase tracking-widest text-primary hover:text-primary/80 flex items-center gap-1.5 transition-colors"
                    >
                      <MapPin className="h-3 w-3" /> Recalcular
                    </button>
                  )}
                </div>
                <div className="relative group">
                  <Input 
                    type="number" 
                    className="h-12 bg-card border-border/60 pl-10 rounded-xl font-bold num text-sm focus:ring-2 focus:ring-primary/20 transition-all" 
                    value={deliveryFee} 
                    onChange={(e) => setDeliveryFee(Number(e.target.value))} 
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/40 font-bold">$</div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-primary/5 rounded-2xl p-6 border border-primary/20 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Total Final do Pedido</div>
              <div className="num font-display text-3xl font-bold tracking-tight text-foreground">{brl(totals.total)}</div>
            </div>
            {totals.discountAmount > 0 && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-4 py-2 text-right">
                <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-500">Desconto Aplicado</div>
                <div className="num text-sm font-bold text-emerald-500">-{brl(totals.discountAmount)}</div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="border-b border-border/40 pb-4">
            <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Notas Internas</h3>
          </div>
          <Textarea 
            placeholder="Observações importantes, detalhes de entrega ou restrições..."
            className="h-32 bg-card border-border/60 text-sm p-4 rounded-xl focus:ring-2 focus:ring-primary/20 transition-all placeholder:text-muted-foreground/30 resize-none shadow-inner"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="border-t border-border/40 p-8 flex flex-wrap justify-between items-center gap-6 bg-card/50 backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Forma de Pagamento</label>
          <Select 
            value={paymentMethod} 
            onValueChange={(v: any) => setPaymentMethod(v)}
          >
            <SelectTrigger className="h-10 w-48 bg-card border-border/60 text-xs font-bold text-foreground focus:ring-2 focus:ring-primary/20 rounded-xl shadow-sm transition-all">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border rounded-xl p-1 shadow-2xl">
              <SelectItem value="pix" className="rounded-lg text-[11px] font-medium focus:bg-accent transition-colors">Pix</SelectItem>
              <SelectItem value="cartao" className="rounded-lg text-[11px] font-medium focus:bg-accent transition-colors">Cartão de Crédito</SelectItem>
              <SelectItem value="debito" className="rounded-lg text-[11px] font-medium focus:bg-accent transition-colors">Cartão de Débito</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-4 bg-[#0f1113] border-t border-[#292e33] p-8">
          <Button 
            variant="ghost" 
            onClick={onClose} 
            className="h-11 px-8 text-[10px] font-bold uppercase tracking-widest text-[#8d99a6] hover:bg-[#202428] hover:text-[#f5f7f8] rounded-xl transition-all"
          >
            Descartar
          </Button>
          <Button 
            className={cn(
              "h-11 px-10 font-bold text-[10px] uppercase tracking-[0.2em] shadow-xl border-none rounded-xl transition-all active:scale-95 text-white",
              createViaLink 
                ? "bg-[#4c9aff] hover:bg-[#4c9aff]/90 shadow-[#4c9aff]/20"
                : "bg-[#2f806f] hover:bg-[#2f806f]/90 shadow-[#2f806f]/20"
            )}
            onClick={handleCreateOrder}
            disabled={(!createViaLink && !selectedClient) || items.length === 0}
          >
            {initial ? 'Salvar Pedido' : createViaLink ? 'Gerar Link Seguro' : 'Finalizar Pedido'}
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
        <Button variant="ghost" className="h-8 gap-2 text-xs text-[#8d99a6] hover:bg-[#202428] hover:text-[#f5f7f8] border border-[#292e33] rounded-lg">
          <Plus className="h-3 w-3" /> Adicionar
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 border-[#292e33] bg-[#171a1d] p-2 rounded-xl shadow-2xl z-[9999]">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8d99a6]/60" />
          <input 
            placeholder="Buscar produto..." 
            value={term} 
            onChange={(e) => setTerm(e.target.value)} 
            className="h-10 w-full border border-[#292e33] bg-[#202428] pl-10 pr-4 text-xs text-[#f5f7f8] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2f806f] transition-all" 
            autoFocus 
          />
        </div>
        <ul className="max-h-64 space-y-1 overflow-y-auto custom-scrollbar">
          {filtered.map((p) => (
            <li key={p.id} className="rounded-lg p-3 transition hover:bg-[#202428]">
              <div className="text-[11px] font-bold text-[#f5f7f8]">{p.name}</div>
              <div className="mt-2 flex gap-2">
                <button onClick={() => { onPick(p.id, "box"); setTerm(""); }}
                  className="flex-1 rounded-lg bg-[#171a1d] border border-[#292e33] px-2 py-2 text-[9px] font-bold uppercase tracking-widest text-[#f5f7f8] hover:bg-[#2f806f] hover:border-[#2f806f] transition-all">
                  Caixa · {brl(p.price)}
                </button>
                {hasAmpouleVariant(p) && (
                  <button onClick={() => { onPick(p.id, "unit"); setTerm(""); }}
                    className="flex-1 rounded-lg bg-[#171a1d] border border-[#292e33] px-2 py-2 text-[9px] font-bold uppercase tracking-widest text-[#8d99a6] hover:bg-[#2f806f] hover:text-[#f5f7f8] hover:border-[#2f806f] transition-all">
                    Ampola · {brl(p.ampoulePrice!)}
                  </button>
                )}
              </div>
            </li>
          ))}
          {filtered.length === 0 && <li className="p-4 text-center text-[11px] text-[#8d99a6]/60">Nenhum produto encontrado.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
