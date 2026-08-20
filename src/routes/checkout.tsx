import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, Loader2, MessageCircle, ShieldCheck, Truck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cartStorage } from "@/services/storage";
import { parseCartKey, type Product } from "@/types";
import { brl, digitsOnly, isValidCPF, maskCEP, maskCPF, maskPhone, normalizeText } from "@/utils/format";
import { useProducts, useMyClient, useMyClientMutations, useDeliveryRules, useDeliveryBase, useAppSettings } from "@/hooks/useDb";
import { syncToGoogleContacts } from "@/lib/google-contacts.functions";

import { useAuth } from "@/hooks/useAuth";
import { createOrder, ensureMyClient, type DeliveryConfig } from "@/services/db";
import { INSURANCE_RATE, SHIPPING_STANDARD, STORE_WHATSAPP } from "@/config/store";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — finalize seu pedido | Auravit" },
      { name: "description", content: "Confirme seus dados, endereço de entrega e finalize o pedido pelo WhatsApp com segurança." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Checkout — Auravit" },
      { property: "og:description", content: "Confirme seus dados e finalize o pedido Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CheckoutPage,
});

const schema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo").max(120),
  email: z.string().trim().email("E-mail inválido").max(160),
  phone: z.string().refine((v) => digitsOnly(v).length >= 10, "Telefone inválido"),
  cpf: z.string().refine(isValidCPF, "CPF inválido"),
  cep: z.string().refine((v) => digitsOnly(v).length === 8, "CEP inválido"),
  street: z.string().trim().min(3, "Informe a rua/logradouro").max(160),
  number: z.string().trim().min(1, "Informe o número").max(20),
  complement: z.string().trim().max(80).optional().or(z.literal("")),
  district: z.string().trim().min(2, "Informe o bairro").max(80),
  city: z.string().trim().min(2, "Informe a cidade").max(80),
  state: z.string().trim().length(2, "UF inválida"),
});

type Line = {
  key: string; product: Product; variant: "unit" | "box";
  qty: number; unitPrice: number; displayName: string;
};

