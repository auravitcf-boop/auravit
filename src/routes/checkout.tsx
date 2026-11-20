import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Bike,
  Check,
  ChevronDown,
  CreditCard,
  Loader2,
  Lock,
  MessageCircle,
  Pencil,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Truck,
  MapPin,
  UserRound,
  Home,
  Store,
  Search,
  LocateFixed,
  X,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { cartStorage } from "@/services/storage";
import { effectivePrice, parseCartKey, type Product } from "@/types";
import { brl, digitsOnly, isValidCPF, maskCEP, maskCPF, maskPhone, normalizeText } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";
import {
  useProducts,
  useMyClient,
  useMyClientMutations,
  useDeliveryRules,
  useAppSettings,
  useCarrierFee,
} from "@/hooks/useDb";
import {
  applyCoupon,
  couponEligibility,
  resolveCarrierFee,
  type AppliedCoupon,
  type CouponRules,
} from "@/utils/coupon";
import { validateCoupon } from "@/services/db";

import { useAuth } from "@/hooks/useAuth";
import { createOrder, ensureMyClient } from "@/services/db";
import { STORE_WHATSAPP } from "@/config/store";
import { PickupMap, PickupRow, PickupStatus } from "@/hooks/use-mobile";
import { nearbyPickupPoints } from "@/lib/tracking.functions";
import {
  fmtDistance,
  hoursSummary,
  pickupChoiceOf,
  pickupText,
  type PickupPoint,
  type PickupSearch,
} from "@/utils/tracking";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — finalize seu pedido | Auravit" },
      {
        name: "description",
        content: "Confirme seus dados, endereço de entrega e finalize o pedido pelo WhatsApp com segurança.",
      },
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
  reference: z.string().trim().max(120).optional().or(z.literal("")),
  district: z.string().trim().min(2, "Informe o bairro").max(80),
  city: z.string().trim().min(2, "Informe a cidade").max(80),
  state: z.string().trim().length(2, "UF inválida"),
});

