import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, CreditCard, Loader2, MapPin, MessageCircle, QrCode, ShieldCheck, Truck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { cartStorage } from "@/services/storage";
import { parseCartKey, type Product } from "@/types";
import { brl, digitsOnly, isValidCPF, maskCEP, maskCPF, maskPhone, normalizeText } from "@/utils/format";
import { useProducts, useMyClient, useMyClientMutations, useDeliveryRules, useDeliveryBase, useAppSettings } from "@/hooks/useDb";
import { syncToGoogleContacts } from "@/lib/google-contacts.functions";

import { useAuth } from "@/hooks/useAuth";
import { createOrder, ensureMyClient, type DeliveryConfig } from "@/services/db";
import { SHIPPING_STANDARD, STORE_WHATSAPP } from "@/config/store";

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
  
  const [cepLoading, setCepLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mobileSummary, setMobileSummary] = useState(false);

  const [shippingMethod, setShippingMethod] = useState<"standard" | "motoboy">("standard");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "cartao">("pix");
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

      // Geocoding removed as per new Motoboy delivery logic (city-based only)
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
  

  const motoboyRule = useMemo(() => {
    const normalizedCity = normalizeText(city);
    if (!normalizedCity) return null;
    const cityRules = deliveryRules.filter(r => r.isActive && normalizeText(r.city) === normalizedCity);
    const normalizedDistrict = normalizeText(district);
    const districtRule = normalizedDistrict
      ? cityRules.find(r => r.region && normalizeText(r.region) === normalizedDistrict)
      : null;
    return districtRule ?? cityRules.find(r => !r.region) ?? null;
  }, [deliveryRules, city, district]);

  const motoboyFee = useMemo(() => {
    return motoboyRule ? motoboyRule.fee : 0;
  }, [motoboyRule]);

  const motoboyAvailable = useMemo(() => !!motoboyRule, [motoboyRule]);


  useEffect(() => {
    if (!motoboyAvailable && shippingMethod === "motoboy") {
      setShippingMethod("standard");
    }
  }, [motoboyAvailable, shippingMethod]);


  // Cidades cadastradas: transportadora com frete grátis. Demais cidades: frete padrão.
  const standardShipping = motoboyAvailable ? 0 : SHIPPING_STANDARD;
  const shipping = shippingMethod === "motoboy" ? motoboyFee : standardShipping;

  const total = subtotal + shipping;
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);

  /** Taxa (%) da operadora para o número de parcelas escolhido. */
  const creditFeeRate = useMemo(() => {
    const key = `feeCredit${installments}x` as const;
    const rate = Number((appSettings as any)?.[key] ?? 0);
    return Number.isFinite(rate) ? rate : 0;
  }, [appSettings, installments]);

  const isCredit = paymentMethod === "cartao";
  /** Total efetivamente cobrado: no crédito, embute os juros da operadora. */
  const payableTotal = useMemo(() => {
    if (!isCredit || creditFeeRate <= 0) return total;
    return total / (1 - creditFeeRate / 100);
  }, [isCredit, creditFeeRate, total]);
  const creditSurcharge = Math.max(0, payableTotal - total);
  const installmentValue = payableTotal / Math.max(1, installments);

  const priceFor = (n: number) => {
    const rate = Number((appSettings as any)?.[`feeCredit${n}x`] ?? 0) || 0;
    const t = rate > 0 ? total / (1 - rate / 100) : total;
    return { totalWithFee: t, perInstallment: t / n };
  };


  const openWhatsApp = (message: string) => {
    const text = encodeURIComponent(message);
    const phone = STORE_WHATSAPP ? digitsOnly(STORE_WHATSAPP) : "";
    
    // Usamos api.whatsapp.com/send para maior compatibilidade com caracteres especiais e emojis
    const url = phone 
      ? `https://wa.me/${phone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    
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
        `Frete: ${shippingMethod === "motoboy" ? "🏍️ Motoboy" : "📦 Padrão"} (${shippingMethod === "motoboy" && shipping === 0 ? "Consulte" : (shipping === 0 ? "Grátis" : brl(shipping))})`,
        ...(isCredit && creditSurcharge > 0
          ? [`Acréscimo cartão (${installments}x): ${brl(creditSurcharge)}`, `Total no crédito: ${brl(payableTotal)}`]
          : []),
      ].join("\n");

      const created = await createOrder({
        clientId: client.id,
        clientName: parsed.data.name,
        clientPhone: parsed.data.phone,
        discountType: "none",
        discountValue: 0,
        deliveryFee: shipping,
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


      const paymentLabel = paymentMethod === "pix"
        ? "Pix"
        : `Cartão de Crédito (${installments}x de ${brl(installmentValue)})`;

      let message = "";
      const template = created?.whatsapp_template || appSettings?.whatsappTemplate;

      if (template) {
        message = template
          .replace(/{numero_do_pedido}/g, created?.id ? created.id.slice(0, 8).toUpperCase() : "NOVO")
          .replace(/{lista_de_itens}/g, lines.map((l) => `• ${l.qty}x ${l.displayName}`).join("\n"))
          .replace(/{subtotal}/g, brl(subtotal))
          .replace(/{frete}/g, brl(shipping))
          .replace(/{total}/g, brl(payableTotal))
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
          `🚚 *Frete:* ${brl(shipping)}`,
          ...(isCredit && creditSurcharge > 0 ? [`💳 *Acréscimo cartão (${installments}x):* ${brl(creditSurcharge)}`] : []),
          `💳 *Total:* ${brl(payableTotal)}`,
          "",
          `*Forma de pagamento:* ${paymentLabel}`,
        ].join("\n");
      }


      openWhatsApp(message);
      // toast.success removed
      cartStorage.set({});
      navigate({ to: "/minha-conta" });
    } catch (e: any) {
      console.error("Checkout error:", e);
      toast.error("A conexão com o WhatsApp foi recusada. Tente novamente ou entre em contato conosco.");
    } finally { setBusy(false); }
  };

  return (
    <div className="page-aurora min-h-screen text-foreground selection:bg-primary/20">
      <header className="glass-surface sticky top-0 z-30 !rounded-none !border-x-0 !border-t-0">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" aria-label="Voltar ao catálogo"><Logo /></Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Continuar comprando
          </Link>
        </div>
      </header>

      <div className="sticky top-[69px] z-20 border-b border-white/50 bg-white/60 backdrop-blur-xl">
        <div className="container mx-auto max-w-6xl px-4 py-2.5">
          <ol className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground sm:justify-start sm:gap-3">
            {["Dados", "Endereço", "Pagamento"].map((label, i) => (
              <li key={label} className="flex min-w-0 items-center gap-2">
                <span className="brand-gradient-animated flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-[0_8px_18px_-6px_rgba(8,112,201,0.95)]">{i + 1}</span>
                <span className="truncate text-foreground/70">{label}</span>
                {i < 2 && <span className="hidden h-[2px] w-8 rounded-full bg-gradient-to-r from-primary/50 via-cyan-400/50 to-teal-400/50 sm:block" />}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <main className="container mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <div className="glass-surface relative overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.45),transparent_60%)] blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.32),transparent_60%)] blur-2xl" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.16),transparent_65%)] blur-3xl" />
          <div className="relative">
            <span className="brand-gradient-animated inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_12px_28px_-14px_rgba(8,112,201,0.95)]">
              <ShieldCheck className="h-3.5 w-3.5" /> Ambiente seguro
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Quase lá! <span className="brand-text-animated">Vamos finalizar?</span>
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
              Leva menos de 2 minutos. Confirme seus dados, escolha a entrega e a forma de pagamento — o resto a gente cuida por você no WhatsApp.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold">
              {["Atendimento humano", "Envio discreto", "Pagamento na confirmação"].map((t) => (
                <span key={t} className="brand-gradient-soft rounded-full border border-white/70 px-3 py-1 text-foreground/70 backdrop-blur">{t}</span>
              ))}
            </div>
          </div>
        </div>


        {lines.length === 0 ? (
          <div className="glass-surface mt-8 rounded-3xl p-12 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-primary/5 ring-1 ring-primary/10">
              <ShieldCheck className="h-9 w-9 text-primary/40" />
            </div>
            <p className="font-display text-lg font-bold text-foreground">Seu carrinho está vazio</p>
            <p className="mt-1 text-sm text-muted-foreground">Adicione produtos ao carrinho para continuar.</p>
            <Button asChild className="brand-cta mt-6 h-12 rounded-full px-8 font-bold"><Link to="/">Ver catálogo</Link></Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
            <div className="space-y-6">
              <section className="glass-surface space-y-4 rounded-3xl p-6 sm:p-7">
                <SectionHeader step={1} icon={UserRound} title="Seus dados" description="Só usamos para confirmar o pedido com você no WhatsApp." />

                <div>
                  <Label htmlFor="ck-name">Nome completo</Label>
                  <Input id="ck-name" value={name} autoComplete="name" onChange={(e) => setName(e.target.value)} placeholder="Seu nome completo" className="rounded-md" />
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

              <section className="glass-surface space-y-4 rounded-3xl p-6 sm:p-7">
                <SectionHeader step={2} icon={MapPin} title="Onde entregamos" description="Informe o CEP e completamos o endereço para você." />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ck-cep">CEP</Label>
                    <div className="relative">
                      <Input id="ck-cep" value={cep} inputMode="numeric" autoComplete="postal-code"
                        onChange={(e) => onCepChange(e.target.value)}
                        placeholder="00000-000" />
                      {cepLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
                    </div>
                    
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

              <section className="glass-surface space-y-4 rounded-3xl p-6 sm:p-7">
                <SectionHeader step={3} icon={Truck} title="Entrega e pagamento" description="Escolha como quer receber e como prefere pagar." />



                <div className="space-y-2.5">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Tipo de frete</Label>
                  <div className="grid gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShippingMethod("standard")}
                      className={`option-tile flex min-h-[68px] items-center justify-between gap-3 px-4 py-3.5 text-left ${
                        shippingMethod === "standard" ? "option-tile-active" : ""
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="brand-gradient-animated flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_12px_26px_-14px_rgba(8,112,201,0.95)]">
                          <Truck className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-foreground/90">Envio por transportadora</span>
                          <span className="block text-xs text-muted-foreground">
                            {standardShipping === 0 ? `Frete grátis para ${city}` : "Rastreio em até 48h após a confirmação"}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 font-display text-sm font-bold tabular-nums text-foreground">{standardShipping === 0 ? "Grátis" : brl(standardShipping)}</span>
                    </button>

                    {motoboyAvailable && (
                      <button
                        type="button"
                        onClick={() => setShippingMethod("motoboy")}
                        className={`option-tile flex min-h-[68px] items-center justify-between gap-3 px-4 py-3.5 text-left ${
                          shippingMethod === "motoboy" ? "option-tile-active" : ""
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="brand-gradient-animated flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_12px_26px_-14px_rgba(8,112,201,0.95)]">
                            <MapPin className="h-4 w-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-foreground/90">Entrega por motoboy</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {motoboyFee > 0 ? `Disponível para ${city}` : "Consulte o valor da taxa de entrega"}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 font-display text-sm font-bold tabular-nums text-foreground">
                          {motoboyFee === 0 ? "—" : brl(motoboyFee)}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <section className="space-y-3 rounded-2xl border border-white/60 bg-white/40 p-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Forma de pagamento</h2>


                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { id: "pix", label: "Pix", hint: "Sem taxa", Icon: QrCode },
                      { id: "cartao", label: "Crédito", hint: "Até 12x", Icon: CreditCard },
                    ].map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id as any)}
                        className={`option-tile flex h-[86px] flex-col items-center justify-center gap-1 ${
                          paymentMethod === method.id ? "option-tile-active" : ""
                        }`}
                      >
                        <method.Icon className={`h-5 w-5 ${paymentMethod === method.id ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="text-xs font-semibold text-foreground/85">{method.label}</span>
                        <span className="text-[10px] font-medium text-muted-foreground">{method.hint}</span>
                      </button>
                    ))}
                  </div>

                  {paymentMethod === "cartao" && (
                    <div className="space-y-3 rounded-2xl border border-white/70 bg-white/70 p-4 animate-in fade-in slide-in-from-top-2 duration-300">
                      <details className="group" open={installmentsOpen} onToggle={(e) => setInstallmentsOpen((e.target as HTMLDetailsElement).open)}>
                        <summary className="flex cursor-pointer list-none items-center justify-between outline-none">
                          <span className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Parcelamento</span>
                            <span className="block font-display text-sm font-bold text-foreground">
                              {installments}x de {brl(installmentValue)}
                            </span>
                          </span>
                          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-open:rotate-180" />
                        </summary>

                        <div className="mt-3 grid gap-1">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                            const { totalWithFee, perInstallment } = priceFor(n);
                            const isSelected = installments === n;
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() => { setInstallments(n); setInstallmentsOpen(false); }}
                                className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm transition-all ${
                                  isSelected
                                    ? "brand-gradient-soft font-semibold text-primary ring-1 ring-primary/25"
                                    : "text-muted-foreground hover:bg-white"
                                }`}
                              >
                                <span className="tabular-nums">{n}x de {brl(perInstallment)}</span>
                                <span className="text-[11px] tabular-nums text-muted-foreground/70">
                                  total {brl(totalWithFee)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </details>

                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        Os valores no crédito já incluem a taxa da operadora. No Pix o total permanece {brl(total)}.
                      </p>
                    </div>
                  )}
                </section>
              </section>
            </div>

            <aside className="hidden lg:block">
              <div className="sticky top-[132px] max-h-[calc(100vh-152px)] overflow-hidden">
                <div className="glass-strong relative flex max-h-[calc(100vh-152px)] flex-col overflow-hidden rounded-3xl shadow-[0_32px_80px_-36px_rgba(8,112,201,0.35)]">
                  <div className="pointer-events-none absolute inset-x-0 -top-24 h-48 bg-[radial-gradient(480px_180px_at_20%_100%,rgba(37,99,235,0.22),transparent_70%)]" />
                  <div className="pointer-events-none absolute inset-x-0 -top-24 h-48 bg-[radial-gradient(360px_140px_at_80%_100%,rgba(45,212,191,0.18),transparent_70%)]" />

                  <div className="relative flex items-center justify-between border-b border-white/60 px-6 pb-4 pt-6">
                    <h2 className="font-display text-base font-bold text-foreground">Resumo do pedido</h2>
                    <span className="brand-gradient-animated rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_8px_20px_-10px_rgba(8,112,201,0.95)]">
                      {itemCount} {itemCount === 1 ? "item" : "itens"}
                    </span>
                  </div>

                  <div className="relative min-h-0 flex-1 overflow-y-auto px-6 py-4">
                    <ul className="space-y-2.5">
                      {lines.map((l) => (
                        <li key={l.key} className="flex items-start justify-between gap-3 text-sm">
                          <span className="min-w-0 text-foreground/80">
                            <span className="mr-1.5 inline-flex h-5 min-w-[22px] items-center justify-center rounded-md bg-white/70 px-1 text-[10px] font-bold tabular-nums text-muted-foreground ring-1 ring-white/60">
                              {l.qty}x
                            </span>
                            {l.displayName}
                          </span>
                          <span className="shrink-0 font-display font-semibold tabular-nums text-foreground/90">{brl(l.unitPrice * l.qty)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="relative shrink-0 border-t border-white/60 bg-white/40 px-6 pb-6 pt-4">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums text-foreground/80">{brl(subtotal)}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">{shippingMethod === "motoboy" ? "Frete motoboy" : "Frete padrão"}</span><span className="tabular-nums text-foreground/80">{shippingMethod === "motoboy" && shipping === 0 ? "Consulte" : (shipping === 0 ? "Grátis" : brl(shipping))}</span></div>
                      {isCredit && creditSurcharge > 0 && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Taxa do cartão ({installments}x)</span>
                          <span className="tabular-nums text-foreground/80">+ {brl(creditSurcharge)}</span>
                        </div>
                      )}
                    </div>

                    <div className="brand-gradient-soft mt-3 flex items-end justify-between rounded-2xl px-4 py-3 ring-1 ring-primary/15">
                      <span className="text-sm font-semibold text-foreground/70">Total</span>
                      <div className="text-right">
                        <span className="brand-text-animated font-display text-2xl font-bold tabular-nums">{brl(payableTotal)}</span>
                        {isCredit && (
                          <p className="text-[11px] text-muted-foreground">{installments}x de {brl(installmentValue)}</p>
                        )}
                      </div>
                    </div>

                    {!session && !authLoading ? (
                      <Button onClick={() => navigate({ to: "/auth" })} variant="outline" className="mt-4 h-12 w-full rounded-full border-white/70 bg-white/60 font-bold backdrop-blur hover:bg-white">
                        Entrar / criar conta
                      </Button>
                    ) : (
                      <Button onClick={submit} disabled={busy} className="brand-cta mt-4 h-12 w-full rounded-full text-base font-bold hover:scale-[1.01] active:scale-[0.99]">
                        {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <MessageCircle className="mr-1.5 h-4 w-4" />}
                        Finalizar via WhatsApp
                      </Button>
                    )}

                    <div className="mt-4 grid gap-2 border-t border-white/60 pt-4 text-[11px] font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-primary/70" /> Dados protegidos e criptografados</span>
                      <span className="inline-flex items-center gap-2"><MessageCircle className="h-3.5 w-3.5 text-primary/70" /> Um consultor confirma tudo com você</span>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>


      {lines.length > 0 && (
        <>
          <div className="h-28 lg:hidden" />
          <div className="glass-strong fixed inset-x-0 bottom-0 z-40 !rounded-none !border-x-0 !border-b-0 lg:hidden">
            {mobileSummary && (
              <div className="max-h-[45vh] overflow-y-auto border-b border-white/60 px-4 py-3">
                <ul className="space-y-2 text-sm">
                  {lines.map((l) => (
                    <li key={l.key} className="flex items-start justify-between gap-3">
                      <span className="min-w-0 text-foreground/80">
                        <span className="mr-1.5 inline-flex h-5 min-w-[22px] items-center justify-center rounded-md bg-white/70 px-1 text-[10px] font-bold tabular-nums text-muted-foreground ring-1 ring-white/60">{l.qty}x</span>
                        {l.displayName}
                      </span>
                      <span className="shrink-0 font-display font-semibold tabular-nums text-foreground/90">{brl(l.unitPrice * l.qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 space-y-1.5 border-t border-white/60 pt-3 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums text-foreground/80">{brl(subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">{shippingMethod === "motoboy" ? "Frete motoboy" : "Frete padrão"}</span><span className="tabular-nums text-foreground/80">{shippingMethod === "motoboy" && shipping === 0 ? "Consulte" : (shipping === 0 ? "Grátis" : brl(shipping))}</span></div>
                  {isCredit && creditSurcharge > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Taxa do cartão ({installments}x)</span><span className="tabular-nums text-foreground/80">+ {brl(creditSurcharge)}</span></div>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 px-4 py-3">
              <button
                type="button"
                onClick={() => setMobileSummary((v) => !v)}
                className="flex min-w-0 items-center gap-2 text-left"
                aria-expanded={mobileSummary}
              >
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Total · {itemCount} {itemCount === 1 ? "item" : "itens"}
                    <ChevronDown className={`h-3 w-3 transition-transform ${mobileSummary ? "rotate-180" : ""}`} />
                  </p>
                  <p className="brand-text-animated font-display text-lg font-bold tabular-nums">{brl(payableTotal)}</p>
                  {isCredit && <p className="text-[10px] text-muted-foreground">{installments}x de {brl(installmentValue)}</p>}
                </div>
              </button>
              {!session && !authLoading ? (
                <Button onClick={() => navigate({ to: "/auth" })} variant="outline" className="ml-auto h-12 rounded-full border-white/70 bg-white/60 px-6 font-bold">
                  Entrar
                </Button>
              ) : (
                <Button onClick={submit} disabled={busy} className="brand-cta ml-auto h-12 flex-1 rounded-full text-sm font-bold">
                  {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <MessageCircle className="mr-1.5 h-4 w-4" />}
                  Finalizar
                </Button>
              )}
            </div>
          </div>
        </>
      )}

    </div>
  );
}

function SectionHeader({ step, title, description, icon: Icon }: {
  step: number; title: string; description?: string; icon: React.ElementType;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-primary/10 pb-4">
      <span className="brand-gradient-animated relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-[0_16px_32px_-16px_rgba(8,112,201,0.95)]">
        <Icon className="h-4.5 w-4.5" />
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-primary ring-1 ring-primary/20">
          {step}
        </span>
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-base font-bold leading-tight text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