function CheckoutPage() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const { data: products = [] } = useProducts(true);
  const { data: myClient } = useMyClient();
  const { update: updateMyClient } = useMyClientMutations();
  const { data: deliveryRules = [] } = useDeliveryRules();
  const { data: deliveryBase } = useDeliveryBase();
  const { data: appSettings } = useAppSettings();

  const [cart, setCart] = useState<Record<string, number>>({});
  useEffect(() => {
    setCart(cartStorage.get());
    const handler = () => setCart(cartStorage.get());
    window.addEventListener("auravit:auravit:cart", handler as EventListener);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("auravit:auravit:cart", handler as EventListener);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");
  const [insurance, setInsurance] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shippingMethod, setShippingMethod] = useState<"standard" | "motoboy">("standard");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "cartao" | "debito" | "dinheiro">("pix");
  const [installments, setInstallments] = useState(1);
  const [installmentsOpen, setInstallmentsOpen] = useState(true);


  // Persistence for buyer data
  useEffect(() => {
    const saved = localStorage.getItem("auravit:checkout:buyer");
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.name) setName(data.name);
        if (data.email) setEmail(data.email);
        if (data.phone) setPhone(data.phone);
        if (data.cpf) setCpf(data.cpf);
        // Also restore address if available
        if (data.cep) setCep(data.cep);
        if (data.street) setStreet(data.street);
        if (data.number) setNumber(data.number);
        if (data.complement) setComplement(data.complement);
        if (data.district) setDistrict(data.district);
        if (data.city) setCity(data.city);
        if (data.uf) setUf(data.uf);
      } catch (e) {
        console.error("Error loading saved buyer data", e);
      }
    }
  }, []);

  useEffect(() => {
    const data = { name, email, phone, cpf, cep, street, number, complement, district, city, uf };
    localStorage.setItem("auravit:checkout:buyer", JSON.stringify(data));
  }, [name, email, phone, cpf, cep, street, number, complement, district, city, uf]);


  useEffect(() => {
    if (session?.user?.email) setEmail((e) => e || session.user.email || "");
    if (myClient) {
      setName((n) => n || myClient.name || "");
      setPhone((p) => p || (myClient.whatsapp ? maskPhone(myClient.whatsapp) : ""));
      return;
    }
    if (session?.user) {
      const meta = (session.user.user_metadata ?? {}) as { name?: string; full_name?: string; whatsapp?: string; phone?: string };
      const fallbackName = meta.name || meta.full_name || (session.user.email ? session.user.email.split("@")[0] : "");
      const fallbackPhone = meta.whatsapp || meta.phone || "";
      if (fallbackName) setName((n) => n || fallbackName);
      if (fallbackPhone) setPhone((p) => p || maskPhone(fallbackPhone));
    }
  }, [myClient, session]);

  /** Preenchimento automático do endereço (ViaCEP) assim que o CEP tiver 8 dígitos. */
  const lookupCep = async (value: string) => {
    const d = digitsOnly(value);
    if (d.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      if (!res.ok) throw new Error("cep");
      const j = (await res.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (j.erro) { return; }
      setStreet(j.logradouro || "");
      setDistrict(j.bairro || "");
      setCity(j.localidade || "");
      setUf((j.uf || "").toUpperCase());

      // Attempt to get coordinates for better delivery calculation
      const address = `${j.logradouro}, ${j.localidade}, ${j.uf}`;
      fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`)
        .then(res => res.json())
        .then(geoData => {
          if (geoData && geoData[0]) {
            setCustomerLat(Number(geoData[0].lat));
            setCustomerLng(Number(geoData[0].lon));
          }
        })
        .catch(() => {});
    } catch {
      // Silence errors
    } finally { setCepLoading(false); }
  };


  const onCepChange = (raw: string) => {
    const masked = maskCEP(raw);
    setCep(masked);
    if (digitsOnly(masked).length === 8) void lookupCep(masked);
  };

  const lines: Line[] = useMemo(() => {
    return Object.entries(cart).map(([key, qty]) => {
      const { productId, variant } = parseCartKey(key);
      const product = products.find((x) => x.id === productId);
      if (!product) return null;
      const isAmpoule = variant === "unit" && !!product.ampoulePrice;
      const unitPrice = isAmpoule ? (product.ampoulePrice ?? 0) : product.price;
      return {
        key, product, variant: isAmpoule ? "unit" : "box", qty, unitPrice,
        displayName: isAmpoule ? `${product.name} · Ampola` : `${product.name} · Caixa`,
      } as Line;
    }).filter(Boolean) as Line[];
  }, [cart, products]);

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const [customerLat, setCustomerLat] = useState<number | null>(null);
  const [customerLng, setCustomerLng] = useState<number | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Update customer coordinates when address changes
  useEffect(() => {
    const d = digitsOnly(cep);
    if (d.length !== 8) return;
    
    const lookupCoords = async () => {
      if (!street || !city || !uf) return;
      setIsGeocoding(true);
      try {
        const address = `${street}, ${number || ""}, ${district}, ${city}, ${uf}, Brasil`;
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`);
        const data = await res.json();
        
        if (data && data[0]) {
          setCustomerLat(Number(data[0].lat));
          setCustomerLng(Number(data[0].lon));
        } else {
          // Try without number if specific fails
          const res2 = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(`${street}, ${city}, ${uf}, Brasil`)}&limit=1`);
          const data2 = await res2.json();
          if (data2 && data2[0]) {
            setCustomerLat(Number(data2[0].lat));
            setCustomerLng(Number(data2[0].lon));
          }
        }
      } catch (e) {
        console.error("Geocoding error:", e);
      } finally {
        setIsGeocoding(false);
      }
    };

    const timer = setTimeout(lookupCoords, 1000);
    return () => clearTimeout(timer);
  }, [cep, street, number, district, city, uf]);

  const motoboyFee = useMemo(() => {
    const normalizedCity = normalizeText(city);
    const normalizedDistrict = normalizeText(district);
    const fullAddressText = normalizeText(`${street} ${district} ${city}`);
    
    if (!normalizedCity) return 0;

    const activeRules = deliveryRules.filter(r => r.isActive);
    
    // 1. Priority: Specific Regional Overrides (Bairro/Região)
    const regionalOverride = activeRules
      .filter(r => r.region)
      .find(r => {
        const reg = normalizeText(r.region!);
        if (normalizeText(r.city) !== normalizedCity) return false;
        return fullAddressText.includes(reg) || normalizedDistrict.includes(reg);
      });

    if (regionalOverride) return regionalOverride.fee;

    // 2. Distance-based Calculation (Base + KM * Distance)
    if (deliveryBase?.latitude && deliveryBase?.longitude && customerLat && customerLng) {
      const distance = calculateDistance(deliveryBase.latitude, deliveryBase.longitude, customerLat, customerLng);
      const estimatedRoadDistance = distance * 1.3;
      const calcFee = (deliveryBase.baseFee || 0) + (estimatedRoadDistance * (deliveryBase.kmRate || 0));
      return Math.max(calcFee, deliveryBase.minFee || 0);
    }

    // 3. Fallback: Fixed City-wide Rule
    const cityRule = activeRules.find(r => normalizeText(r.city) === normalizedCity && !r.region);
    if (cityRule) return cityRule.fee;

    return 0;
  }, [deliveryRules, deliveryBase, city, district, street, customerLat, customerLng]);

  const motoboyAvailable = useMemo(() => {
    const normalizedCity = normalizeText(city);
    const hasCityRule = deliveryRules.some(r => r.isActive && normalizeText(r.city) === normalizedCity);
    const hasDistanceConfig = !!(deliveryBase?.latitude && deliveryBase?.longitude && deliveryBase.kmRate > 0);
    return motoboyFee > 0 || hasCityRule || (hasDistanceConfig && isGeocoding);
  }, [motoboyFee, deliveryRules, city, deliveryBase, isGeocoding]);


  useEffect(() => {
    if (!motoboyAvailable && shippingMethod === "motoboy") {
      setShippingMethod("standard");
    }
  }, [motoboyAvailable, shippingMethod]);


  const shipping = shippingMethod === "motoboy" ? motoboyFee : SHIPPING_STANDARD;

  const insuranceFee = insurance ? subtotal * INSURANCE_RATE : 0;
  const total = subtotal + shipping + insuranceFee;

  const openWhatsApp = (message: string) => {
    const text = encodeURIComponent(message);
    const phone = STORE_WHATSAPP ? digitsOnly(STORE_WHATSAPP) : "";
    
    // Usamos api.whatsapp.com/send para maior compatibilidade com caracteres especiais e emojis
    const url = phone 
      ? `https://api.whatsapp.com/send?phone=${phone}&text=${text}`
      : `https://api.whatsapp.com/send?text=${text}`;
    
    window.open(url, "_blank");
  };


  const submit = async () => {
    if (authLoading) return;
    if (!session) { navigate({ to: "/auth" }); return; }
    const parsed = schema.safeParse({ name, email, phone, cpf, cep, street, number, complement, district, city, state: uf });
    if (!parsed.success) return;
    if (lines.length === 0) return;
    setBusy(true);
    try {
      const client = myClient ?? await ensureMyClient({ name: parsed.data.name, whatsapp: parsed.data.phone });
      // Persiste a ficha completa do cliente (CPF, e-mail e endereço) no cadastro.
      await updateMyClient.mutateAsync({
        name: parsed.data.name,
        whatsapp: parsed.data.phone,
        email: parsed.data.email,
        cpf: parsed.data.cpf,
        cep: parsed.data.cep,
        street: parsed.data.street,
        number: parsed.data.number,
        complement: parsed.data.complement ?? "",
        neighborhood: parsed.data.district,
        city: parsed.data.city,
        state: parsed.data.state,
      });

      const address =
        `${parsed.data.street}, ${parsed.data.number}` +
        `${parsed.data.complement ? ` - ${parsed.data.complement}` : ""}` +
        ` - ${parsed.data.district}, ${parsed.data.city}/${parsed.data.state} - CEP ${parsed.data.cep}`;

      const notes = [
        `E-mail: ${parsed.data.email}`,
        `CPF: ${parsed.data.cpf}`,
        `Endereço: ${address}`,
        `Frete: ${shippingMethod === "motoboy" ? "🏍️ Motoboy" : "📦 Padrão"} (${shipping === 0 ? "Grátis" : brl(shipping)})`,
        `Seguro de envio: ${insurance ? `Sim (+10% = ${brl(insuranceFee)})` : "Não"}`,
      ].join("\n");

      const created = await createOrder({
        clientId: client.id,
        clientName: parsed.data.name,
        clientPhone: parsed.data.phone,
        discountType: "none",
        discountValue: 0,
        deliveryFee: shipping + insuranceFee,
        notes: notes,
        status: "confirmed",
        paymentMethod: paymentMethod === "cartao" ? "cartao" : paymentMethod as any,
        items: lines.map((l) => {
          const units = l.variant === "box" ? (l.product.unitsPerBox ?? 1) : 1;
          return {
            productId: l.product.id,
            name: l.displayName,
            price: l.unitPrice,
            quantity: l.qty,
            dosesPerUnit: (l.product.dosesPerUnit ?? 1) * units,
            weeksPerDose: l.product.weeksPerDose ?? 1,
            variant: l.variant,
            itemDiscountType: "none" as const,
            itemDiscountValue: 0,
          };
        }),
      });

      // Sincroniza dados completos no fechamento do pedido
      syncToGoogleContacts({ 
        data: { 
          name: parsed.data.name, 
          phone: digitsOnly(parsed.data.phone),
          email: parsed.data.email,
          notes: `Endereço: ${address}\nCPF: ${parsed.data.cpf}`
        } 
      }).catch(console.error);


      const paymentLabel = paymentMethod === "pix" ? "Pix" : 
                            paymentMethod === "cartao" ? `Cartão de Crédito (${installments}x)` :
                            paymentMethod === "debito" ? "Cartão de Débito" : "Dinheiro";

      let message = "";
      const template = created?.whatsapp_template || appSettings?.whatsappTemplate;

      if (template) {
        message = template
          .replace(/{numero_do_pedido}/g, created?.id ? created.id.slice(0, 8).toUpperCase() : "NOVO")
          .replace(/{lista_de_itens}/g, lines.map((l) => `• ${l.qty}x ${l.displayName}`).join("\n"))
          .replace(/{subtotal}/g, brl(subtotal))
          .replace(/{frete}/g, brl(shipping + insuranceFee))
          .replace(/{total}/g, brl(total))
          .replace(/{forma_de_pagamento}/g, paymentLabel);
      } else {
        message = [
          "Quero finalizar meu pedido! 🛍️",
          "",
          `📦 *Pedido #${created?.id ? created.id.slice(0, 8).toUpperCase() : "NOVO"}*`,
          "",
          "*Itens:*",
          lines.map((l) => `• ${l.qty}x ${l.displayName}`).join("\n"),
          "",
          `💰 *Subtotal:* ${brl(subtotal)}`,
          `🚚 *Frete:* ${brl(shipping + insuranceFee)}`,
          `💳 *Total:* ${brl(total)}`,
          "",
          `*Forma de pagamento:* ${paymentLabel}`,
        ].join("\n");
      }


      openWhatsApp(message);
      // toast.success removed
      cartStorage.set({});
      navigate({ to: "/obrigado", search: { order: created?.id, total } });
    } catch (e: any) {
      console.error("Checkout error:", e);
      toast.error("A conexão com o WhatsApp foi recusada. Tente novamente ou entre em contato conosco.");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 sticky top-0 z-30 backdrop-blur-md">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" aria-label="Voltar ao catálogo"><Logo /></Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Continuar comprando
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <h1 className="font-display text-2xl sm:text-3xl text-foreground">Checkout</h1>
        <p className="mt-1 text-sm text-muted-foreground">Confirme seus dados e o endereço de entrega para finalizar.</p>

        {lines.length === 0 ? (
          <div className="surface mt-8 rounded-3xl p-10 text-center border-dashed border-border bg-muted/50">
            <p className="font-display text-lg text-foreground">Seu carrinho está vazio</p>
            <Button asChild className="mt-4"><Link to="/">Ver catálogo</Link></Button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
            <div className="space-y-6">
              <section className="surface space-y-3 rounded-3xl p-5 border border-border">
                <h2 className="font-display text-base font-semibold text-foreground">Dados do comprador</h2>
                <div>
                  <Label htmlFor="ck-name">Nome completo</Label>
                  <Input id="ck-name" value={name} autoComplete="name" onChange={(e) => setName(e.target.value)} placeholder="Seu nome completo" />
                </div>
                <div>
                  <Label htmlFor="ck-email">E-mail</Label>
                  <Input id="ck-email" type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ck-phone">Telefone (WhatsApp)</Label>
                    <Input id="ck-phone" value={phone} inputMode="tel" autoComplete="tel"
                      onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 99999-9999" />
                  </div>
                  <div>
                    <Label htmlFor="ck-cpf">CPF</Label>
                    <Input id="ck-cpf" value={cpf} inputMode="numeric" onChange={(e) => setCpf(maskCPF(e.target.value))} placeholder="000.000.000-00" />
                  </div>
                </div>
              </section>

              <section className="surface space-y-3 rounded-3xl p-5 border border-border">
                <h2 className="font-display text-base font-semibold text-foreground">Endereço de entrega</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ck-cep">CEP</Label>
                    <div className="relative">
                      <Input id="ck-cep" value={cep} inputMode="numeric" autoComplete="postal-code"
                        onChange={(e) => onCepChange(e.target.value)}
                        onBlur={(e) => void lookupCep(e.target.value)} placeholder="00000-000" />
                      {cepLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">Digite o CEP e preenchemos o endereço automaticamente.</p>
                  </div>
                  <div>
                    <Label htmlFor="ck-number">Número</Label>
                    <Input id="ck-number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="123" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="ck-street">Rua / Logradouro</Label>
                  <Input id="ck-street" value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Av. Paulista" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ck-comp">Complemento</Label>
                    <Input id="ck-comp" value={complement} onChange={(e) => setComplement(e.target.value)} placeholder="Apto 42 (opcional)" />
                  </div>
                  <div>
                    <Label htmlFor="ck-district">Bairro</Label>
                    <Input id="ck-district" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Centro" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                  <div>
                    <Label htmlFor="ck-city">Cidade</Label>
                    <Input id="ck-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="São Paulo" />
                  </div>
                  <div>
                    <Label htmlFor="ck-uf">Estado</Label>
                    <Input id="ck-uf" value={uf} maxLength={2} onChange={(e) => setUf(e.target.value.toUpperCase())} placeholder="SP" />
                  </div>
                </div>
              </section>

              <section className="surface space-y-4 rounded-3xl p-5 border border-border">
                <h2 className="font-display text-base font-semibold text-foreground">Entrega e opções</h2>

                <div className="rounded-2xl border border-border bg-muted/50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground/80"><Truck className="h-4 w-4 text-muted-foreground" /> Prazo para rastreio</div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Enviamos o código de rastreio em até 48 horas após a confirmação do pagamento. Acompanhe seu pedido em tempo real!
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className="text-muted-foreground">Tipo de Frete{"\n"}</Label>
                  <div className="grid gap-2">
                    <button
                      type="button"
                      onClick={() => setShippingMethod("standard")}
                      className={`flex items-center justify-between rounded-2xl border p-4 transition ${
                        shippingMethod === "standard"
                          ? "border-primary bg-primary/5 shadow-sm"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      <div className="text-left">
                        <div className="text-sm font-medium text-foreground/80">📦 Envio por Transportadora</div>
                        <div className="text-xs text-muted-foreground">{"\n"}</div>
                      </div>
                      <div className="font-display text-sm font-semibold tabular-nums text-foreground/80">{brl(SHIPPING_STANDARD)}</div>
                    </button>

                    {motoboyAvailable && (
                      <button
                        type="button"
                        onClick={() => setShippingMethod("motoboy")}
                        className={`flex items-center justify-between rounded-2xl border p-4 transition ${
                          shippingMethod === "motoboy"
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border hover:bg-muted"
                        }`}
                      >
                        <div className="text-left">
                          <div className="flex items-center gap-1.5 text-sm font-medium text-foreground/80">
                            <Truck className="h-4 w-4 text-muted-foreground" /> 🏍️ Motoboy
                          </div>
                          <div className="text-xs text-muted-foreground">Disponível para {city}</div>
                        </div>
                        <div className="font-display text-sm font-semibold tabular-nums text-foreground/80">
                          {motoboyFee === 0 ? "Grátis" : brl(motoboyFee)}
                        </div>
                      </button>
                    )}
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-4 hover:bg-muted transition">
                  <Checkbox checked={insurance} onCheckedChange={(v) => setInsurance(!!v)} className="mt-0.5" />
                  <span className="text-xs">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-foreground/80"><ShieldCheck className="h-4 w-4 text-muted-foreground" /> Adicionar seguro de envio (+10%)</span>
                    <span className="mt-1 block text-muted-foreground">
                      Seguro de envio que garante cobertura em caso de extravio, dano ou problemas na entrega.
                      Pedidos sem seguro são de responsabilidade do comprador — não nos responsabilizamos por problemas no transporte.
                    </span>
                  </span>
                </label>
                <section className="space-y-4 rounded-3xl p-5 bg-muted/30 border border-border">
                  <h2 className="font-display text-base font-semibold text-foreground">Forma de Pagamento</h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { id: "pix", label: "Pix", icon: "📱" },
                      { id: "cartao", label: "Crédito", icon: "💳" },
                      { id: "debito", label: "Débito", icon: "💳" },
                      { id: "dinheiro", label: "Dinheiro", icon: "💵" },
                    ].map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id as any)}
                      className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition ${
                        paymentMethod === method.id
                          ? "border-primary bg-primary/5 shadow-sm"
                          : "border-border hover:bg-muted"
                      }`}
                      >
                        <span className="text-xl">{method.icon}</span>
                        <span className="text-xs font-medium text-foreground/80">{method.label}</span>
                      </button>
                    ))}
                  </div>

                  {paymentMethod === "cartao" && (
                    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 animate-in fade-in slide-in-from-top-2 duration-300">
                      <details className="group" open={installmentsOpen} onToggle={(e) => setInstallmentsOpen((e.target as HTMLDetailsElement).open)}>
                        <summary className="flex cursor-pointer items-center justify-between list-none outline-none">

                          <Label className="cursor-pointer text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                            {installments > 1 ? `Parcelas: ${installments}x` : "Selecione o número de parcelas"}
                          </Label>
                          <ChevronDown className="h-3 w-3 text-muted-foreground/40 transition-transform group-open:rotate-180" />
                        </summary>
                        
                        <div className="grid gap-1 mt-3">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                            const feeKey = `feeCredit${n}x` as keyof typeof appSettings;
                            const feeRate = (appSettings as any)?.[feeKey] ?? 0;
                            const totalComTaxa = total / (1 - (feeRate / 100));
                            const valorParcela = totalComTaxa / n;
                            const isSelected = installments === n;
                            
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() => {
                                  setInstallments(n);
                                  setInstallmentsOpen(false);
                                }}

                              className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm transition-all ${
                                isSelected 
                                  ? "bg-primary/10 text-primary font-semibold shadow-sm" 
                                  : "text-muted-foreground hover:bg-muted"
                              }`}
                              >
                                <span>{n}x de {brl(valorParcela)}</span>
                                {isSelected && <ShieldCheck className="h-4 w-4 text-primary/60" />}
                              </button>
                            );
                          })}
                        </div>
                      </details>
                    </div>
                  )}
                </section>
              </section>
            </div>

            <aside className="lg:sticky lg:top-6 lg:h-fit">
              <div className="surface rounded-3xl p-5 border border-border">
                <h2 className="font-display text-base font-semibold text-foreground">Resumo do pedido</h2>
                <ul className="mt-3 space-y-2">
                  {lines.map((l) => (
                    <li key={l.key} className="flex items-start justify-between gap-3 text-sm">
                      <span className="min-w-0 text-foreground/80"><span className="tabular-nums text-muted-foreground">{l.qty}x</span> {l.displayName}</span>
                      <span className="shrink-0 font-display font-semibold tabular-nums text-foreground/90">{brl(l.unitPrice * l.qty)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums text-foreground/80">{brl(subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">{shippingMethod === "motoboy" ? "Frete motoboy" : "Frete padrão"}</span><span className="tabular-nums text-foreground/80">{shipping === 0 ? "Grátis" : brl(shipping)}</span></div>
                  {insurance && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Seguro de envio (10%)</span><span className="tabular-nums text-foreground/80">{brl(insuranceFee)}</span></div>
                  )}
                  <div className="flex items-center justify-between border-t border-border pt-2">
                    <span className="font-medium text-muted-foreground">Total</span>
                    <span className="font-display text-xl font-bold tabular-nums text-foreground">{brl(total)}</span>
                  </div>
                </div>

                {!session && !authLoading ? (
                  <Button onClick={() => navigate({ to: "/auth" })} variant="outline" className="mt-4 w-full">
                    Entrar / criar conta
                  </Button>
                ) : (
                  <Button onClick={submit} disabled={busy} className="mt-4 w-full shadow-lg">
                    {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <MessageCircle className="mr-1.5 h-4 w-4" />}
                    Finalizar via WhatsApp
                  </Button>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