type Line = {
  key: string;
  product: Product;
  variant: "unit" | "box";
  qty: number;
  unitPrice: number;
  displayName: string;
  /** Preço de venda sem promoção, para mostrar o desconto. */
  listPrice: number;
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
  const { data: carrierFee = null } = useCarrierFee();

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
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingWaUrl, setPendingWaUrl] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [reference, setReference] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");

  const [cepLoading, setCepLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mobileSummary, setMobileSummary] = useState(false);

  const [shippingMethod, setShippingMethod] = useState<"standard" | "motoboy">("standard");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "cartao">("pix");
  const [installments, setInstallments] = useState(1);

  // Transportadora: receber em casa ou retirar num ponto da SPX (opcional).
  const [deliveryMode, setDeliveryMode] = useState<"casa" | "ponto">("casa");
  const [pickup, setPickup] = useState<PickupPoint | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickupSearch, setPickupSearch] = useState<PickupSearch | null>(null);
  const [pickupLoading, setPickupLoading] = useState(false);
  const findPoints = useServerFn(nearbyPickupPoints);
  const searchPoints = async (data: { cep: string } | { lat: number; lng: number }) => {
    setPickupLoading(true);
    try {
      setPickupSearch(await findPoints({ data }));
    } catch {
      setPickupSearch({ kind: "indisponivel" });
    } finally {
      setPickupLoading(false);
    }
  };

  // Persistência dos dados do comprador
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("auravit:checkout:buyer");
    } catch {
      /* blocked */
    }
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
        if (data.reference) setReference(data.reference);
        if (data.district) setDistrict(data.district);
        if (data.city) setCity(data.city);
        if (data.uf) setUf(data.uf);
      } catch (e) {
        console.error("Error loading saved buyer data", e);
      }
    }
  }, []);

  useEffect(() => {
    const data = { name, email, phone, cpf, cep, street, number, complement, reference, district, city, uf };
    try {
      localStorage.setItem("auravit:checkout:buyer", JSON.stringify(data));
    } catch {
      /* blocked */
    }
  }, [name, email, phone, cpf, cep, street, number, complement, reference, district, city, uf]);

  useEffect(() => {
    if (session?.user?.email) setEmail((e) => e || session.user.email || "");
    if (myClient) {
      setName((n) => n || myClient.name || "");
      setPhone((p) => p || (myClient.whatsapp ? maskPhone(myClient.whatsapp) : ""));
      return;
    }
    if (session?.user) {
      const meta = (session.user.user_metadata ?? {}) as {
        name?: string;
        full_name?: string;
        whatsapp?: string;
        phone?: string;
      };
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
      const j = (await res.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (j.erro) return;
      setStreet(j.logradouro || "");
      setDistrict(j.bairro || "");
      setCity(j.localidade || "");
      setUf((j.uf || "").toUpperCase());
    } catch {
      // silencioso
    } finally {
      setCepLoading(false);
    }
  };

  const onCepChange = (raw: string) => {
    const masked = maskCEP(raw);
    setCep(masked);
    if (digitsOnly(masked).length === 8) void lookupCep(masked);
  };

  const lines: Line[] = useMemo(() => {
    return Object.entries(cart)
      .map(([key, qty]) => {
        const { productId, variant } = parseCartKey(key);
        const product = products.find((x) => x.id === productId);
        if (!product) return null;
        const isAmpoule = variant === "unit" && !!product.ampoulePrice;
        const unitPrice = isAmpoule
          ? effectivePrice(product.ampoulePrice, product.ampoulePromoPrice)
          : effectivePrice(product.price, product.promoPrice);
        return {
          key,
          product,
          variant: isAmpoule ? "unit" : "box",
          qty,
          unitPrice,
          listPrice: (isAmpoule ? product.ampoulePrice : product.price) ?? unitPrice,
          displayName: isAmpoule ? `${product.name} · Ampola` : `${product.name} · Caixa`,
        } as Line;
      })
      .filter(Boolean) as Line[];
  }, [cart, products]);

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  // Desconto de promoção: diferença entre o preço cheio e o promocional cobrado.
  const promoDiscount = lines.reduce((s, l) => s + Math.max(0, l.listPrice - l.unitPrice) * l.qty, 0);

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

  // Transportadora: valor da cidade (se cadastrado) ou o valor fixo de Configurações.
  const cityCarrierFee = useMemo(() => {
    const n = normalizeText(city);
    if (!n) return null;
    return deliveryRules.find((r) => normalizeText(r.city) === n && !r.region)?.carrierFee ?? null;
  }, [deliveryRules, city]);
  const standardShippingRaw = resolveCarrierFee(cityCarrierFee, carrierFee);
  const carrierToConsult = standardShippingRaw == null;
  const standardShipping: number = standardShippingRaw ?? 0;
  const baseShipping = shippingMethod === "motoboy" ? motoboyFee : standardShipping;

  const [coupon, setCoupon] = useState<(AppliedCoupon & CouponRules) | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const applyCouponCode = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await validateCoupon(code);
      if (res.ok) {
        const rules = { minSubtotal: res.minSubtotal, deliveryScope: res.deliveryScope };
        const blocked = couponEligibility(subtotal, shippingMethod, rules);
        if (blocked) setCouponError(blocked);
        else {
          setCoupon({ code: res.code, type: res.type, value: res.value, ...rules });
          setCouponInput("");
        }
      } else setCouponError(res.error);
    } catch {
      setCouponError("Não foi possível validar o cupom.");
    } finally {
      setCouponLoading(false);
    }
  };

  // Remove o cupom se o carrinho ou a forma de entrega deixarem de atender às regras.
  useEffect(() => {
    if (!coupon) return;
    const blocked = couponEligibility(subtotal, shippingMethod, coupon);
    if (blocked) {
      setCoupon(null);
      setCouponError(blocked);
    }
  }, [coupon, subtotal, shippingMethod]);

  const couponResult = applyCoupon(subtotal, baseShipping, coupon);
  const shipping = couponResult.shipping;
  const couponDiscount = couponResult.discount;

  const total = couponResult.total;
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);

  const isCredit = paymentMethod === "cartao";
  const selectedCreditCharge = useMemo(
    () => calculateCreditCharge(total, installments, appSettings as unknown as Record<string, unknown>),
    [appSettings, installments, total],
  );
  const payableTotal = isCredit ? selectedCreditCharge.charge : total;
  const creditSurcharge = isCredit ? selectedCreditCharge.feeAmount : 0;
  const installmentValue = isCredit ? selectedCreditCharge.perInstallment : total;

  /** Simulação de parcelas com a taxa da operadora configurada em Configurações → Taxas. */
  const priceFor = (n: number) => {
    const result = calculateCreditCharge(total, n, appSettings as unknown as Record<string, unknown>);
    return { rate: result.rate, totalWithFee: result.charge, perInstallment: result.perInstallment };
  };

  const pickupChosen = shippingMethod === "standard" && deliveryMode === "ponto" ? pickup : null;
  const shippingLabel =
    shippingMethod === "motoboy"
      ? "Entrega por motoboy"
      : pickupChosen
        ? `Retirada em ${pickupChosen.nome}`
        : "Envio por transportadora";
  const shippingEta =
    shippingMethod === "motoboy"
      ? "Combinado no WhatsApp"
      : pickupChosen
        ? `${pickupChosen.rua}, ${pickupChosen.bairro}`
        : "Rastreio em até 48h após a confirmação";

  // Na etapa de entrega, já busca os pontos perto do CEP informado.
  const cepDigits = digitsOnly(cep);
  useEffect(() => {
    if (step === 3 && cepDigits.length === 8) void searchPoints({ cep: cepDigits });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, cepDigits]);
  const nearbyPoints = pickupSearch?.kind === "ok" ? pickupSearch.pontos : [];
  const chooseHome = () => {
    setShippingMethod("standard");
    setDeliveryMode("casa");
    setErrors({});
  };
  const choosePoint = () => {
    setShippingMethod("standard");
    setDeliveryMode("ponto");
    setErrors({});
    if (!pickup) setPickerOpen(true);
  };
  const freeByCoupon = coupon?.type === "free_shipping";
  const shippingPriceLabel = freeByCoupon
    ? "Grátis (cupom)"
    : (shippingMethod === "motoboy" && shipping === 0) || (shippingMethod === "standard" && carrierToConsult)
      ? "A consultar"
      : shipping === 0
        ? "Grátis"
        : brl(shipping);

  const waUrl = (message: string) => {
    const text = encodeURIComponent(message);
    const target = STORE_WHATSAPP ? digitsOnly(STORE_WHATSAPP) : "";
    return target ? `https://wa.me/${target}?text=${text}` : `https://wa.me/?text=${text}`;
  };

  const validateStep = (s: number): boolean => {
    const next: Errors = {};
    if (s === 1) {
      if (!name.trim()) next.name = "Informe seu nome completo";
      else if (name.trim().length < 2) next.name = "Nome muito curto";
      if (!email.trim()) next.email = "Informe seu e-mail";
      else if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "E-mail inválido";
      if (!digitsOnly(phone)) next.phone = "Informe seu telefone";
      else if (digitsOnly(phone).length < 10) next.phone = "Telefone inválido";
      if (!digitsOnly(cpf)) next.cpf = "Informe seu CPF";
      else if (!isValidCPF(cpf)) next.cpf = "CPF inválido";
    }
    if (s === 2) {
      if (!digitsOnly(cep)) next.cep = "Informe o CEP";
      else if (digitsOnly(cep).length !== 8) next.cep = "CEP inválido";
      if (!street.trim()) next.street = "Informe a rua/logradouro";
      else if (street.trim().length < 3) next.street = "Endereço muito curto";
      if (!number.trim()) next.number = "Informe o número";
      if (!district.trim()) next.district = "Informe o bairro";
      if (!city.trim()) next.city = "Informe a cidade";
      if (!uf.trim()) next.state = "Informe o estado";
      else if (uf.trim().length !== 2) next.state = "UF inválida";
    }
    if (s === 3 && shippingMethod === "standard" && deliveryMode === "ponto" && !pickup)
      next.pickup = "Escolha o ponto de retirada ou selecione Receber em casa.";
    setErrors(next);
    const keys = Object.keys(next);
    if (keys.length > 0) {
      if (s === 3) return false;
      const order =
        s === 1 ? ["name", "email", "phone", "cpf"] : ["cep", "number", "street", "district", "city", "state"];
      const firstKey = order.find((k) => keys.includes(k)) ?? keys[0];
      const idMap: Record<string, string> = {
        name: "ck-name",
        email: "ck-email",
        phone: "ck-phone",
        cpf: "ck-cpf",
        cep: "ck-cep",
        number: "ck-number",
        street: "ck-street",
        district: "ck-district",
        city: "ck-city",
        state: "ck-uf",
      };
      if (typeof window !== "undefined") {
        window.setTimeout(() => {
          const el = document.getElementById(idMap[firstKey] ?? "");
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          (el as HTMLInputElement | null)?.focus({ preventScroll: true });
        }, 60);
      }
      return false;
    }
    return true;
  };

  const goTo = (s: number) => {
    setStep(s);
    setErrors({});
    setSubmitError(null);
    setPendingWaUrl(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const nextStep = () => {
    if (!validateStep(step)) return;
    goTo(Math.min(4, step + 1));
  };

  const submit = async () => {
    if (authLoading) return;
    if (!session) {
      navigate({ to: "/auth" });
      return;
    }
    setSubmitError(null);
    setPendingWaUrl(null);
    if (!validateStep(1)) {
      setStep(1);
      setSubmitError('Preencha os campos obrigatórios de "Seus dados".');
      return;
    }
    if (!validateStep(2)) {
      setStep(2);
      setSubmitError("Preencha os campos obrigatórios do endereço.");
      return;
    }
    if (!validateStep(3)) {
      setStep(3);
      return;
    }
    const parsed = schema.safeParse({
      name,
      email,
      phone,
      cpf,
      cep,
      street,
      number,
      complement,
      reference,
      district,
      city,
      state: uf,
    });
    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? "Revise os dados informados.");
      return;
    }
    if (lines.length === 0) {
      setSubmitError("Seu carrinho está vazio.");
      return;
    }
    // Abre a aba já no clique para não ser bloqueada pelo navegador
    const waWindow = typeof window !== "undefined" ? window.open("", "_blank") : null;
    setBusy(true);
    try {
      const client = myClient ?? (await ensureMyClient({ name: parsed.data.name, whatsapp: parsed.data.phone }));
      await updateMyClient.mutateAsync({
        name: parsed.data.name,
        whatsapp: parsed.data.phone,
        email: parsed.data.email,
        cpf: parsed.data.cpf,
        cep: parsed.data.cep,
        street: parsed.data.street,
        number: parsed.data.number,
        complement: parsed.data.complement ?? "",
        reference: parsed.data.reference ?? "",
        neighborhood: parsed.data.district,
        city: parsed.data.city,
        state: parsed.data.state,
      });

      const created = await createOrder({
        clientId: client.id,
        clientName: parsed.data.name,
        clientPhone: parsed.data.phone,
        discountType: "none",
        discountValue: 0,
        couponCode: coupon?.code ?? null,
        deliveryFee: shipping,
        notes: "",
        status: "confirmed",
        paymentMethod: paymentMethod === "cartao" ? "cartao" : (paymentMethod as any),
        installments: isCredit ? installments : null,
        deliveryType: shippingMethod,
        clientEmail: parsed.data.email,
        clientCpf: parsed.data.cpf,
        deliveryCep: parsed.data.cep,
        deliveryStreet: parsed.data.street,
        deliveryNumber: parsed.data.number,
        deliveryComplement: parsed.data.complement ?? "",
        deliveryNeighborhood: parsed.data.district,
        deliveryCity: parsed.data.city,
        deliveryState: parsed.data.state,
        deliveryReference: parsed.data.reference ?? "",
        pickupPoint: pickupChosen ? pickupChoiceOf(pickupChosen) : null,
        items: lines.map((l) => {
          const units = l.variant === "box" ? (l.product.unitsPerBox ?? 1) : 1;
          return {
            productId: l.product.id,
            name: l.displayName,
            price: l.unitPrice,
            listPrice: l.listPrice > l.unitPrice ? l.listPrice : undefined,
            quantity: l.qty,
            dosesPerUnit: (l.product.dosesPerUnit ?? 1) * units,
            weeksPerDose: l.product.weeksPerDose ?? 1,
            variant: l.variant,
            itemDiscountType: "none" as const,
            itemDiscountValue: 0,
          };
        }),
      });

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
          .replace(
            /{cupom}/g,
            coupon ? `${coupon.code}${couponDiscount > 0 ? ` (- ${brl(couponDiscount)})` : " (frete grátis)"}` : "",
          )
          .replace(/{total}/g, brl(payableTotal))
          .replace(/{parcelas}/g, installmentLabel)
          .replace(/{valor_parcela}/g, isCredit ? brl(installmentValue) : brl(payableTotal))
          .replace(/{taxa_cartao}/g, isCredit && creditSurcharge > 0 ? brl(creditSurcharge) : brl(0))
          .replace(/{forma_de_pagamento}/g, paymentLabel)
          .replace(/{ponto_retirada}/g, pickupChosen ? pickupText(pickupChoiceOf(pickupChosen)) : "");
      } else {
        const address =
          `${parsed.data.street}, ${parsed.data.number}` +
          `${parsed.data.complement ? ` - ${parsed.data.complement}` : ""}` +
          ` - ${parsed.data.district}, ${parsed.data.city}/${parsed.data.state} - CEP ${parsed.data.cep}` +
          `${parsed.data.reference ? ` (Ref.: ${parsed.data.reference})` : ""}`;
        message = [
          "Quero finalizar meu pedido! 🛍️",
          "",
          `📦 *Pedido #${created?.id ? created.id.slice(0, 8).toUpperCase() : "NOVO"}*`,
          "",
          `👤 *Cliente:* ${parsed.data.name}`,
          `📍 *Endereço:* ${address}`,
          ...(pickupChosen ? [`🏪 *Retirada no ponto:* ${pickupText(pickupChoiceOf(pickupChosen))}`] : []),
          "",
          "*Itens:*",
          lines.map((l) => `• ${l.qty}x ${l.displayName}`).join("\n"),
          "",
          `🚚 *Entrega:* ${shippingLabel} (${shippingPriceLabel})`,
          `💰 *Subtotal:* ${brl(subtotal)}`,
          ...(coupon
            ? [`🎟️ *Cupom ${coupon.code}:* ${couponDiscount > 0 ? `- ${brl(couponDiscount)}` : "Frete grátis"}`]
            : []),
          `🚚 *Frete:* ${brl(shipping)}`,
          ...(isCredit && creditSurcharge > 0 ? [`💳 *Acréscimo cartão:* ${brl(creditSurcharge)}`] : []),
          ...(isCredit ? [`🧾 *Parcelamento:* ${installments}x de ${brl(installmentValue)}`] : []),
          `💳 *Total:* ${brl(payableTotal)}`,
          "",
          `*Forma de pagamento:* ${paymentLabel}`,
        ].join("\n");
      }

      const url = waUrl(message);
      if (waWindow && !waWindow.closed) {
        waWindow.location.href = url;
        cartStorage.set({});
        navigate({ to: "/minha-conta" });
      } else {
        // Aba bloqueada pelo navegador: oferece o link na própria tela
        setPendingWaUrl(url);
      }
    } catch (e: any) {
      console.error("Checkout error:", e);
      if (waWindow && !waWindow.closed) waWindow.close();
      const detail = typeof e?.message === "string" ? e.message : "";
      setSubmitError(`Não foi possível finalizar agora.${detail ? ` (${detail})` : ""} Tente novamente em instantes.`);
      toast.error("Não foi possível finalizar agora. Tente novamente em instantes.");
    } finally {
      setBusy(false);
    }
  };

  const currentStep = STEPS.find((s) => s.id === step)!;

  /* ---------------- Empty state ---------------- */
  if (lines.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary px-4 font-sans">
        <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-card p-10 text-center shadow-[0_2px_40px_-24px_rgba(15,23,42,0.4)]">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/8 text-primary">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <p className="font-display text-lg font-bold text-foreground">Seu carrinho está vazio</p>
          <p className="mt-2 text-sm text-muted-foreground">Adicione produtos para continuar com o pedido.</p>
          <Button asChild className="mt-6 h-12 w-full rounded-full font-semibold">
            <Link to="/">Ver catálogo</Link>
          </Button>
        </div>
      </div>
    );
  }

  /* ---------------- Summary panel (left) ---------------- */
  const summaryRows = (
    <div className="space-y-3 text-sm">
      <SummaryRow label="Subtotal" value={brl(subtotal + promoDiscount)} />
      {promoDiscount > 0 && <SummaryRow label="Desconto" value={`− ${brl(promoDiscount)}`} />}
      {couponDiscount > 0 && <SummaryRow label={`Desconto (${coupon?.code})`} value={`− ${brl(couponDiscount)}`} />}
      <SummaryRow label="Frete" value={shippingPriceLabel} muted={shipping === 0} />
      <div className="pt-1">
        {coupon ? (
          <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-2">
            <span className="text-xs font-bold text-primary">🎟️ {coupon.code} aplicado</span>
            <button
              type="button"
              aria-label="Remover cupom"
              onClick={() => setCoupon(null)}
              className="text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex gap-2">
              <Input
                value={couponInput}
                onChange={(e) => {
                  setCouponInput(e.target.value.toUpperCase());
                  setCouponError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void applyCouponCode();
                  }
                }}
                placeholder="Cupom de desconto"
                aria-label="Cupom de desconto"
                className="h-9 text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={applyCouponCode}
                disabled={couponLoading || !couponInput.trim()}
                className="h-9 px-4 text-xs font-bold"
              >
                {couponLoading ? "..." : "Aplicar"}
              </Button>
            </div>
            {couponError && <p className="text-[11px] font-medium text-destructive">{couponError}</p>}
          </div>
        )}
      </div>
      {isCredit && creditSurcharge > 0 && (
        <SummaryRow label={`Taxa do cartão (${installments}x)`} value={`+ ${brl(creditSurcharge)}`} />
      )}
      {isCredit && <SummaryRow label="Parcelamento" value={`${installments}x de ${brl(installmentValue)}`} />}
      <div className="border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-bold text-foreground">Total</span>
          <span className="text-[15px] font-bold tabular-nums text-foreground">{brl(payableTotal)}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen font-sans text-foreground lg:grid lg:min-h-screen lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {/* ============ Painel de resumo ============ */}
      <aside className="glass-surface border-x-0 border-t-0 lg:border-b-0 lg:border-r">
        <div className="lg:sticky lg:top-0 lg:flex lg:min-h-screen lg:flex-col lg:justify-between lg:px-14 lg:py-14">
          {/* Mobile: barra compacta */}
          <div className="lg:hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Voltar
              </Link>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <Lock className="h-3 w-3 text-primary" /> Pedido seguro
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileSummary((v) => !v)}
              aria-expanded={mobileSummary}
              className="flex w-full items-center justify-between gap-3 border-t border-border px-4 py-3.5 text-left"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Total do pedido
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${mobileSummary ? "rotate-180" : ""}`} />
                </span>
                <span className="mt-0.5 block font-display text-[26px] font-bold leading-none tabular-nums text-foreground">
                  {brl(payableTotal)}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-card px-3 py-1 text-[11px] font-semibold text-muted-foreground ring-1 ring-border">
                {itemCount} {itemCount === 1 ? "item" : "itens"}
              </span>
            </button>
            {mobileSummary && (
              <div className="border-t border-border px-4 py-4">
                {summaryRows}
                <ul className="mt-4 space-y-2 border-t border-border pt-4">
                  {lines.map((l) => (
                    <li key={l.key} className="flex items-start justify-between gap-3 text-[13px]">
                      <span className="min-w-0 text-muted-foreground">
                        <span className="mr-1.5 font-semibold text-foreground">{l.qty}x</span>
                        {l.displayName}
                      </span>
                      <span className="shrink-0 tabular-nums text-foreground">{brl(l.unitPrice * l.qty)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Desktop */}
          <div className="hidden lg:block">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" /> Continuar comprando
            </Link>

            <div className="mt-10">
              <Logo tagline={false} />
            </div>

            <div className="brand-gradient relative mt-9 overflow-hidden rounded-[28px] px-7 py-7 text-primary-foreground shadow-[var(--glass-shadow-lg)]">
              <div
                className="promo-grain pointer-events-none absolute inset-y-0 right-0 w-2/5 opacity-60"
                aria-hidden
              />
              <div className="relative">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-85">Total do pedido</p>
                <p className="mt-2 font-display text-[44px] font-bold leading-none tabular-nums tracking-tight">
                  {brl(payableTotal)}
                </p>
                {isCredit && (
                  <span className="mt-4 inline-flex rounded-full bg-primary-foreground/15 px-4 py-1.5 text-sm ring-1 ring-primary-foreground/25">
                    {installments}x de <span className="ml-1 font-semibold">{brl(installmentValue)}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-[28px] border border-border/70 bg-card p-6 shadow-[var(--glass-shadow)]">
              <ul className="space-y-4">
                {lines.map((l) => (
                  <li key={l.key} className="flex items-center gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-secondary ring-1 ring-border">
                      {l.product.image ? (
                        <img
                          src={l.product.image}
                          alt={l.product.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-foreground">{l.product.name}</p>
                      <p className="text-[13px] text-muted-foreground">
                        {l.variant === "box" ? "Caixa" : "Ampola"} · {l.qty}x
                      </p>
                    </div>
                    <span className="shrink-0 text-[15px] font-bold tabular-nums text-foreground">
                      {brl(l.unitPrice * l.qty)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 border-t border-border pt-5">{summaryRows}</div>
            </div>
          </div>

          <div className="hidden lg:flex lg:items-center lg:gap-2 lg:pt-10">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span className="text-[13px] text-muted-foreground">Pedido seguro · Auravit</span>
          </div>
        </div>
      </aside>

      {/* ============ Painel de ação ============ */}
      <main className="px-3 py-4 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-[560px] overflow-hidden rounded-[32px] shadow-[var(--glass-shadow-lg)]">
          {/* Progresso */}
          <div className="brand-gradient px-6 pb-14 pt-7 text-primary-foreground sm:px-10">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-80">
                Etapa {step} de {STEPS.length}
              </p>
              <p className="text-[13px] font-semibold">{currentStep.label}</p>
            </div>
            <div className="mt-6 flex items-center">
              {STEPS.map((s, i) => (
                <div key={s.id} className={`flex items-center ${i < STEPS.length - 1 ? "flex-1" : ""}`}>
                  <button
                    type="button"
                    onClick={() => {
                      if (s.id < step) goTo(s.id);
                    }}
                    disabled={s.id > step}
                    aria-label={s.label}
                    aria-current={s.id === step ? "step" : undefined}
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold transition-all ${
                      s.id === step
                        ? "scale-110 bg-card text-primary shadow-lg"
                        : s.id < step
                          ? "cursor-pointer bg-primary-foreground/25 text-primary-foreground ring-1 ring-primary-foreground/40"
                          : "cursor-default bg-primary-foreground/10 text-primary-foreground/70"
                    }`}
                  >
                    {s.id}
                  </button>
                  {i < STEPS.length - 1 && (
                    <span
                      className={`mx-2 h-0.5 flex-1 rounded-full ${s.id < step ? "bg-primary-foreground/80" : "bg-primary-foreground/25"}`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="-mt-8 flex min-h-full w-full flex-col rounded-t-[32px] bg-card px-5 pb-8 pt-8 sm:px-10">
            <div key={step} className="flex-1 animate-in fade-in duration-300">
              {/* ---------- Etapa 1 ---------- */}
              {step === 1 && (
                <>
                  <SectionHeader
                    icon={UserRound}
                    title="Contato"
                    subtitle="Seus dados para identificação e comunicação."
                  />
                  <ErrorBanner
                    show={Object.keys(errors).length > 0}
                    message={submitError ?? "Preencha os campos obrigatórios para continuar."}
                  />
                  <div className="mt-7 space-y-4">
                    <Field id="ck-name" label="Nome completo" required error={errors.name}>
                      <Input
                        id="ck-name"
                        value={name}
                        autoComplete="name"
                        placeholder="Como consta no documento"
                        onChange={(e) => setName(e.target.value)}
                        className={inputCls(!!errors.name)}
                      />
                    </Field>
                    <Field id="ck-email" label="E-mail" required error={errors.email}>
                      <Input
                        id="ck-email"
                        type="email"
                        value={email}
                        autoComplete="email"
                        placeholder="voce@email.com"
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputCls(!!errors.email)}
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="ck-phone" label="Telefone" required error={errors.phone}>
                        <Input
                          id="ck-phone"
                          value={phone}
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="(00) 00000-0000"
                          onChange={(e) => setPhone(maskPhone(e.target.value))}
                          className={inputCls(!!errors.phone)}
                        />
                      </Field>
                      <Field id="ck-cpf" label="CPF" required error={errors.cpf}>
                        <Input
                          id="ck-cpf"
                          value={cpf}
                          inputMode="numeric"
                          placeholder="000.000.000-00"
                          onChange={(e) => setCpf(maskCPF(e.target.value))}
                          className={inputCls(!!errors.cpf)}
                        />
                      </Field>
                    </div>
                  </div>
                  <StepActions onNext={nextStep} />
                  <FootNote>Seus dados são usados apenas para processar e acompanhar seu pedido.</FootNote>
                </>
              )}

              {/* ---------- Etapa 2 ---------- */}
              {step === 2 && (
                <>
                  <SectionHeader
                    icon={MapPin}
                    title="Endereço de entrega"
                    subtitle="Informe o endereço onde deseja receber seu pedido."
                  />
                  <ErrorBanner
                    show={Object.keys(errors).length > 0}
                    message={submitError ?? "Preencha os campos obrigatórios para continuar."}
                  />
                  <div className="mt-7 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
                      <Field id="ck-cep" label="CEP" required error={errors.cep}>
                        <div className="relative">
                          <Input
                            id="ck-cep"
                            value={cep}
                            inputMode="numeric"
                            autoComplete="postal-code"
                            placeholder="00000-000"
                            onChange={(e) => onCepChange(e.target.value)}
                            className={inputCls(!!errors.cep)}
                          />
                          {cepLoading && (
                            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />
                          )}
                        </div>
                      </Field>
                      <Field id="ck-number" label="Número" required error={errors.number}>
                        <Input
                          id="ck-number"
                          value={number}
                          placeholder="123"
                          onChange={(e) => setNumber(e.target.value)}
                          className={inputCls(!!errors.number)}
                        />
                      </Field>
                    </div>
                    <Field id="ck-street" label="Rua / Logradouro" required error={errors.street}>
                      <Input
                        id="ck-street"
                        value={street}
                        placeholder="Av. Brasil"
                        onChange={(e) => setStreet(e.target.value)}
                        className={inputCls(!!errors.street)}
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="ck-comp" label="Complemento" hint="Opcional">
                        <Input
                          id="ck-comp"
                          value={complement}
                          placeholder="Apto, bloco..."
                          onChange={(e) => setComplement(e.target.value)}
                          className={inputCls(false)}
                        />
                      </Field>
                      <Field id="ck-district" label="Bairro" required error={errors.district}>
                        <Input
                          id="ck-district"
                          value={district}
                          placeholder="Centro"
                          onChange={(e) => setDistrict(e.target.value)}
                          className={inputCls(!!errors.district)}
                        />
                      </Field>
                    </div>
                    <Field id="ck-ref" label="Ponto de referência" hint="Opcional">
                      <Input
                        id="ck-ref"
                        value={reference}
                        placeholder="Próximo à praça, portão azul..."
                        onChange={(e) => setReference(e.target.value)}
                        className={inputCls(false)}
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
                      <Field id="ck-city" label="Cidade" required error={errors.city}>
                        <Input
                          id="ck-city"
                          value={city}
                          placeholder="Sua cidade"
                          onChange={(e) => setCity(e.target.value)}
                          className={inputCls(!!errors.city)}
                        />
                      </Field>
                      <Field id="ck-uf" label="Estado" required error={errors.state}>
                        <Input
                          id="ck-uf"
                          value={uf}
                          maxLength={2}
                          placeholder="UF"
                          onChange={(e) => setUf(e.target.value.toUpperCase())}
                          className={inputCls(!!errors.state)}
                        />
                      </Field>
                    </div>
                  </div>
                  <StepActions onBack={() => goTo(1)} onNext={nextStep} />
                </>
              )}

              {/* ---------- Etapa 3 ---------- */}
              {step === 3 && (
                <>
                  <SectionHeader title="Entrega e pagamento" subtitle="Escolha como receber e como prefere pagar." />

                  <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Como você quer receber?
                  </p>
                  <ErrorBanner show={!!errors.pickup} message={errors.pickup ?? ""} />
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <ChoiceCard
                      selected={shippingMethod === "standard" && deliveryMode === "casa"}
                      onSelect={chooseHome}
                      icon={Home}
                      title="Receber em casa"
                      description={
                        <>
                          {street}
                          {number ? `, ${number}` : ""}
                          <br />
                          {district}
                          {city ? `, ${city}` : ""}
                          {uf ? ` - ${uf}` : ""}
                        </>
                      }
                      price={`Transportadora · ${carrierToConsult ? "a consultar" : standardShipping === 0 ? "grátis" : brl(standardShipping)}`}
                    />
                    <ChoiceCard
                      selected={shippingMethod === "standard" && deliveryMode === "ponto"}
                      onSelect={choosePoint}
                      icon={Store}
                      title="Retirar em um ponto"
                      description={
                        pickupLoading && !pickupSearch ? (
                          "Procurando pontos perto de você…"
                        ) : nearbyPoints.length ? (
                          <>
                            {nearbyPoints.length} {nearbyPoints.length === 1 ? "ponto perto" : "pontos perto"} de você
                            <br />o mais perto a {fmtDistance(nearbyPoints[0].distancia)}
                          </>
                        ) : (
                          "Escolha um ponto perto de você para buscar o pedido"
                        )
                      }
                      price={`Transportadora · ${carrierToConsult ? "a consultar" : standardShipping === 0 ? "grátis" : brl(standardShipping)}`}
                    />
                  </div>
                  {shippingMethod === "standard" && deliveryMode === "ponto" && (
                    <div className="mt-3 rounded-2xl border border-border bg-card">
                      {pickup ? (
                        <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-start gap-3.5 px-4 py-4">
                          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/[0.07] text-primary">
                            <Store className="h-[18px] w-[18px]" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[14.5px] font-bold text-foreground">{pickup.nome}</span>
                            <span className="mt-0.5 block text-[13px] leading-relaxed text-muted-foreground">
                              {pickup.rua}, {pickup.bairro}
                              <br />
                              {hoursSummary(pickup.horas)}
                            </span>
                            <PickupStatus point={pickup} className="mt-1" />
                          </span>
                          <button
                            type="button"
                            onClick={() => setPickerOpen(true)}
                            className="text-[13.5px] font-bold text-primary hover:opacity-75"
                          >
                            Trocar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3 px-4 py-4">
                          <span className="text-sm text-muted-foreground">Nenhum ponto escolhido</span>
                          <button
                            type="button"
                            onClick={() => setPickerOpen(true)}
                            className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-primary hover:opacity-75"
                          >
                            <MapPin className="h-4 w-4" /> Escolher ponto
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  {motoboyAvailable && (
                    <div className="mt-3 overflow-hidden rounded-2xl border border-border">
                      <OptionRow
                        selected={shippingMethod === "motoboy"}
                        onSelect={() => {
                          setShippingMethod("motoboy");
                          setErrors({});
                        }}
                        icon={Bike}
                        title="Entrega por motoboy"
                        description={motoboyFee > 0 ? `Disponível para ${city}` : "Taxa a consultar no WhatsApp"}
                        right={motoboyFee === 0 ? "A consultar" : brl(motoboyFee)}
                      />
                    </div>
                  )}
                  {pickerOpen && (
                    <PickupPicker
                      cep={cep}
                      search={pickupSearch}
                      loading={pickupLoading}
                      initialId={pickup?.id ?? null}
                      onSearch={(data) => void searchPoints(data)}
                      onClose={() => setPickerOpen(false)}
                      onConfirm={(p) => {
                        setPickup(p);
                        setShippingMethod("standard");
                        setDeliveryMode("ponto");
                        setErrors({});
                        setPickerOpen(false);
                      }}
                    />
                  )}

                  <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Pagamento
                  </p>
                  <div className="mt-3 overflow-hidden rounded-2xl border border-border">
                    <OptionRow
                      selected={paymentMethod === "pix"}
                      onSelect={() => setPaymentMethod("pix")}
                      icon={QrCode}
                      title="Pix"
                      description="Sem taxas adicionais"
                      right="Sem juros"
                      free
                    />
                    <OptionRow
                      selected={isCredit}
                      onSelect={() => setPaymentMethod("cartao")}
                      icon={CreditCard}
                      title="Cartão de crédito"
                      description="Parcele em até 12x"
                    />
                  </div>

                  {isCredit && (
                    <div className="mt-3 animate-in fade-in duration-200">
                      <Label className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                        Parcelas
                      </Label>
                      <Select value={String(installments)} onValueChange={(v) => setInstallments(Number(v))}>
                        <SelectTrigger className="mt-3 h-12 rounded-xl border-border bg-card/70 text-foreground backdrop-blur-sm">
                          <SelectValue placeholder="Selecione o número de parcelas" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-border bg-card">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                            const { perInstallment } = priceFor(n);
                            const label = n === 1 ? "À vista" : `${n}x`;
                            return (
                              <SelectItem key={n} value={String(n)} className="text-sm">
                                {label} de {brl(perInstallment)}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <StepActions onBack={() => goTo(2)} onNext={nextStep} />
                  <FootNote>
                    Não pedimos dados de cartão aqui. O pagamento é combinado com nosso time pelo WhatsApp.
                  </FootNote>
                </>
              )}

              {/* ---------- Etapa 4 ---------- */}
              {step === 4 && (
                <>
                  <SectionHeader title="Confira seu pedido" subtitle="Revise as informações antes de finalizar." />

                  <div className="mt-7 divide-y divide-border overflow-hidden rounded-2xl border border-border">
                    <ReviewRow title="Seus dados" onEdit={() => goTo(1)}>
                      <p className="font-medium text-foreground">{name}</p>
                      <p className="truncate">{email}</p>
                      <p>
                        {phone} · CPF {cpf}
                      </p>
                    </ReviewRow>
                    <ReviewRow title="Endereço" onEdit={() => goTo(2)}>
                      <p>
                        {street}, {number}
                        {complement ? ` - ${complement}` : ""}
                      </p>
                      <p>
                        {district} — {city}/{uf}
                      </p>
                      <p>CEP {cep}</p>
                      {reference ? <p>Ref.: {reference}</p> : null}
                    </ReviewRow>
                    <ReviewRow title="Entrega" onEdit={() => goTo(3)}>
                      <p className="font-medium text-foreground">
                        {shippingLabel} · {shippingPriceLabel}
                      </p>
                      <p>{shippingEta}</p>
                      {pickupChosen && <p>{hoursSummary(pickupChosen.horas)}</p>}
                    </ReviewRow>
                    <ReviewRow title="Pagamento" onEdit={() => goTo(3)}>
                      <p className="font-medium text-foreground">
                        {isCredit
                          ? `Cartão de crédito · ${installments}x de ${brl(installmentValue)}`
                          : "Pix · sem taxas"}
                      </p>
                    </ReviewRow>
                  </div>

                  <div className="mt-5 rounded-2xl bg-secondary p-5">{summaryRows}</div>

                  <ErrorBanner show={!!submitError} message={submitError ?? ""} />
                  {pendingWaUrl && (
                    <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
                      <p className="font-semibold">Pedido criado com sucesso!</p>
                      <p className="mt-1">O navegador bloqueou a abertura automática do WhatsApp.</p>
                      <Button
                        asChild
                        className="mt-3 h-10 w-full rounded-full bg-emerald-600 text-[13px] font-bold text-white hover:bg-emerald-700"
                      >
                        <a
                          href={pendingWaUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => {
                            cartStorage.set({});
                          }}
                        >
                          <MessageCircle className="mr-2 h-4 w-4" /> Abrir WhatsApp
                        </a>
                      </Button>
                    </div>
                  )}

                  <div className="mt-8 space-y-3">
                    {!session && !authLoading ? (
                      <Button
                        onClick={() => navigate({ to: "/auth" })}
                        variant="outline"
                        className="h-13 w-full rounded-full text-[15px] font-semibold"
                      >
                        Entrar / criar conta
                      </Button>
                    ) : (
                      <Button
                        onClick={submit}
                        disabled={busy}
                        className="h-13 w-full rounded-full text-[15px] font-bold shadow-none"
                      >
                        {busy ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <MessageCircle className="mr-2 h-4 w-4" />
                        )}
                        Finalizar pelo WhatsApp
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => goTo(3)}
                      className="w-full py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Voltar
                    </button>
                  </div>

                  <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                    <Lock className="h-3 w-3" /> Você confirma tudo com nosso time antes de qualquer pagamento
                  </p>
                </>
              )}
            </div>

            <div className="mt-10 flex items-center justify-center gap-2 border-t border-border pt-6 lg:hidden">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] text-muted-foreground">Pedido seguro · Auravit</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ---------- UI primitives ---------- */

const inputCls = (invalid: boolean) =>
  `h-12 rounded-xl border bg-secondary px-3.5 text-[15px] shadow-none transition-colors placeholder:text-muted-foreground/50 focus:bg-card focus-visible:ring-2 focus-visible:ring-primary/20 ${
    invalid ? "border-destructive focus-visible:ring-destructive/20" : "border-border focus:border-primary"
  }`;

function SectionHeader({
  title,
  subtitle,
  icon: Icon,
}: {
  title: string;
  subtitle: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center gap-4">
      {Icon && (
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <div>
        <h2 className="font-display text-[22px] font-bold leading-tight tracking-tight text-foreground">{title}</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function FootNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-5 flex items-start gap-2 text-[12px] leading-relaxed text-muted-foreground">
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
      {children}
    </p>
  );
}

function ErrorBanner({ show, message }: { show: boolean; message: string }) {
  if (!show) return null;
  return (
    <div
      role="alert"
      className="mt-5 flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-[13px] font-medium text-destructive animate-in fade-in duration-200"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="text-[13px] font-semibold text-foreground">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden>
              *
            </span>
          )}
        </Label>
        {!required && !hint && <span className="text-[11px] text-muted-foreground">Opcional</span>}
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function StepActions({ onBack, onNext }: { onBack?: () => void; onNext: () => void }) {
  return (
    <div className="mt-8 space-y-3">
      <Button onClick={onNext} className="h-13 w-full rounded-full text-[15px] font-bold shadow-none">
        Continuar
      </Button>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="w-full py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Voltar
        </button>
      )}
    </div>
  );
}

function OptionRow({
  selected,
  onSelect,
  icon: Icon,
  title,
  description,
  right,
  free,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ElementType;
  title: string;
  description: string;
  right?: string;
  free?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 border-b border-border px-4 py-4 text-left transition-colors last:border-b-0 ${
        selected ? "bg-primary/6" : "bg-card hover:bg-secondary"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-foreground">{title}</span>
        <span className="block truncate text-[12px] text-muted-foreground">{description}</span>
      </span>
      {right && (
        <span
          className={`shrink-0 text-[13px] font-bold tabular-nums ${free ? "text-emerald-600" : "text-foreground"}`}
        >
          {right}
        </span>
      )}
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-primary bg-primary" : "border-border"}`}
      >
        {selected && <Check className="h-3 w-3 text-primary-foreground" />}
      </span>
    </button>
  );
}

function ReviewRow({ title, onEdit, children }: { title: string; onEdit?: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-4">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
        <div className="mt-1.5 space-y-0.5 text-[13px] leading-relaxed text-muted-foreground">{children}</div>
      </div>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-primary transition-opacity hover:opacity-70"
        >
          <Pencil className="h-3 w-3" /> Alterar
        </button>
      )}
    </div>
  );
}

function SummaryRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium tabular-nums ${muted ? "text-emerald-600" : "text-foreground"}`}>{value}</span>
    </div>
  );
}

/** Cartão grande da escolha de entrega (Receber em casa / Retirar em um ponto). */
function ChoiceCard({
  selected,
  onSelect,
  icon: Icon,
  title,
  description,
  price,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ElementType;
  title: string;
  description: React.ReactNode;
  price: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`relative grid content-start gap-2.5 rounded-2xl border-[1.5px] bg-card p-[18px] text-left transition-[border-color,box-shadow] ${
        selected ? "border-primary shadow-[0_0_0_3px_rgba(8,112,201,0.12)]" : "border-border hover:border-foreground/20"
      }`}
    >
      <span
        className={`absolute right-[18px] top-[18px] h-5 w-5 rounded-full border bg-card ${selected ? "border-[6px] border-primary" : "border-[1.5px] border-border"}`}
      />
      <span
        className={`grid h-10 w-10 place-items-center rounded-xl ${selected ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="text-[15px] font-bold text-foreground">{title}</span>
      <span className="text-[13px] leading-[1.45] text-muted-foreground">{description}</span>
      <span className="text-[14px] font-extrabold text-foreground">{price}</span>
    </button>
  );
}

/** Janela de escolha do ponto: lista à esquerda, mapa à direita (no celular, mapa em cima). */
function PickupPicker({
  cep,
  search,
  loading,
  initialId,
  onSearch,
  onClose,
  onConfirm,
}: {
  cep: string;
  search: PickupSearch | null;
  loading: boolean;
  initialId: string | null;
  onSearch: (data: { cep: string } | { lat: number; lng: number }) => void;
  onClose: () => void;
  onConfirm: (p: PickupPoint) => void;
}) {
  const [value, setValue] = useState(cep);
  const [selId, setSelId] = useState<string | null>(initialId);
  const points = search?.kind === "ok" ? search.pontos : [];
  const sel = points.find((p) => p.id === selId) ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (selId) document.getElementById(`pt-${selId}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selId]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (digitsOnly(value).length === 8) onSearch({ cep: digitsOnly(value) });
  };
  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (pos) => onSearch({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => toast.error("Não foi possível pegar sua localização."),
      { timeout: 10000, maximumAge: 300000 },
    );

  return createPortal(
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-[rgba(15,39,64,0.5)] sm:p-7"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Escolha o ponto de retirada"
        className="grid h-full w-full grid-rows-[auto_34vh_minmax(0,1fr)_auto] overflow-hidden bg-card shadow-[0_40px_90px_-30px_rgba(0,0,0,0.5)] sm:h-[min(680px,100%)] sm:w-[min(1080px,100%)] sm:rounded-[20px] md:grid-cols-[380px_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)_auto]"
      >
        <div className="col-span-full flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[18px]">
          <b className="hidden flex-1 text-base font-bold text-foreground md:block">Escolha o ponto de retirada</b>
          <form
            onSubmit={submit}
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-border px-2.5 text-muted-foreground focus-within:border-primary md:w-[260px] md:flex-none"
          >
            <Search className="h-4 w-4 shrink-0" />
            <input
              value={value}
              onChange={(e) => setValue(maskCEP(e.target.value))}
              inputMode="numeric"
              placeholder="Digite o CEP"
              aria-label="CEP para buscar pontos"
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-foreground outline-none"
            />
            {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />}
          </form>
          <button
            type="button"
            onClick={locate}
            aria-label="Usar minha localização"
            title="Usar minha localização"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-border text-primary"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-border text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <PickupMap
          className="row-start-2 min-h-0 md:col-start-2 md:row-span-2 md:row-start-2"
          points={points}
          origin={search?.kind === "ok" ? search.origem : null}
          selectedId={selId}
          onSelect={setSelId}
        />
        <div className="row-start-3 min-h-0 overflow-auto border-t border-border md:col-start-1 md:row-start-2 md:border-r md:border-t-0">
          {search?.kind === "ok" && points.length > 0 && (
            <p className="sticky top-0 z-[1] border-b border-border bg-card px-5 py-2.5 text-[12px] font-bold text-muted-foreground">
              {points.length} {points.length === 1 ? "ponto" : "pontos"} perto de você
            </p>
          )}
          {points.map((p, i) => (
            <div key={p.id} id={`pt-${p.id}`}>
              <PickupRow point={p} n={i + 1} selected={p.id === selId} onClick={() => setSelId(p.id)} />
            </div>
          ))}
          {!loading && search && (search.kind !== "ok" || points.length === 0) && (
            <p className="px-5 py-6 text-center text-sm text-muted-foreground">
              {search.kind === "cep_invalido"
                ? "Não encontramos esse CEP. Confira os números."
                : search.kind === "indisponivel"
                  ? "Não foi possível carregar os pontos agora. Tente de novo ou escolha Receber em casa."
                  : "Nenhum ponto de retirada perto deste endereço."}
            </p>
          )}
          {loading && !points.length && (
            <p className="px-5 py-6 text-center text-sm text-muted-foreground">Procurando pontos…</p>
          )}
        </div>
        <div className="row-start-4 border-t border-border px-4 py-3.5 sm:px-[18px] md:col-start-1 md:row-start-3 md:border-r">
          <Button
            type="button"
            disabled={!sel}
            onClick={() => sel && onConfirm(sel)}
            className="h-[46px] w-full rounded-full text-sm font-bold shadow-none"
          >
            {sel ? `Retirar em ${sel.nome}` : "Escolha um ponto"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
