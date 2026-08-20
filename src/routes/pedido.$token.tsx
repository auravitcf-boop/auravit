import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getOrderByToken, confirmOrderLink } from '@/services/order-links';
import type { Order, PaymentMethod } from '@/types';
import { brl } from '@/utils/format';
import { Logo } from '@/components/brand/Logo';
import { Package, MapPin, CreditCard, ChevronRight, CheckCircle2, User, Phone, Mail, Building } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { useAppSettings } from '@/hooks/useDb';

export const Route = createFileRoute('/pedido/$token')({
  component: OrderLinkPage,
});

function OrderLinkPage() {
  const { token } = Route.useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<'summary' | 'data' | 'payment' | 'success'>('summary');
  const { data: settings } = useAppSettings();

  // Client Data
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [installments, setInstallments] = useState(1);

  useEffect(() => {
    getOrderByToken(token).then(o => {
      if (o) {
        setOrder(o);
        setName(o.clientName || '');
        setWhatsapp(o.clientPhone || '');
      }
      setLoading(false);
    });
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <div className="animate-pulse text-[#3B82F6] font-bold">Carregando pedido...</div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <Logo size={40} className="mb-8" />
        <h1 className="text-2xl font-bold text-[#15171A]">Pedido não encontrado</h1>
        <p className="text-[#A1A7AE] mt-2">O link pode ter expirado ou o código está incorreto.</p>
        <Button className="mt-6 bg-[#3B82F6]" onClick={() => window.location.href = '/'}>
          Ir para o início
        </Button>
      </div>
    );
  }

  const handleConfirm = async () => {
    try {
      await confirmOrderLink(token, {
        name, whatsapp, email, cpf, cep, street, number, complement, neighborhood, city, state,
        paymentMethod, installments
      });
      const refreshed = await getOrderByToken(token);
      if (refreshed) setOrder(refreshed);
      setStep('success');
      toast.success("Pedido confirmado com sucesso!");
    } catch (e) {
      toast.error("Erro ao confirmar pedido");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] pb-20">
      <header className="bg-white border-b border-[#E9ECEF] py-4 px-6 flex justify-center sticky top-0 z-50">
        <Logo size={32} />
      </header>

      <main className="max-w-2xl mx-auto p-6 space-y-6">
        {step !== 'success' && (
          <div className="flex items-center justify-between mb-8">
            <div className="flex flex-col items-center gap-1">
              <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${step === 'summary' ? 'bg-[#3B82F6] text-white' : 'bg-[#E9ECEF] text-[#A1A7AE]'}`}>1</div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A1A7AE]">Resumo</span>
            </div>
            <div className="h-px flex-1 bg-[#E9ECEF] mx-4 mb-4" />
            <div className="flex flex-col items-center gap-1">
              <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${step === 'data' ? 'bg-[#3B82F6] text-white' : 'bg-[#E9ECEF] text-[#A1A7AE]'}`}>2</div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A1A7AE]">Dados</span>
            </div>
            <div className="h-px flex-1 bg-[#E9ECEF] mx-4 mb-4" />
            <div className="flex flex-col items-center gap-1">
              <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${step === 'payment' ? 'bg-[#3B82F6] text-white' : 'bg-[#E9ECEF] text-[#A1A7AE]'}`}>3</div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A1A7AE]">Pagamento</span>
            </div>
          </div>
        )}

        {step === 'summary' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E9ECEF] space-y-4">
              <div className="flex items-center gap-2 text-[#15171A]">
                <Package className="h-5 w-5 text-[#3B82F6]" />
                <h2 className="text-lg font-bold">Itens do Pedido</h2>
              </div>
              <div className="space-y-3">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between py-2 border-b border-[#F1F3F5] last:border-0">
                    <div>
                      <div className="text-sm font-bold text-[#15171A]">{item.name}</div>
                      <div className="text-xs text-[#A1A7AE]">{item.quantity}x {item.variant === 'unit' ? 'Ampola' : 'Caixa'}</div>
                    </div>
                    <div className="text-sm font-bold text-[#15171A]">{brl(item.lineTotal || 0)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E9ECEF] space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-[#A1A7AE]">Subtotal</span>
                <span className="font-bold text-[#15171A]">{brl(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-[#A1A7AE]">Desconto</span>
                  <span className="font-bold text-green-500">-{brl(order.discountAmount)}</span>
                </div>
              )}
              {order.deliveryFee > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-[#A1A7AE]">Frete</span>
                  <span className="font-bold text-[#15171A]">{brl(order.deliveryFee)}</span>
                </div>
              )}
              <div className="h-px bg-[#F1F3F5]" />
              <div className="flex justify-between items-center pt-2">
                <span className="text-base font-bold text-[#15171A]">Total</span>
                <span className="text-2xl font-bold text-[#3B82F6]">{brl(order.total)}</span>
              </div>
            </div>

            <Button className="w-full h-14 rounded-2xl bg-[#3B82F6] text-white font-bold text-lg shadow-lg" onClick={() => setStep('data')}>
              Confirmar Itens e Continuar
            </Button>
          </div>
        )}

        {step === 'data' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E9ECEF] space-y-6">
              <div className="flex items-center gap-2 text-[#15171A]">
                <User className="h-5 w-5 text-[#3B82F6]" />
                <h2 className="text-lg font-bold">Dados do Comprador</h2>
              </div>
              <div className="grid gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#A1A7AE]">NOME COMPLETO</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">WHATSAPP</Label>
                    <Input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">CPF</Label>
                    <Input value={cpf} onChange={e => setCpf(e.target.value)} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#A1A7AE]">E-MAIL</Label>
                  <Input value={email} onChange={e => setEmail(e.target.value)} type="email" className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E9ECEF] space-y-6">
              <div className="flex items-center gap-2 text-[#15171A]">
                <MapPin className="h-5 w-5 text-[#3B82F6]" />
                <h2 className="text-lg font-bold">Endereço de Entrega</h2>
              </div>
              <div className="grid gap-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-1 space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">CEP</Label>
                    <Input 
                      value={cep} 
                      onChange={e => {
                        const v = e.target.value.replace(/\D/g, "").slice(0, 8);
                        const masked = v.length > 5 ? `${v.slice(0, 5)}-${v.slice(5)}` : v;
                        setCep(masked);
                        if (v.length === 8) {
                          fetch(`https://viacep.com.br/ws/${v}/json/`)
                            .then(r => r.json())
                            .then(j => {
                              if (j.erro) return;
                              setStreet(j.logradouro || "");
                              setNeighborhood(j.bairro || "");
                              setCity(j.localidade || "");
                              setState(j.uf || "");
                            });
                        }
                      }} 
                      placeholder="00000-000"
                      className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" 
                    />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">CIDADE</Label>
                    <Input value={city} onChange={e => setCity(e.target.value)} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">RUA</Label>
                    <Input value={street} onChange={e => setStreet(e.target.value)} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                  </div>
                  <div className="col-span-1 space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">NÚMERO</Label>
                    <Input value={number} onChange={e => setNumber(e.target.value)} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">BAIRRO</Label>
                    <Input value={neighborhood} onChange={e => setNeighborhood(e.target.value)} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#A1A7AE]">ESTADO (UF)</Label>
                    <Input value={state} onChange={e => setState(e.target.value)} maxLength={2} className="h-12 border-[#E9ECEF] rounded-xl focus:ring-[#1683F7]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <Button variant="outline" className="flex-1 h-14 rounded-2xl border-[#E9ECEF]" onClick={() => setStep('summary')}>Voltar</Button>
              <Button className="flex-2 h-14 rounded-2xl bg-[#3B82F6] text-white font-bold px-10 shadow-lg" onClick={() => setStep('payment')}>Ir para Pagamento</Button>
            </div>
          </div>
        )}

        {step === 'payment' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E9ECEF] space-y-6">
              <div className="flex items-center gap-2 text-[#15171A]">
                <CreditCard className="h-5 w-5 text-[#3B82F6]" />
                <h2 className="text-lg font-bold">Forma de Pagamento</h2>
              </div>
              <RadioGroup value={paymentMethod} onValueChange={(v: any) => setPaymentMethod(v)} className="grid grid-cols-2 gap-4">
                <div className={`border-2 rounded-2xl p-4 cursor-pointer transition-all ${paymentMethod === 'pix' ? 'border-[#1683F7] bg-[#3B82F6]/5' : 'border-[#E9ECEF]'}`} onClick={() => setPaymentMethod('pix')}>
                  <RadioGroupItem value="pix" id="pix" className="sr-only" />
                  <Label htmlFor="pix" className="cursor-pointer font-bold flex flex-col items-center gap-2">
                    <span className="text-[#3B82F6]">Pix</span>
                    <span className="text-[10px] text-[#A1A7AE]">Pagamento instantâneo</span>
                  </Label>
                </div>
                <div className={`border-2 rounded-2xl p-4 cursor-pointer transition-all ${paymentMethod === 'cartao' ? 'border-[#1683F7] bg-[#3B82F6]/5' : 'border-[#E9ECEF]'}`} onClick={() => setPaymentMethod('cartao')}>
                  <RadioGroupItem value="cartao" id="cartao" className="sr-only" />
                  <Label htmlFor="cartao" className="cursor-pointer font-bold flex flex-col items-center gap-2">
                    <span className="text-[#3B82F6]">Cartão de Crédito</span>
                    <span className="text-[10px] text-[#A1A7AE]">Até 12x com taxas</span>
                  </Label>
                </div>
              </RadioGroup>

              {paymentMethod === 'cartao' && settings && (
                <div className="space-y-3 p-4 bg-[#F8F9FA] rounded-2xl border border-[#E9ECEF]">
                  <Label className="text-xs font-bold text-[#A1A7AE] uppercase">Escolha as Parcelas</Label>
                  <Select value={String(installments)} onValueChange={(v) => setInstallments(Number(v))}>
                    <SelectTrigger className="h-12 rounded-xl border-[#E9ECEF] bg-white text-[#15171A]">
                      <SelectValue placeholder="Selecione o número de parcelas" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#E9ECEF] bg-white">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => {
                        const feeKey = `feeCredit${n}x` as keyof typeof settings;
                        const fee = Number(settings[feeKey] ?? 0);
                        const parcelTotal = (order.total * (1 + fee / 100)) / n;
                        const label = n === 1 ? "À vista" : `${n}x`;
                        return (
                          <SelectItem key={n} value={String(n)} className="text-sm">
                            {label} de {brl(parcelTotal)}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <Button variant="outline" className="flex-1 h-14 rounded-2xl border-[#E9ECEF]" onClick={() => setStep('data')}>Voltar</Button>
              <Button className="flex-2 h-14 rounded-2xl bg-[#3B82F6] text-white font-bold px-10 shadow-lg" onClick={handleConfirm}>Finalizar Pedido</Button>
            </div>
          </div>
        )}

        {step === 'success' && (
          <div className="flex flex-col items-center justify-center py-12 space-y-6 animate-in zoom-in-95 fade-in">
            <div className="h-20 w-20 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="h-12 w-12 text-green-500" />
            </div>
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-bold text-[#15171A]">Pedido Confirmado!</h1>
              <p className="text-[#A1A7AE]">O vendedor foi notificado e entrará em contato em breve.</p>
            </div>
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E9ECEF] w-full max-w-sm text-center">
              <div className="text-xs text-[#A1A7AE] uppercase font-bold tracking-widest mb-1">CÓDIGO DO PEDIDO</div>
              <div className="text-xl font-bold text-[#3B82F6]">#{order.id.slice(0, 8).toUpperCase()}</div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
