import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bike,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Flag,
  Hash,
  Home,
  IdCard,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { BrandBadge, BrandMark } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { cartStorage } from "@/services/storage";
import { parseCartKey, type Product } from "@/types";
import { brl, digitsOnly, isValidCPF, maskCEP, maskCPF, maskPhone, normalizeText } from "@/utils/format";
import { useProducts, useMyClient, useMyClientMutations, useDeliveryRules, useAppSettings } from "@/hooks/useDb";
import { syncToGoogleContacts } from "@/lib/google-contacts.functions";

import { useAuth } from "@/hooks/useAuth";
import { createOrder, ensureMyClient } from "@/services/db";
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

type Errors = Partial<Record<string, string>>;

const STEPS = [
  { id: 1, label: "Seus dados", short: "Dados" },
  { id: 2, label: "Entrega", short: "Entrega" },
  { id: 3, label: "Pagamento", short: "Pagamento" },
  { id: 4, label: "Resumo", short: "Resumo" },
] as const;

function CheckoutPage() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const { data: products = [] } = useProducts(true);
  const { data: myClient } = useMyClient();
  const { update: updateMyClient } = useMyClientMutations();
  const { data: deliveryRules = [] } = useDeliveryRules();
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

  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Errors>({});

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

  // Persistência dos dados do comprador
  useEffect(() => {
    const saved = localStorage.getItem("auravit:checkout:buyer");
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.name) setName(data.name);
        if (data.email) setEmail(data.email);
        if (data.phone) setPhone(data.phone);
        if (data.cpf) setCpf(data.cpf);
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

  /** Preenchimento automático do endereço (ViaCEP). */
  const lookupCep = async (value: string) => {
    const d = digitsOnly(value);
    if (d.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      if (!res.ok) throw new Error("cep");
      const j = (await res.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (j.erro) return;
      setStreet(j.logradouro || "");
      setDistrict(j.bairro || "");
      setCity(j.localidade || "");
      setUf((j.uf || "").toUpperCase());
    } catch {
      // silencioso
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
    const cityRules = deliveryRules.filter((r) => r.isActive && normalizeText(r.city) === normalizedCity);
    const normalizedDistrict = normalizeText(district);
    const districtRule = normalizedDistrict
      ? cityRules.find((r) => r.region && normalizeText(r.region) === normalizedDistrict)
      : null;
    return districtRule ?? cityRules.find((r) => !r.region) ?? null;
  }, [deliveryRules, city, district]);

  const motoboyFee = motoboyRule ? motoboyRule.fee : 0;
  const motoboyAvailable = !!motoboyRule;

  useEffect(() => {
    if (!motoboyAvailable && shippingMethod === "motoboy") setShippingMethod("standard");
  }, [motoboyAvailable, shippingMethod]);

  // Cidades cadastradas: transportadora com frete grátis. Demais cidades: frete padrão.
  const standardShipping = motoboyAvailable ? 0 : SHIPPING_STANDARD;
  const shipping = shippingMethod === "motoboy" ? motoboyFee : standardShipping;

  const total = subtotal + shipping;
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);

  const feeRateFor = (n: number) => {
    const rate = Number((appSettings as any)?.[`feeCredit${n}x`] ?? 0);
    return Number.isFinite(rate) ? rate : 0;
  };
  const creditFeeRate = useMemo(() => feeRateFor(installments), [appSettings, installments]);

  const isCredit = paymentMethod === "cartao";
  const payableTotal = useMemo(() => {
    if (!isCredit || creditFeeRate <= 0) return total;
    return total / (1 - creditFeeRate / 100);
  }, [isCredit, creditFeeRate, total]);
  const creditSurcharge = Math.max(0, payableTotal - total);
  const installmentValue = payableTotal / Math.max(1, installments);

  /** Simulação de parcelas com a taxa da operadora configurada em Configurações → Taxas. */
  const priceFor = (n: number) => {
    const rate = feeRateFor(n);
    const t = rate > 0 ? total / (1 - rate / 100) : total;
    return { rate, totalWithFee: t, perInstallment: t / n };
  };

  const shippingLabel = shippingMethod === "motoboy" ? "Entrega por motoboy" : "Envio por transportadora";
  const shippingEta = shippingMethod === "motoboy" ? "Combinado no WhatsApp" : "Rastreio em até 48h após a confirmação";
  const shippingPriceLabel = shippingMethod === "motoboy" && shipping === 0
    ? "A consultar"
    : shipping === 0 ? "Grátis" : brl(shipping);

  const openWhatsApp = (message: string) => {
    const text = encodeURIComponent(message);
    const target = STORE_WHATSAPP ? digitsOnly(STORE_WHATSAPP) : "";
    window.open(target ? `https://wa.me/${target}?text=${text}` : `https://wa.me/?text=${text}`, "_blank");
  };

  const validateStep = (s: number): boolean => {
    const next: Errors = {};
    if (s === 1) {
      if (name.trim().length < 2) next.name = "Informe seu nome completo";
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "E-mail inválido";
      if (digitsOnly(phone).length < 10) next.phone = "Telefone inválido";
      if (!isValidCPF(cpf)) next.cpf = "CPF inválido";
    }
    if (s === 2) {
      if (digitsOnly(cep).length !== 8) next.cep = "CEP inválido";
      if (!number.trim()) next.number = "Informe o número";
      if (street.trim().length < 3) next.street = "Informe a rua";
      if (district.trim().length < 2) next.district = "Informe o bairro";
      if (city.trim().length < 2) next.city = "Informe a cidade";
      if (uf.trim().length !== 2) next.state = "UF inválida";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goTo = (s: number) => {
    setStep(s);
    setErrors({});
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const nextStep = () => {
    if (!validateStep(step)) return;
    goTo(Math.min(4, step + 1));
  };

  const submit = async () => {
    if (authLoading) return;
    if (!session) { navigate({ to: "/auth" }); return; }
    if (!validateStep(1)) { goTo(1); return; }
    if (!validateStep(2)) { goTo(2); return; }
    const parsed = schema.safeParse({ name, email, phone, cpf, cep, street, number, complement, district, city, state: uf });
    if (!parsed.success) return;
    if (lines.length === 0) return;
    setBusy(true);
    try {
      const client = myClient ?? await ensureMyClient({ name: parsed.data.name, whatsapp: parsed.data.phone });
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
        `Frete: ${shippingMethod === "motoboy" ? "🏍️ Motoboy" : "📦 Padrão"} (${shippingPriceLabel})`,
        ...(isCredit && creditSurcharge > 0 ? [`Acréscimo cartão (${installments}x): ${brl(creditSurcharge)}`, `Total no crédito: ${brl(payableTotal)}`] : []),
      ].join("\n");

      const created = await createOrder({
        clientId: client.id,
        clientName: parsed.data.name,
        clientPhone: parsed.data.phone,
        discountType: "none",
        discountValue: 0,
        deliveryFee: shipping,
        notes,
        status: "confirmed",
        paymentMethod: paymentMethod === "cartao" ? "cartao" : (paymentMethod as any),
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

      syncToGoogleContacts({
        data: {
          name: parsed.data.name,
          phone: digitsOnly(parsed.data.phone),
          email: parsed.data.email,
          notes: `Endereço: ${address}\nCPF: ${parsed.data.cpf}`,
        },
      }).catch(console.error);

      const installmentLabel = isCredit ? `${installments}x de ${brl(installmentValue)}` : "À vista";
      const paymentLabel = paymentMethod === "pix" ? "Pix" : `Cartão de crédito (${installmentLabel})`;

      let message = "";
      const template = created?.whatsapp_template || appSettings?.whatsappTemplate;

      if (template) {
        message = template
          .replace(/{numero_do_pedido}/g, created?.id ? created.id.slice(0, 8).toUpperCase() : "NOVO")
          .replace(/{lista_de_itens}/g, lines.map((l) => `• ${l.qty}x ${l.displayName}`).join("\n"))
          .replace(/{subtotal}/g, brl(subtotal))
          .replace(/{frete}/g, brl(shipping))
          .replace(/{total}/g, brl(payableTotal))
          .replace(/{parcelas}/g, installmentLabel)
          .replace(/{valor_parcela}/g, isCredit ? brl(installmentValue) : brl(payableTotal))
          .replace(/{taxa_cartao}/g, isCredit && creditSurcharge > 0 ? brl(creditSurcharge) : brl(0))
          .replace(/{forma_de_pagamento}/g, paymentLabel);
      } else {
        message = [
          "Quero finalizar meu pedido! 🛍️",
          "",
          `📦 *Pedido #${created?.id ? created.id.slice(0, 8).toUpperCase() : "NOVO"}*`,
          "",
          `👤 *Cliente:* ${parsed.data.name}`,
          `📍 *Endereço:* ${address}`,
          "",
          "*Itens:*",
          lines.map((l) => `• ${l.qty}x ${l.displayName}`).join("\n"),
          "",
          `🚚 *Entrega:* ${shippingLabel} (${shippingPriceLabel})`,
          `💰 *Subtotal:* ${brl(subtotal)}`,
          `🚚 *Frete:* ${brl(shipping)}`,
          ...(isCredit && creditSurcharge > 0 ? [`💳 *Acréscimo cartão:* ${brl(creditSurcharge)}`] : []),
          ...(isCredit ? [`🧾 *Parcelamento:* ${installments}x de ${brl(installmentValue)}`] : []),
          `💳 *Total:* ${brl(payableTotal)}`,
          "",
          `*Forma de pagamento:* ${paymentLabel}`,
        ].join("\n");
      }

      openWhatsApp(message);
      cartStorage.set({});
      navigate({ to: "/minha-conta" });
    } catch (e: any) {
      console.error("Checkout error:", e);
      toast.error("Não foi possível finalizar agora. Tente novamente em instantes.");
    } finally { setBusy(false); }
  };

  const currentStep = STEPS.find((s) => s.id === step)!;
  const trust = [
    { icon: Truck, label: "Entrega rastreada" },
    { icon: MessageCircle, label: "Atendimento humano" },
    { icon: ShieldCheck, label: "Compra protegida" },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#f5f8fc] font-sans text-foreground">
      {/* Ambiência */}
      <div className="pointer-events-none absolute -left-40 -top-28 h-[30rem] w-[30rem] rounded-full bg-primary/15 blur-[140px]" />
      <div className="pointer-events-none absolute -right-40 top-40 h-[26rem] w-[26rem] rounded-full bg-teal-400/15 blur-[140px]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/3 h-[24rem] w-[24rem] rounded-full bg-indigo-400/10 blur-[150px]" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-[0.5]"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(13,38,76,0.07) 1px, transparent 0)", backgroundSize: "22px 22px", maskImage: "linear-gradient(to bottom, black, transparent)" }}
      />

      {/* Cabeçalho */}
      <header className="relative z-10 container mx-auto max-w-5xl px-4 pt-6 sm:pt-10">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/70 px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-[0_10px_30px_-24px_rgba(13,38,76,0.8)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Continuar comprando
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full border border-white/70 bg-white/70 px-3.5 py-1.5 text-[11px] font-semibold text-primary backdrop-blur-xl sm:inline-flex">
            <Lock className="h-3.5 w-3.5" /> Ambiente seguro
          </span>
        </div>

        <div className="mt-7 flex flex-col items-center text-center">
          <BrandMark />
          <div className="mt-5">
            <BrandBadge icon={Sparkles}>Checkout Auravit</BrandBadge>
          </div>
          <h1 className="mt-4 font-display text-[26px] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
            Finalize seu pedido em{" "}
            <span className="bg-linear-to-r from-primary via-sky-500 to-teal-400 bg-clip-text text-transparent">poucos passos</span>
          </h1>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground">
            Confirmamos seus dados aqui e concluímos o atendimento com você pelo WhatsApp.
          </p>

          <ul className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {trust.map((t) => (
              <li key={t.label} className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/65 px-3 py-1.5 text-[11px] font-medium text-muted-foreground backdrop-blur-xl">
                <t.icon className="h-3.5 w-3.5 text-primary" /> {t.label}
              </li>
            ))}
          </ul>
        </div>
      </header>

      {/* Progresso */}
      <div className="relative z-10 container mx-auto max-w-5xl px-4 pt-8">
        <div className="relative overflow-hidden rounded-[24px] border border-white/70 bg-white/80 px-5 py-4 shadow-[0_28px_70px_-48px_rgba(13,38,76,0.6)] backdrop-blur-xl">
          <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/50 to-transparent" />

          {/* Desktop */}
          <ol className="hidden items-center gap-3 sm:flex">
            {STEPS.map((s, i) => {
              const done = step > s.id;
              const active = step === s.id;
              return (
                <li key={s.id} className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => { if (s.id < step) goTo(s.id); }}
                    disabled={s.id > step}
                    aria-current={active ? "step" : undefined}
                    className={`group flex min-w-0 items-center gap-2.5 rounded-full transition-all ${s.id < step ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
                  >
                    <span className="relative flex shrink-0 items-center justify-center">
                      {active && <span className="absolute inset-0 -m-1 animate-pulse rounded-full bg-primary/25 blur-md" />}
                      <span
                        className={`relative flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${
                          done
                            ? "bg-linear-to-br from-primary to-teal-400 text-primary-foreground"
                            : active
                              ? "bg-linear-to-br from-primary to-sky-500 text-primary-foreground shadow-lg shadow-primary/30"
                              : "bg-white/80 text-muted-foreground ring-1 ring-border/50"
                        }`}
                      >
                        {done ? <Check className="h-4 w-4" /> : s.id}
                      </span>
                    </span>
                    <span className={`truncate text-sm ${active ? "font-semibold text-foreground" : done ? "font-medium text-foreground/70" : "text-muted-foreground"}`}>
                      {s.label}
                    </span>
                  </button>
                  {i < STEPS.length - 1 && (
                    <span className="h-1 min-w-6 flex-1 overflow-hidden rounded-full bg-primary/10">
                      <span className={`block h-full rounded-full bg-linear-to-r from-primary to-teal-400 transition-all duration-500 ${step > s.id ? "w-full" : "w-0"}`} />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Mobile */}
          <div className="sm:hidden">
            <div className="flex items-baseline justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Etapa {step} de 4</p>
              <p className="text-sm font-bold text-foreground">{currentStep.label}</p>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-primary/10">
              <div className="h-full rounded-full bg-linear-to-r from-primary via-sky-500 to-teal-400 transition-all duration-500" style={{ width: `${(step / 4) * 100}%` }} />
            </div>
          </div>
        </div>
      </div>

      <main className="relative z-10 container mx-auto max-w-5xl px-4 py-8 sm:py-10">
        {lines.length === 0 ? (
          <div className="mx-auto max-w-md overflow-hidden rounded-[28px] border border-white/70 bg-white/85 p-10 text-center shadow-[0_40px_100px_-52px_rgba(13,38,76,0.6)] backdrop-blur-xl">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-linear-to-br from-primary/15 to-teal-400/15 text-primary">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <p className="font-display text-xl font-bold">Seu carrinho está vazio</p>
            <p className="mt-2 text-sm text-muted-foreground">Adicione produtos ao carrinho para continuar com o pedido.</p>
            <Button asChild className="mt-6 h-12 w-full rounded-full bg-linear-to-r from-primary to-teal-500 font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5 hover:opacity-95">
              <Link to="/">Ver catálogo</Link>
            </Button>
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div key={step} className="animate-in fade-in slide-in-from-bottom-2 duration-400">
              {step === 1 && (
                <Card accent="blue">
                  <StepTitle eyebrow="Etapa 1" title="Seus dados" subtitle="Precisamos dessas informações para identificar seu pedido." icon={UserRound} />
                  <div className="mt-7 space-y-4">
                    <Field id="ck-name" label="Nome completo" error={errors.name}>
                      <InputWrap icon={UserRound} invalid={!!errors.name}>
                        <Input id="ck-name" value={name} autoComplete="name" placeholder="Como consta no documento" onChange={(e) => setName(e.target.value)} className={inputCls(!!errors.name)} />
                      </InputWrap>
                    </Field>
                    <Field id="ck-email" label="E-mail" error={errors.email}>
                      <InputWrap icon={Mail} invalid={!!errors.email}>
                        <Input id="ck-email" type="email" value={email} autoComplete="email" placeholder="voce@email.com" onChange={(e) => setEmail(e.target.value)} className={inputCls(!!errors.email)} />
                      </InputWrap>
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="ck-phone" label="WhatsApp / Telefone" error={errors.phone}>
                        <InputWrap icon={Phone} invalid={!!errors.phone}>
                          <Input id="ck-phone" value={phone} inputMode="tel" autoComplete="tel" placeholder="(00) 00000-0000" onChange={(e) => setPhone(maskPhone(e.target.value))} className={inputCls(!!errors.phone)} />
                        </InputWrap>
                      </Field>
                      <Field id="ck-cpf" label="CPF" error={errors.cpf}>
                        <InputWrap icon={IdCard} invalid={!!errors.cpf}>
                          <Input id="ck-cpf" value={cpf} inputMode="numeric" placeholder="000.000.000-00" onChange={(e) => setCpf(maskCPF(e.target.value))} className={inputCls(!!errors.cpf)} />
                        </InputWrap>
                      </Field>
                    </div>
                  </div>
                  <StepActions onNext={nextStep} />
                  <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    Seus dados são usados apenas para processar e acompanhar seu pedido.
                  </p>
                </Card>
              )}

              {step === 2 && (
                <Card accent="teal">
                  <StepTitle eyebrow="Etapa 2" title="Onde entregamos" subtitle="Informe o endereço onde deseja receber seu pedido." icon={MapPin} />
                  <div className="mt-7 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="ck-cep" label="CEP" error={errors.cep}>
                        <InputWrap icon={MapPin} invalid={!!errors.cep}>
                          <Input id="ck-cep" value={cep} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" onChange={(e) => onCepChange(e.target.value)} className={inputCls(!!errors.cep)} />
                          {cepLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />}
                        </InputWrap>
                      </Field>
                      <Field id="ck-number" label="Número" error={errors.number}>
                        <InputWrap icon={Hash} invalid={!!errors.number}>
                          <Input id="ck-number" value={number} placeholder="123" onChange={(e) => setNumber(e.target.value)} className={inputCls(!!errors.number)} />
                        </InputWrap>
                      </Field>
                    </div>
                    <Field id="ck-street" label="Rua / Logradouro" error={errors.street}>
                      <InputWrap icon={Home} invalid={!!errors.street}>
                        <Input id="ck-street" value={street} placeholder="Av. Brasil" onChange={(e) => setStreet(e.target.value)} className={inputCls(!!errors.street)} />
                      </InputWrap>
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="ck-comp" label="Complemento" hint="Opcional">
                        <InputWrap icon={Building2} invalid={false}>
                          <Input id="ck-comp" value={complement} placeholder="Apto, bloco..." onChange={(e) => setComplement(e.target.value)} className={inputCls(false)} />
                        </InputWrap>
                      </Field>
                      <Field id="ck-district" label="Bairro" error={errors.district}>
                        <InputWrap icon={MapPin} invalid={!!errors.district}>
                          <Input id="ck-district" value={district} placeholder="Centro" onChange={(e) => setDistrict(e.target.value)} className={inputCls(!!errors.district)} />
                        </InputWrap>
                      </Field>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
                      <Field id="ck-city" label="Cidade" error={errors.city}>
                        <InputWrap icon={Building2} invalid={!!errors.city}>
                          <Input id="ck-city" value={city} placeholder="Sua cidade" onChange={(e) => setCity(e.target.value)} className={inputCls(!!errors.city)} />
                        </InputWrap>
                      </Field>
                      <Field id="ck-uf" label="Estado" error={errors.state}>
                        <InputWrap icon={Flag} invalid={!!errors.state}>
                          <Input id="ck-uf" value={uf} maxLength={2} placeholder="UF" onChange={(e) => setUf(e.target.value.toUpperCase())} className={inputCls(!!errors.state)} />
                        </InputWrap>
                      </Field>
                    </div>
                  </div>
                  <StepActions onBack={() => goTo(1)} onNext={nextStep} />
                </Card>
              )}

              {step === 3 && (
                <Card accent="indigo">
                  <StepTitle eyebrow="Etapa 3" title="Entrega e pagamento" subtitle="Escolha como receber e como prefere pagar." icon={Truck} />

                  <div className="mt-7 space-y-3">
                    <SectionLabel>Método de entrega</SectionLabel>
                    <OptionCard
                      selected={shippingMethod === "standard"}
                      onSelect={() => setShippingMethod("standard")}
                      icon={Truck}
                      title="Envio por transportadora"
                      description="Rastreio em até 48h após a confirmação"
                      right={standardShipping === 0 ? "Grátis" : brl(standardShipping)}
                      highlight={standardShipping === 0}
                    />
                    {motoboyAvailable && (
                      <OptionCard
                        selected={shippingMethod === "motoboy"}
                        onSelect={() => setShippingMethod("motoboy")}
                        icon={Bike}
                        title="Entrega por motoboy"
                        description={motoboyFee > 0 ? `Disponível para ${city}` : "Taxa a consultar no WhatsApp"}
                        right={motoboyFee === 0 ? "A consultar" : brl(motoboyFee)}
                      />
                    )}
                  </div>

                  <div className="mt-8 space-y-3">
                    <SectionLabel>Como deseja pagar?</SectionLabel>
                    <OptionCard
                      selected={paymentMethod === "pix"}
                      onSelect={() => setPaymentMethod("pix")}
                      icon={QrCode}
                      title="Pix"
                      description="Pagamento via Pix, sem taxas"
                      right={paymentMethod === "pix" ? "Sem juros" : undefined}
                      highlight
                    />
                    <OptionCard
                      selected={isCredit}
                      onSelect={() => setPaymentMethod("cartao")}
                      icon={CreditCard}
                      title="Cartão de crédito"
                      description="Parcele em até 12x, combinado no atendimento"
                      right={creditSurcharge > 0 && isCredit ? `+ ${brl(creditSurcharge)}` : undefined}
                    />

                    {isCredit && (
                      <div className="animate-in fade-in slide-in-from-top-1 rounded-[20px] border border-white/70 bg-linear-to-b from-white/85 to-white/60 p-4 shadow-[0_20px_50px_-42px_rgba(13,38,76,0.7)] backdrop-blur-xl duration-300">
                        <SectionLabel>Em quantas vezes?</SectionLabel>
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                            const { perInstallment } = priceFor(n);
                            const selected = installments === n;
                            return (
                              <button
                                key={n}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => setInstallments(n)}
                                className={`rounded-2xl border px-3 py-2.5 text-left transition-all active:scale-[0.98] ${
                                  selected
                                    ? "border-primary/50 bg-linear-to-br from-primary/12 to-teal-400/10 shadow-[0_14px_34px_-26px_rgba(13,38,76,0.9)]"
                                    : "border-white/70 bg-white/65 hover:border-primary/30 hover:bg-white"
                                }`}
                              >
                                <span className={`block text-[11px] font-semibold uppercase tracking-wide ${selected ? "text-primary" : "text-muted-foreground"}`}>{n}x</span>
                                <span className="block truncate text-sm font-bold tabular-nums text-foreground">{brl(perInstallment)}</span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                          O total com a taxa da operadora aparece no resumo. No Pix o total permanece {brl(total)}.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex items-start gap-3 rounded-[20px] border border-primary/15 bg-linear-to-r from-primary/8 to-teal-400/8 p-4">
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Não pedimos dados de pagamento aqui. Após revisar o pedido, você é direcionado ao WhatsApp para concluir o atendimento.
                    </p>
                  </div>

                  <StepActions onBack={() => goTo(2)} onNext={nextStep} />
                </Card>
              )}

              {step === 4 && (
                <Card accent="blue">
                  <StepTitle eyebrow="Etapa 4" title="Confira seu pedido" subtitle="Revise tudo antes de finalizar pelo WhatsApp." icon={ShieldCheck} />

                  <div className="mt-7 space-y-4">
                    <ReviewBlock title="Produtos">
                      <ul className="space-y-3">
                        {lines.map((l) => (
                          <li key={l.key} className="flex items-center gap-3">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/70 bg-linear-to-br from-white to-slate-50">
                              {l.product.image ? (
                                <img src={l.product.image} alt={l.product.name} loading="lazy" className="h-full w-full object-cover" />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-foreground">{l.product.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {l.variant === "box" ? "Caixa" : "Ampola"} · {l.qty} {l.qty === 1 ? "unidade" : "unidades"}
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-bold tabular-nums">{brl(l.unitPrice * l.qty)}</span>
                          </li>
                        ))}
                      </ul>
                    </ReviewBlock>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <ReviewBlock title="Seus dados" onEdit={() => goTo(1)}>
                        <dl className="space-y-1 text-sm text-muted-foreground">
                          <div className="font-semibold text-foreground">{name}</div>
                          <div className="truncate">{email}</div>
                          <div>{phone}</div>
                        </dl>
                      </ReviewBlock>

                      <ReviewBlock title="Endereço" onEdit={() => goTo(2)}>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {street}, {number}{complement ? ` - ${complement}` : ""}<br />
                          {district} — {city}/{uf}<br />
                          CEP {cep}
                        </p>
                      </ReviewBlock>

                      <ReviewBlock title="Entrega" onEdit={() => goTo(3)}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-foreground">{shippingLabel}</p>
                            <p className="text-xs text-muted-foreground">{shippingEta}</p>
                          </div>
                          <span className="shrink-0 font-bold tabular-nums">{shippingPriceLabel}</span>
                        </div>
                      </ReviewBlock>

                      <ReviewBlock title="Pagamento" onEdit={() => goTo(3)}>
                        <p className="text-sm text-muted-foreground">
                          {isCredit ? `Cartão de crédito · ${installments}x de ${brl(installmentValue)}` : "Pix · sem taxas"}
                        </p>
                      </ReviewBlock>
                    </div>

                    <div className="relative overflow-hidden rounded-[22px] border border-primary/20 bg-linear-to-br from-primary/10 via-white/70 to-teal-400/10 p-5 backdrop-blur-xl">
                      <div className="space-y-2 text-sm">
                        <Row label="Subtotal" value={brl(subtotal)} />
                        <Row label="Frete" value={shippingPriceLabel} />
                        {isCredit && creditSurcharge > 0 && <Row label={`Taxa do cartão (${installments}x)`} value={`+ ${brl(creditSurcharge)}`} />}
                        {isCredit && <Row label="Parcelamento" value={`${installments}x de ${brl(installmentValue)}`} />}
                      </div>
                      <div className="mt-4 flex items-end justify-between border-t border-primary/15 pt-4">
                        <span className="text-sm font-semibold text-muted-foreground">Total</span>
                        <span className="font-display text-[28px] font-bold leading-none tabular-nums text-foreground">{brl(payableTotal)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                    <Button variant="ghost" onClick={() => goTo(3)} className="h-12 rounded-full border border-white/70 bg-white/60 font-medium backdrop-blur-xl hover:bg-white sm:w-32">Voltar</Button>
                    {!session && !authLoading ? (
                      <Button onClick={() => navigate({ to: "/auth" })} variant="outline" className="h-12 flex-1 rounded-full border-primary/30 bg-white/70 font-semibold backdrop-blur-xl">
                        Entrar / criar conta
                      </Button>
                    ) : (
                      <Button onClick={submit} disabled={busy} className="group h-13 flex-1 rounded-full bg-linear-to-r from-primary via-sky-500 to-teal-500 py-3.5 text-base font-bold text-primary-foreground shadow-[0_20px_45px_-20px_rgba(8,112,201,0.8)] transition-transform hover:-translate-y-0.5 hover:opacity-95">
                        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessageCircle className="mr-2 h-4 w-4" />}
                        Finalizar pelo WhatsApp
                      </Button>
                    )}
                  </div>

                  <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                    <Lock className="h-3 w-3" /> Você confirma tudo com nosso time antes de qualquer pagamento
                  </p>
                </Card>
              )}
            </div>

            {/* Resumo lateral (desktop) */}
            <aside className="hidden lg:block">
              <div className="sticky top-8 space-y-4">
                <div className="relative overflow-hidden rounded-[26px] border border-white/70 bg-white/85 p-6 shadow-[0_40px_100px_-52px_rgba(13,38,76,0.6)] backdrop-blur-xl">
                  <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/50 to-transparent" />
                  <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />

                  <div className="relative flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-foreground">Resumo do pedido</h2>
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                      {itemCount} {itemCount === 1 ? "item" : "itens"}
                    </span>
                  </div>

                  <ul className="relative mt-5 max-h-60 space-y-3 overflow-y-auto pr-1">
                    {lines.map((l) => (
                      <li key={l.key} className="flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/70 bg-linear-to-br from-white to-slate-50">
                          {l.product.image ? <img src={l.product.image} alt={l.product.name} loading="lazy" className="h-full w-full object-cover" /> : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-foreground">{l.product.name}</p>
                          <p className="text-[11px] text-muted-foreground">{l.variant === "box" ? "Caixa" : "Ampola"} · {l.qty}x</p>
                        </div>
                        <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground">{brl(l.unitPrice * l.qty)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="relative mt-5 space-y-2 border-t border-border/50 pt-4 text-sm">
                    <Row label="Subtotal" value={brl(subtotal)} />
                    <Row label="Frete" value={shippingPriceLabel} />
                    {isCredit && creditSurcharge > 0 && <Row label={`Taxa do cartão (${installments}x)`} value={`+ ${brl(creditSurcharge)}`} />}
                    {isCredit && <Row label="Parcelamento" value={`${installments}x de ${brl(installmentValue)}`} />}
                  </div>

                  <div className="relative mt-4 flex items-end justify-between rounded-2xl bg-linear-to-r from-primary/10 to-teal-400/10 px-4 py-3">
                    <span className="text-sm font-semibold text-muted-foreground">Total</span>
                    <span className="font-display text-2xl font-bold leading-none tabular-nums text-foreground">{brl(payableTotal)}</span>
                  </div>

                  <p className="relative mt-4 flex items-center justify-center gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                    <Lock className="h-3 w-3" /> Finalização segura pelo WhatsApp
                  </p>
                </div>

                <div className="rounded-[22px] border border-white/70 bg-white/65 p-4 backdrop-blur-xl">
                  <ul className="space-y-2.5">
                    {trust.map((t) => (
                      <li key={t.label} className="flex items-center gap-2.5 text-xs text-muted-foreground">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <t.icon className="h-3.5 w-3.5" />
                        </span>
                        {t.label}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Resumo compacto (mobile) */}
      {lines.length > 0 && (
        <>
          <div className="h-24 lg:hidden" />
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/70 bg-white/90 shadow-[0_-24px_70px_-40px_rgba(13,38,76,0.7)] backdrop-blur-xl lg:hidden">
            {mobileSummary && (
              <div className="max-h-[45vh] overflow-y-auto border-b border-border/50 px-4 py-3 text-sm">
                <ul className="space-y-2">
                  {lines.map((l) => (
                    <li key={l.key} className="flex items-start justify-between gap-3">
                      <span className="min-w-0 text-muted-foreground"><span className="mr-1.5 font-semibold text-foreground">{l.qty}x</span>{l.displayName}</span>
                      <span className="shrink-0 tabular-nums text-foreground">{brl(l.unitPrice * l.qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 space-y-1.5 border-t border-border/50 pt-3">
                  <Row label="Subtotal" value={brl(subtotal)} />
                  <Row label="Frete" value={shippingPriceLabel} />
                  {isCredit && creditSurcharge > 0 && <Row label={`Taxa do cartão (${installments}x)`} value={`+ ${brl(creditSurcharge)}`} />}
                  {isCredit && <Row label="Parcelamento" value={`${installments}x de ${brl(installmentValue)}`} />}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileSummary((v) => !v)}
              aria-expanded={mobileSummary}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
            >
              <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <ShoppingBag className="h-3.5 w-3.5 text-primary" />
                <span className="truncate">Resumo · {itemCount} {itemCount === 1 ? "item" : "itens"}</span>
                <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${mobileSummary ? "rotate-180" : ""}`} />
              </span>
              <span className="shrink-0 font-display text-lg font-bold tabular-nums text-foreground">{brl(payableTotal)}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- UI primitives ---------- */

const inputCls = (invalid: boolean) =>
  `h-12 rounded-2xl border bg-white/70 pl-10 text-[15px] transition-all placeholder:text-muted-foreground/50 focus:bg-white focus-visible:ring-4 focus-visible:ring-primary/12 ${
    invalid ? "border-destructive focus-visible:ring-destructive/20" : "border-border/50 focus:border-primary/50"
  }`;

const ACCENTS: Record<string, string> = {
  blue: "from-primary/45",
  teal: "from-teal-400/45",
  indigo: "from-indigo-400/45",
};

function Card({ children, accent = "blue" }: { children: React.ReactNode; accent?: "blue" | "teal" | "indigo" }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-white/70 bg-white/85 p-6 shadow-[0_40px_100px_-52px_rgba(13,38,76,0.6)] backdrop-blur-xl sm:p-9">
      <div className={`absolute inset-x-0 top-0 h-px bg-linear-to-r ${ACCENTS[accent]} via-transparent to-transparent`} />
      <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/45 to-transparent" />
      <div className="pointer-events-none absolute -right-20 -top-24 h-48 w-48 rounded-full bg-primary/8 blur-3xl" />
      <div className="relative">{children}</div>
    </section>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{children}</p>;
}

function StepTitle({ eyebrow, title, subtitle, icon: Icon }: { eyebrow: string; title: string; subtitle: string; icon: React.ElementType }) {
  return (
    <div className="flex min-w-0 items-start gap-3.5">
      <span className="relative mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-primary to-sky-500 text-primary-foreground shadow-lg shadow-primary/25">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">{eyebrow}</p>
        <h2 className="mt-0.5 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function InputWrap({ icon: Icon, invalid, children }: { icon: React.ElementType; invalid: boolean; children: React.ReactNode }) {
  return (
    <div className="relative">
      <Icon className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${invalid ? "text-destructive" : "text-muted-foreground/60"}`} />
      {children}
    </div>
  );
}

function Field({ id, label, hint, error, children }: {
  id: string; label: string; hint?: string; error?: string; children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="ml-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</Label>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && <p className="ml-1 text-xs font-semibold text-destructive" role="alert">{error}</p>}
    </div>
  );
}

function StepActions({ onBack, onNext }: { onBack?: () => void; onNext: () => void }) {
  return (
    <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
      {onBack && (
        <Button variant="ghost" onClick={onBack} className="h-12 rounded-full border border-white/70 bg-white/60 font-medium backdrop-blur-xl hover:bg-white sm:w-32">Voltar</Button>
      )}
      <Button onClick={onNext} className="h-12 flex-1 rounded-full bg-linear-to-r from-primary via-sky-500 to-teal-500 text-base font-bold text-primary-foreground shadow-[0_20px_45px_-22px_rgba(8,112,201,0.85)] transition-transform hover:-translate-y-0.5 hover:opacity-95">
        Continuar
      </Button>
    </div>
  );
}

function OptionCard({ selected, onSelect, icon: Icon, title, description, right, highlight }: {
  selected: boolean; onSelect: () => void; icon: React.ElementType;
  title: string; description: string; right?: string; highlight?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-[20px] border p-4 text-left backdrop-blur-xl transition-all active:scale-[0.99] ${
        selected
          ? "border-primary/45 bg-linear-to-r from-primary/10 to-teal-400/8 shadow-[0_22px_50px_-34px_rgba(13,38,76,0.9)]"
          : "border-white/70 bg-white/70 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-white"
      }`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${selected ? "bg-linear-to-br from-primary to-sky-500 text-primary-foreground shadow-md shadow-primary/25" : "bg-primary/8 text-primary/70"}`}>
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{description}</span>
      </span>
      {right && (
        <span className={`shrink-0 text-sm font-bold tabular-nums ${highlight && (right === "Grátis" || right === "Sem juros") ? "text-emerald-600" : "text-foreground"}`}>
          {right}
        </span>
      )}
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${selected ? "border-primary bg-primary" : "border-border/60"}`}>
        {selected && <Check className="h-3 w-3 text-primary-foreground" />}
      </span>
    </button>
  );
}

function ReviewBlock({ title, onEdit, children }: { title: string; onEdit?: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-[20px] border border-white/70 bg-white/60 p-5 backdrop-blur-xl transition-colors hover:bg-white/80">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</h3>
        {onEdit && (
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/15">
            <Pencil className="h-3 w-3" /> Editar
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums text-foreground">{value}</span>
    </div>
  );
}

