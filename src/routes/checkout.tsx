import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ChevronDown,
  Loader2,
  Lock,
  MessageCircle,
  ShoppingBag,
  MapPin,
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
import { PickupMap, PickupRow, PickupStatus, geocodeAddress } from "@/hooks/use-mobile";
import { nearbyPickupPoints } from "@/lib/tracking.functions";
import {
  fmtDistance,
  hoursSummary,
  pickupChoiceOf,
  pickupText,
  type PickupPoint,
  type PickupSearch,
} from "@/utils/tracking";

/** Busca de pontos: CEP (com endereço, quando houver) ou localização. */
type PointQuery = { cep: string; endereco?: string } | { lat: number; lng: number };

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
  const [editAddress, setEditAddress] = useState(false);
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
  const searchPoints = async (data: PointQuery) => {
    setPickupLoading(true);
    try {
      // Endereço com número: o Google acha a casa; sem Google, o servidor tenta o endereço e depois o CEP.
      const geo = "endereco" in data && data.endereco ? await geocodeAddress(data.endereco) : null;
      setPickupSearch(await findPoints({ data: geo ?? data }));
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

  // Busca os pontos perto do endereço: com o número, acha a casa; só com o CEP, a região do CEP.
  const cepDigits = digitsOnly(cep);
  const fullAddress =
    cepDigits.length === 8 && street.trim() && number.trim() && city.trim()
      ? `${street.trim()}, ${number.trim()} - ${district.trim()}, ${city.trim()} - ${uf.trim()}, ${cepDigits}`
      : "";
  useEffect(() => {
    if (cepDigits.length !== 8) return;
    const t = window.setTimeout(
      () => void searchPoints(fullAddress ? { cep: cepDigits, endereco: fullAddress } : { cep: cepDigits }),
      fullAddress ? 900 : 400,
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cepDigits, fullAddress]);
  const nearbyPoints = pickupSearch?.kind === "ok" ? pickupSearch.pontos : [];
  const clearError = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  const chooseHome = () => {
    setShippingMethod("standard");
    setDeliveryMode("casa");
    clearError("pickup");
  };
  const choosePoint = () => {
    setShippingMethod("standard");
    setDeliveryMode("ponto");
    clearError("pickup");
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

  /** Confere todos os campos; mostra o erro em cada um e leva a tela até o primeiro. */
  const validateAll = (): boolean => {
    const next: Errors = {};
    if (!name.trim()) next.name = "Informe seu nome completo";
    else if (name.trim().length < 2) next.name = "Nome muito curto";
    if (!digitsOnly(phone)) next.phone = "Informe seu WhatsApp";
    else if (digitsOnly(phone).length < 10) next.phone = "Telefone inválido";
    if (!digitsOnly(cpf)) next.cpf = "Informe seu CPF";
    else if (!isValidCPF(cpf)) next.cpf = "CPF inválido";
    if (!email.trim()) next.email = "Informe seu e-mail";
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "E-mail inválido";
    if (!digitsOnly(cep)) next.cep = "Informe o CEP";
    else if (digitsOnly(cep).length !== 8) next.cep = "CEP inválido";
    if (!number.trim()) next.number = "Informe o número";
    if (!street.trim()) next.street = "Informe a rua";
    else if (street.trim().length < 3) next.street = "Endereço muito curto";
    if (!district.trim()) next.district = "Informe o bairro";
    if (!city.trim()) next.city = "Informe a cidade";
    if (!uf.trim()) next.state = "Informe o estado";
    else if (uf.trim().length !== 2) next.state = "UF inválida";
    if (shippingMethod === "standard" && deliveryMode === "ponto" && !pickup)
      next.pickup = "Escolha o ponto de retirada ou selecione Receber em casa.";
    setErrors(next);
    const keys = Object.keys(next);
    if (!keys.length) return true;
    if (next.street || next.district || next.city || next.state) setEditAddress(true);
    const order = ["name", "phone", "cpf", "email", "cep", "number", "street", "district", "city", "state", "pickup"];
    const ids: Record<string, string> = {
      name: "ck-name",
      phone: "ck-phone",
      cpf: "ck-cpf",
      email: "ck-email",
      cep: "ck-cep",
      number: "ck-number",
      street: "ck-street",
      district: "ck-district",
      city: "ck-city",
      state: "ck-uf",
      pickup: "ck-entrega",
    };
    const first = order.find((k) => keys.includes(k)) ?? keys[0];
    window.setTimeout(() => {
      const el = document.getElementById(ids[first] ?? "");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLInputElement) el.focus({ preventScroll: true });
    }, 60);
    return false;
  };

  const submit = async () => {
    if (authLoading) return;
    if (!session) {
      navigate({ to: "/auth" });
      return;
    }
    setSubmitError(null);
    setPendingWaUrl(null);
    if (!validateAll()) return;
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

  const priceText = (v: number, consult: boolean) => (consult ? "A consultar" : v === 0 ? "Grátis" : brl(v));
  const carrierPrice = priceText(standardShipping, carrierToConsult);
  const addressReady = !!street.trim() && !!city.trim() && !editAddress;

  /* ---------------- Resumo (direita / topo no celular) ---------------- */
  const couponBox = coupon ? (
    <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/[0.07] px-3 py-2.5">
      <span className="text-[13px] font-bold text-primary">Cupom {coupon.code} aplicado</span>
      <button
        type="button"
        aria-label="Remover cupom"
        onClick={() => setCoupon(null)}
        className="text-[13px] font-bold text-muted-foreground hover:text-foreground"
      >
        Remover
      </button>
    </div>
  ) : (
    <div className="space-y-1.5">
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
          className="h-[42px] rounded-[10px] text-[13.5px] font-semibold"
        />
        <Button
          type="button"
          variant="secondary"
          onClick={applyCouponCode}
          disabled={couponLoading || !couponInput.trim()}
          className="h-[42px] rounded-[10px] px-4 text-[13px] font-bold"
        >
          {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
        </Button>
      </div>
      {couponError && <p className="text-[12px] font-medium text-destructive">{couponError}</p>}
    </div>
  );

  const productList = (
    <ul className="space-y-3.5">
      {lines.map((l) => (
        <li key={l.key} className="flex items-center gap-3">
          <div className="relative h-[52px] w-[52px] shrink-0 rounded-xl bg-secondary ring-1 ring-border">
            {l.product.image ? (
              <img
                src={l.product.image}
                alt={l.product.name}
                loading="lazy"
                className="h-full w-full rounded-xl object-cover"
              />
            ) : null}
            <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-[11px] font-extrabold text-background">
              {l.qty}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-bold text-foreground">{l.product.name}</p>
            <p className="text-[12px] font-semibold text-muted-foreground">
              {l.variant === "box" ? "Caixa" : "Ampola"}
            </p>
          </div>
          <span className="shrink-0 text-[13.5px] font-bold tabular-nums text-foreground">
            {brl(l.unitPrice * l.qty)}
          </span>
        </li>
      ))}
    </ul>
  );

  const shippingRowLabel =
    shippingMethod === "motoboy" ? "Motoboy" : pickupChosen ? "Frete · retirada no ponto" : "Frete · transportadora";
  const totals = (
    <div className="space-y-3 text-sm">
      <SummaryRow label="Subtotal" value={brl(subtotal + promoDiscount)} />
      {promoDiscount > 0 && <SummaryRow label="Desconto" value={`− ${brl(promoDiscount)}`} />}
      {couponDiscount > 0 && <SummaryRow label={`Cupom ${coupon?.code}`} value={`− ${brl(couponDiscount)}`} />}
      <SummaryRow label={shippingRowLabel} value={shippingPriceLabel} muted={shipping === 0} />
      <div className="flex items-start justify-between gap-3 border-t border-border pt-3.5">
        <span className="text-[18px] font-extrabold text-foreground">Total</span>
        <span className="text-right">
          <span className="block text-[18px] font-extrabold tabular-nums text-foreground">{brl(payableTotal)}</span>
          {isCredit && installments > 1 && (
            <span className="block text-[12px] font-semibold text-muted-foreground">
              {installments}x de {brl(installmentValue)}
            </span>
          )}
        </span>
      </div>
    </div>
  );

  const finishButton =
    !session && !authLoading ? (
      <Button
        onClick={() => navigate({ to: "/auth" })}
        className="h-[52px] w-full rounded-full text-[15px] font-extrabold shadow-none"
      >
        Entrar para finalizar
      </Button>
    ) : (
      <Button
        onClick={submit}
        disabled={busy}
        className="h-[52px] w-full rounded-full bg-emerald-600 text-[15px] font-extrabold text-white shadow-none hover:bg-emerald-700"
      >
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <MessageCircle className="mr-2 h-[18px] w-[18px]" />
        )}
        Finalizar pelo WhatsApp
      </Button>
    );

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between px-4 sm:h-16 sm:px-7">
          <Link to="/" aria-label="Voltar à loja">
            <Logo tagline={false} />
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-muted-foreground">
            <Lock className="h-3.5 w-3.5" /> Compra segura
          </span>
        </div>
      </header>

      {/* Celular: resumo recolhido no topo */}
      <div className="border-b border-border bg-card lg:hidden">
        <button
          type="button"
          onClick={() => setMobileSummary((v) => !v)}
          aria-expanded={mobileSummary}
          className="flex w-full items-center justify-between px-4 py-3.5 text-[13.5px] font-bold text-primary"
        >
          <span className="inline-flex items-center gap-1.5">
            {mobileSummary ? "Ocultar resumo" : "Ver resumo"} · {itemCount} {itemCount === 1 ? "item" : "itens"}
            <ChevronDown className={`h-4 w-4 transition-transform ${mobileSummary ? "rotate-180" : ""}`} />
          </span>
          <span className="text-base font-extrabold tabular-nums text-foreground">{brl(payableTotal)}</span>
        </button>
        {mobileSummary && (
          <div className="space-y-4 px-4 pb-4">
            {productList}
            {couponBox}
            {totals}
          </div>
        )}
      </div>

      <div className="mx-auto grid max-w-[1080px] items-start gap-9 pb-32 sm:px-7 sm:py-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:pb-16">
        <main className="min-w-0">
          <div className="hidden px-4 sm:block sm:px-0">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">Finalizar pedido</h1>
            <p className="mt-1 text-sm text-muted-foreground">Confira seus dados e escolha como receber e pagar.</p>
          </div>

          <div className="mt-2 space-y-2 sm:mt-5 sm:space-y-3.5">
            {/* ---------- Contato ---------- */}
            <Block n={1} title="Contato">
              <Field id="ck-name" label="Nome completo" required error={errors.name}>
                <Input
                  id="ck-name"
                  value={name}
                  autoComplete="name"
                  placeholder="Como consta no documento"
                  onChange={(e) => {
                    setName(e.target.value);
                    clearError("name");
                  }}
                  className={inputCls(!!errors.name)}
                />
              </Field>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field id="ck-phone" label="WhatsApp" required error={errors.phone}>
                  <Input
                    id="ck-phone"
                    value={phone}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="(00) 00000-0000"
                    onChange={(e) => {
                      setPhone(maskPhone(e.target.value));
                      clearError("phone");
                    }}
                    className={inputCls(!!errors.phone)}
                  />
                </Field>
                <Field id="ck-cpf" label="CPF" required error={errors.cpf}>
                  <Input
                    id="ck-cpf"
                    value={cpf}
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    onChange={(e) => {
                      setCpf(maskCPF(e.target.value));
                      clearError("cpf");
                    }}
                    className={inputCls(!!errors.cpf)}
                  />
                </Field>
              </div>
              <Field id="ck-email" label="E-mail" required error={errors.email}>
                <Input
                  id="ck-email"
                  type="email"
                  value={email}
                  autoComplete="email"
                  placeholder="voce@email.com"
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearError("email");
                  }}
                  className={inputCls(!!errors.email)}
                />
              </Field>
            </Block>

            {/* ---------- Entrega ---------- */}
            <Block n={2} title="Entrega">
              <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3.5 sm:grid-cols-[minmax(0,1fr)_130px]">
                <Field id="ck-cep" label="CEP" required error={errors.cep}>
                  <div className="relative">
                    <Input
                      id="ck-cep"
                      value={cep}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="00000-000"
                      onChange={(e) => {
                        onCepChange(e.target.value);
                        setEditAddress(false);
                        clearError("cep");
                      }}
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
                    onChange={(e) => {
                      setNumber(e.target.value);
                      clearError("number");
                    }}
                    className={inputCls(!!errors.number)}
                  />
                </Field>
              </div>

              {addressReady ? (
                <div className="flex items-start gap-3 rounded-xl bg-secondary px-4 py-3.5 text-[13.5px] leading-relaxed text-muted-foreground">
                  <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-foreground">{street}</span>
                    {district}
                    {district ? ", " : ""}
                    {city}
                    {uf ? ` - ${uf}` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditAddress(true)}
                    className="shrink-0 text-[13px] font-bold text-primary hover:opacity-75"
                  >
                    Alterar
                  </button>
                </div>
              ) : (
                <>
                  <Field id="ck-street" label="Rua" required error={errors.street}>
                    <Input
                      id="ck-street"
                      value={street}
                      placeholder="Av. Brasil"
                      onChange={(e) => {
                        setStreet(e.target.value);
                        clearError("street");
                      }}
                      className={inputCls(!!errors.street)}
                    />
                  </Field>
                  <Field id="ck-district" label="Bairro" required error={errors.district}>
                    <Input
                      id="ck-district"
                      value={district}
                      placeholder="Centro"
                      onChange={(e) => {
                        setDistrict(e.target.value);
                        clearError("district");
                      }}
                      className={inputCls(!!errors.district)}
                    />
                  </Field>
                  <div className="grid grid-cols-[minmax(0,1fr)_90px] gap-3.5 sm:grid-cols-[minmax(0,1fr)_130px]">
                    <Field id="ck-city" label="Cidade" required error={errors.city}>
                      <Input
                        id="ck-city"
                        value={city}
                        placeholder="Sua cidade"
                        onChange={(e) => {
                          setCity(e.target.value);
                          clearError("city");
                        }}
                        className={inputCls(!!errors.city)}
                      />
                    </Field>
                    <Field id="ck-uf" label="UF" required error={errors.state}>
                      <Input
                        id="ck-uf"
                        value={uf}
                        maxLength={2}
                        placeholder="RJ"
                        onChange={(e) => {
                          setUf(e.target.value.toUpperCase());
                          clearError("state");
                        }}
                        className={inputCls(!!errors.state)}
                      />
                    </Field>
                  </div>
                </>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field id="ck-comp" label="Complemento" hint="Opcional">
                  <Input
                    id="ck-comp"
                    value={complement}
                    placeholder="Apto, bloco"
                    onChange={(e) => setComplement(e.target.value)}
                    className={inputCls(false)}
                  />
                </Field>
                <Field id="ck-ref" label="Referência" hint="Opcional">
                  <Input
                    id="ck-ref"
                    value={reference}
                    placeholder="Perto de…"
                    onChange={(e) => setReference(e.target.value)}
                    className={inputCls(false)}
                  />
                </Field>
              </div>

              <div id="ck-entrega" className="space-y-3 pt-1">
                <p className="text-[13px] font-bold text-foreground">Como você quer receber?</p>
                {errors.pickup && (
                  <p role="alert" className="flex items-center gap-1.5 text-[13px] font-semibold text-destructive">
                    <AlertTriangle className="h-4 w-4" /> {errors.pickup}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <ChoiceCard
                    selected={shippingMethod === "standard" && deliveryMode === "casa"}
                    onSelect={chooseHome}
                    icon={Home}
                    title="Receber em casa"
                    description="Transportadora, com rastreio"
                    price={carrierPrice}
                  />
                  <ChoiceCard
                    selected={shippingMethod === "standard" && deliveryMode === "ponto"}
                    onSelect={choosePoint}
                    icon={Store}
                    title="Retirar em um ponto"
                    description={
                      pickupLoading && !pickupSearch
                        ? "Procurando pontos…"
                        : nearbyPoints.length
                          ? `${nearbyPoints.length} ${nearbyPoints.length === 1 ? "ponto perto" : "pontos perto"}, o mais perto a ${fmtDistance(nearbyPoints[0].distancia)}`
                          : "Busque o pedido num ponto perto de você"
                    }
                    price={carrierPrice}
                  />
                </div>
                {shippingMethod === "standard" && deliveryMode === "ponto" && (
                  <div className="rounded-[14px] border border-border">
                    {pickup ? (
                      <div className="grid grid-cols-[38px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3.5">
                        <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px] bg-primary/[0.07] text-primary">
                          <Store className="h-[17px] w-[17px]" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] font-bold text-foreground">{pickup.nome}</span>
                          <span className="mt-0.5 block text-[13px] leading-relaxed text-muted-foreground">
                            {pickup.rua}, {pickup.bairro.split(",")[0]}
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
                      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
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
                  <div className="overflow-hidden rounded-[14px] border border-border">
                    <RadioRow
                      selected={shippingMethod === "motoboy"}
                      onSelect={() => {
                        setShippingMethod("motoboy");
                        clearError("pickup");
                      }}
                      title="Motoboy"
                      description={`Entrega em ${city}, combinada pelo WhatsApp`}
                      right={motoboyFee === 0 ? "A consultar" : brl(motoboyFee)}
                    />
                  </div>
                )}
              </div>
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
                    clearError("pickup");
                    setPickerOpen(false);
                  }}
                />
              )}
            </Block>

            {/* ---------- Pagamento ---------- */}
            <Block n={3} title="Pagamento">
              <div className="overflow-hidden rounded-[14px] border border-border">
                <RadioRow
                  selected={paymentMethod === "pix"}
                  onSelect={() => setPaymentMethod("pix")}
                  title="Pix"
                  description="Sem taxas"
                  right={brl(total)}
                  free
                />
                <RadioRow
                  selected={isCredit}
                  onSelect={() => {
                    setPaymentMethod("cartao");
                    if (installments < 1) setInstallments(1);
                  }}
                  title="Cartão de crédito"
                  description="Em até 12x"
                  right="até 12x"
                />
              </div>
              {isCredit && (
                <div className="space-y-1.5">
                  <Label htmlFor="ck-parcelas" className="text-[13px] font-bold text-foreground">
                    Parcelas
                  </Label>
                  <select
                    id="ck-parcelas"
                    value={installments}
                    onChange={(e) => setInstallments(Number(e.target.value))}
                    className="h-12 w-full rounded-xl border border-border bg-card px-3 text-[15px] font-semibold text-foreground outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                      const { perInstallment, totalWithFee } = priceFor(n);
                      return (
                        <option key={n} value={n}>
                          {n === 1 ? `À vista · ${brl(totalWithFee)}` : `${n}x de ${brl(perInstallment)}`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </Block>
          </div>

          <div className="space-y-3 px-4 sm:px-0">
            <ErrorBanner show={!!submitError} message={submitError ?? ""} />
            {pendingWaUrl && (
              <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
                <p className="font-semibold">Pedido criado com sucesso!</p>
                <p className="mt-1">O navegador bloqueou a abertura automática do WhatsApp.</p>
                <Button
                  asChild
                  className="mt-3 h-10 w-full rounded-full bg-emerald-600 text-[13px] font-bold text-white hover:bg-emerald-700"
                >
                  <a href={pendingWaUrl} target="_blank" rel="noreferrer" onClick={() => cartStorage.set({})}>
                    <MessageCircle className="mr-2 h-4 w-4" /> Abrir WhatsApp
                  </a>
                </Button>
              </div>
            )}
            <div className="hidden space-y-3 pt-5 lg:block">
              {finishButton}
              <p className="flex items-center justify-center gap-1.5 text-[12px] text-muted-foreground">
                <Lock className="h-3 w-3" /> Você confirma tudo com nosso time antes de pagar.
              </p>
            </div>
          </div>
        </main>

        {/* Computador: resumo fixo */}
        <aside className="sticky top-6 hidden space-y-4 rounded-[18px] border border-border bg-card p-[22px] lg:block">
          <h2 className="text-[15px] font-extrabold text-foreground">Resumo do pedido</h2>
          {productList}
          <div className="border-t border-border" />
          {couponBox}
          {totals}
        </aside>
      </div>

      {/* Celular: total e botão presos embaixo */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-4 pb-4 pt-3 lg:hidden">
        <div className="mb-2 flex items-center justify-between text-[13px] font-semibold text-muted-foreground">
          <span>Total</span>
          <span className="text-base font-extrabold tabular-nums text-foreground">{brl(payableTotal)}</span>
        </div>
        {finishButton}
      </div>
    </div>
  );
}

/** Bloco numerado da página (Contato, Entrega, Pagamento). */
function Block({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-y border-border bg-card sm:rounded-[18px] sm:border">
      <div className="flex items-center gap-3 px-4 pb-1 pt-4 sm:px-[22px] sm:pt-[18px]">
        <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-primary text-[12px] font-extrabold text-primary-foreground">
          {n}
        </span>
        <h2 className="text-base font-extrabold text-foreground">{title}</h2>
      </div>
      <div className="space-y-3.5 px-4 pb-5 pt-3 sm:px-[22px] sm:pb-[22px]">{children}</div>
    </section>
  );
}

/** Linha de opção com rádio à esquerda e valor à direita. */
function RadioRow({
  selected,
  onSelect,
  title,
  description,
  right,
  free,
}: {
  selected: boolean;
  onSelect: () => void;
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
      className={`grid w-full grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-3.5 border-b border-border px-4 py-[15px] text-left transition-colors last:border-b-0 ${
        selected ? "bg-primary/[0.07]" : "bg-card hover:bg-secondary/50"
      }`}
    >
      <span
        className={`mt-px h-5 w-5 rounded-full bg-card ${selected ? "border-[6px] border-primary" : "border-[1.5px] border-border"}`}
      />
      <span className="min-w-0">
        <span className="block text-[14.5px] font-bold text-foreground">{title}</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{description}</span>
      </span>
      {right && (
        <span
          className={`whitespace-nowrap text-[14px] font-extrabold tabular-nums ${free ? "text-emerald-600" : "text-foreground"}`}
        >
          {right}
        </span>
      )}
    </button>
  );
}

/* ---------- UI primitives ---------- */

const inputCls = (invalid: boolean) =>
  `h-12 rounded-xl border bg-card px-3.5 text-[15px] font-semibold shadow-none transition-colors placeholder:font-medium placeholder:text-muted-foreground/60 focus-visible:ring-[3px] focus-visible:ring-primary/15 ${
    invalid ? "border-destructive focus-visible:ring-destructive/15" : "border-border focus:border-primary"
  }`;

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
  onSearch: (data: PointQuery) => void;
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
    const v = value.trim();
    if (/^[\d.\s-]+$/.test(v)) {
      if (digitsOnly(v).length === 8) onSearch({ cep: digitsOnly(v) });
    } else if (v.length >= 5) onSearch({ cep: "", endereco: v });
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
              onChange={(e) => setValue(/^[\d.\s-]*$/.test(e.target.value) ? maskCEP(e.target.value) : e.target.value)}
              placeholder="CEP ou endereço com número"
              aria-label="CEP ou endereço para buscar pontos"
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
                ? "Não encontramos esse CEP ou endereço. Confira e tente de novo."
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
