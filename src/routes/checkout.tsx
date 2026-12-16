import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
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
  Check,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { z } from "zod";

import { SecureHeader } from "@/components/brand/Logo";
import { CompreJunto, compreJuntoItems } from "@/components/catalog/CompreJunto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { cartStorage } from "@/services/storage";
import { effectivePrice, parseCartKey, variantLabel, type Product } from "@/types";
import { brl, digitsOnly, isValidCPF, maskCEP, maskCPF, maskPhone } from "@/utils/format";
import { findMotoboyRule, normalizePlace } from "@/utils/link-freight";
import { calculateCreditCharge } from "@/utils/payment-fees";
import {
  useShopProducts,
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
import { PixTela } from "@/components/routes/PixQrDialog";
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

/** Pedido feito, esperando o Pix. O resumo é só para mostrar na tela (o carrinho já foi esvaziado). */
type PixOrder = { orderId: string; expected: number; at: number; resumo?: Resumo };
type Resumo = {
  items: { key: string; name: string; image?: string; variant: string; qty: number; total: number }[];
  rows: { label: string; value: string; muted?: boolean }[];
  total: number;
};

type Errors = Partial<Record<string, string>>;
const CONTACT_KEYS = ["name", "phone", "cpf", "email"];
const DELIVERY_KEYS = ["cep", "number", "street", "district", "city", "state", "pickup"];

function CheckoutPage() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  // Inclui os ocultos que estão no "Compre junto", para o carrinho não perder esses itens.
  const { data: products = [] } = useShopProducts();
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
  /** Pedido feito, esperando o Pix (volta para esta tela se a cliente recarregar). */
  const [pixOrder, setPixOrder] = useState<PixOrder | null>(null);
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("auravit:pix") || "null");
      const cartEmpty = Object.keys(cartStorage.get() || {}).length === 0;
      if (p?.orderId && cartEmpty && Date.now() - Number(p.at) < 40 * 60_000) setPixOrder(p);
    } catch {
      /* sem Pix guardado */
    }
  }, []);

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
  /** Etapa aberta: 1 Identificação, 2 Entrega, 3 Pagamento. */
  const [step, setStep] = useState(1);
  const firstStepRender = useRef(true);
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    window.setTimeout(() => {
      document.getElementById(`ck-step-${step}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }, [step]);

  const [shippingMethod, setShippingMethod] = useState<"standard" | "motoboy">("standard");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "cartao">("pix");
  const [installments, setInstallments] = useState(1);

  // Transportadora: receber em casa ou retirar num ponto da SPX (opcional).
  const [deliveryMode, setDeliveryMode] = useState<"casa" | "ponto">("casa");
  const [pickup, setPickup] = useState<PickupPoint | null>(null);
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
          displayName: [product.name, variantLabel(product, variant)].filter(Boolean).join(" · "),
        } as Line;
      })
      .filter(Boolean) as Line[];
  }, [cart, products]);

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  // Desconto de promoção: diferença entre o preço cheio e o promocional cobrado.
  const promoDiscount = lines.reduce((s, l) => s + Math.max(0, l.listPrice - l.unitPrice) * l.qty, 0);

  const motoboyRule = useMemo(() => findMotoboyRule(deliveryRules, city, district), [deliveryRules, city, district]);

  const motoboyFee = motoboyRule ? motoboyRule.fee : 0;
  const motoboyAvailable = !!motoboyRule;

  useEffect(() => {
    if (!motoboyAvailable && shippingMethod === "motoboy") setShippingMethod("standard");
  }, [motoboyAvailable, shippingMethod]);

  // Transportadora: valor da cidade (se cadastrado) ou o valor fixo de Configurações.
  const cityCarrierFee = useMemo(() => {
    const n = normalizePlace(city);
    if (!n) return null;
    return deliveryRules.find((r) => normalizePlace(r.city) === n && !r.region)?.carrierFee ?? null;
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
  // Nova busca sem o ponto escolhido (endereço mudou): limpa a escolha.
  useEffect(() => {
    if (pickup && pickupSearch?.kind === "ok" && !pickupSearch.pontos.some((p) => p.id === pickup.id)) setPickup(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickupSearch]);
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
  };
  const freeByCoupon = coupon?.type === "free_shipping";
  const shippingPriceLabel = freeByCoupon
    ? "Grátis (cupom)"
    : (shippingMethod === "motoboy" && shipping === 0) || (shippingMethod === "standard" && carrierToConsult)
      ? "A consultar"
      : shipping === 0
        ? "Grátis"
        : brl(shipping);
  // Frete a consultar: o valor final ainda não existe, então segue pelo WhatsApp como antes.
  const viaPix = shippingPriceLabel !== "A consultar";

  const shippingRowLabel =
    shippingMethod === "motoboy" ? "Motoboy" : pickupChosen ? "Frete · retirada no ponto" : "Frete · transportadora";
  const resumo: Resumo = {
    items: lines.map((l) => ({
      key: l.key,
      name: l.product.name,
      image: l.product.image,
      variant: variantLabel(l.product, l.variant),
      qty: l.qty,
      total: l.unitPrice * l.qty,
    })),
    rows: [
      { label: "Subtotal", value: brl(subtotal + promoDiscount) },
      ...(promoDiscount > 0 ? [{ label: "Desconto", value: `− ${brl(promoDiscount)}` }] : []),
      ...(couponDiscount > 0 ? [{ label: `Cupom ${coupon?.code}`, value: `− ${brl(couponDiscount)}` }] : []),
      { label: shippingRowLabel, value: shippingPriceLabel, muted: shipping === 0 },
    ],
    total,
  };

  const waUrl = (message: string) => {
    const text = encodeURIComponent(message);
    const target = STORE_WHATSAPP ? digitsOnly(STORE_WHATSAPP) : "";
    return target ? `https://wa.me/${target}?text=${text}` : `https://wa.me/?text=${text}`;
  };

  /** Confere todos os campos; mostra o erro em cada um e leva a tela até o primeiro. */
  const validateAll = (only?: string[]): boolean => {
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
    if (only) for (const k of Object.keys(next)) if (!only.includes(k)) delete next[k];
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
    if (!only) setStep(CONTACT_KEYS.includes(first) ? 1 : 2);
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
    const waWindow = !viaPix && typeof window !== "undefined" ? window.open("", "_blank") : null;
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
        status: "pending",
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

      if (viaPix && created?.id) {
        const p: PixOrder = { orderId: created.id, expected: total, at: Date.now(), resumo };
        try {
          // Foto embutida pesa demais para o armazenamento do navegador: fica só na tela.
          const leve = resumo.items.map((i) => (i.image?.startsWith("data:") ? { ...i, image: undefined } : i));
          localStorage.setItem("auravit:pix", JSON.stringify({ ...p, resumo: { ...resumo, items: leve } }));
        } catch {
          /* sem armazenamento: a tela segue mesmo assim */
        }
        cartStorage.set({});
        setPixOrder(p);
        window.scrollTo({ top: 0 });
        return;
      }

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

  /* ---------------- Tela do Pix ---------------- */
  if (pixOrder) {
    const r = pixOrder.resumo;
    const codigo = `#AV${pixOrder.orderId.slice(0, 6).toUpperCase()}`;
    return (
      <div className="min-h-screen bg-background font-sans text-foreground">
        <SecureHeader label="Pagamento seguro" />
        <PixTela
          alvo={{ orderId: pixOrder.orderId, expected: pixOrder.expected }}
          resumo={
            r && (
              <>
                <SummaryTotals rows={r.rows} total={r.total} />
                <SummaryItems items={r.items} />
              </>
            )
          }
          resumoTotal={r?.total}
          resumoItens={r?.items.reduce((s, i) => s + i.qty, 0)}
          onPaid={() => {
            try {
              localStorage.removeItem("auravit:pix");
            } catch {
              /* nada */
            }
          }}
          pago={
            <Button asChild className="h-12 rounded-full text-[15px] font-extrabold shadow-none">
              <Link to="/minha-conta">Ver meus pedidos</Link>
            </Button>
          }
          semPix={
            <Button
              asChild
              className="h-12 rounded-full bg-emerald-600 text-[15px] font-extrabold text-white shadow-none hover:bg-emerald-700"
            >
              <a href={waUrl(`Olá! Fiz o pedido ${codigo} no site e quero pagar.`)} target="_blank" rel="noreferrer">
                <MessageCircle className="mr-2 h-[18px] w-[18px]" /> Falar com a Auravit no WhatsApp
              </a>
            </Button>
          }
        />
      </div>
    );
  }

  /* ---------------- Empty state ---------------- */
  if (lines.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary px-4 font-sans">
        <div className="w-full max-w-sm card-float p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <p className="font-display text-lg font-bold text-foreground">Seu carrinho está vazio</p>
          <p className="mt-2 text-sm text-muted-foreground">Adicione produtos para continuar com o pedido.</p>
          <Button asChild className="mt-6 h-11 w-full rounded-full font-bold">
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
    <div className="flex items-center justify-between rounded-[18px] border border-primary/30 bg-primary/[0.07] px-3 py-2.5">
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
          className="h-[46px] rounded-full border border-border bg-card text-[13.5px] font-semibold shadow-none"
        />
        <Button
          type="button"
          variant="secondary"
          onClick={applyCouponCode}
          disabled={couponLoading || !couponInput.trim()}
          className="h-[46px] rounded-full px-4 text-[13px] font-extrabold shadow-none"
        >
          {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
        </Button>
      </div>
      {couponError && <p className="text-[12px] font-medium text-destructive">{couponError}</p>}
    </div>
  );

  const productList = <SummaryItems items={resumo.items} />;

  // "Aproveite e leve junto": sugestões dos produtos que estão no carrinho e que ainda não estão nele.
  const cartIds = Object.keys(cart).map((k) => parseCartKey(k).productId);
  const leveJunto = compreJuntoItems(
    cartIds.flatMap((id) => products.find((p) => p.id === id)?.relatedProductIds ?? []),
    products,
    cartIds,
  );
  const totals = (
    <SummaryTotals
      rows={resumo.rows}
      total={payableTotal}
      note={isCredit && installments > 1 ? `${installments}x de ${brl(installmentValue)}` : ""}
    />
  );

  const finishButton =
    !session && !authLoading ? (
      <Button
        onClick={() => navigate({ to: "/auth" })}
        className="h-[46px] w-full rounded-full text-[15px] font-extrabold shadow-none"
      >
        Entrar para finalizar
      </Button>
    ) : (
      <Button
        onClick={submit}
        disabled={busy}
        className={`h-[46px] w-full rounded-full text-[15px] font-extrabold shadow-none ${
          viaPix ? "" : "bg-emerald-600 text-white hover:bg-emerald-700"
        }`}
      >
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : viaPix ? null : (
          <MessageCircle className="mr-2 h-[18px] w-[18px]" />
        )}
        {viaPix ? `Pagar com Pix · ${brl(total)}` : "Finalizar pelo WhatsApp"}
      </Button>
    );

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <SecureHeader label="Pagamento seguro" />

      {/* Celular: resumo recolhido no topo */}
      <div className="bg-hero-top px-4 pt-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileSummary((v) => !v)}
          aria-expanded={mobileSummary}
          className={`flex w-full items-center justify-between bg-card px-4 py-3.5 text-[13.5px] font-extrabold text-primary ${mobileSummary ? "rounded-t-[20px]" : "rounded-[20px]"}`}
        >
          <span className="inline-flex items-center gap-1.5">
            {mobileSummary ? "Ocultar resumo" : "Ver resumo"} · {itemCount} {itemCount === 1 ? "item" : "itens"}
            <ChevronDown className={`h-4 w-4 transition-transform ${mobileSummary ? "rotate-180" : ""}`} />
          </span>
          <span className="text-base font-extrabold tabular-nums text-foreground">{brl(payableTotal)}</span>
        </button>
        {mobileSummary && (
          <div className="space-y-4 rounded-b-[20px] bg-card px-4 pb-4">
            {couponBox}
            {totals}
            {productList}
          </div>
        )}
      </div>

      {/* Faixa azul com o título; os blocos flutuam sobre ela. */}
      <div className="rounded-b-[26px] pb-[84px] hero-blue sm:rounded-b-[36px] sm:pb-[104px]">
        <div className="mx-auto max-w-[1200px] px-4 pt-4 sm:px-6 sm:pt-8">
          <h1 className="font-display text-[24px] font-extrabold leading-tight tracking-tight text-primary-foreground sm:text-[32px]">
            Finalizar pedido
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-primary-foreground/80">Confira seus dados, a entrega e pague com Pix.</p>
        </div>
      </div>

      <div className="relative mx-auto -mt-[68px] grid max-w-[1200px] items-start gap-7 px-4 pb-12 sm:-mt-[84px] sm:px-6 sm:pb-[60px] lg:grid-cols-[minmax(0,1fr)_370px]">
        <main className="min-w-0">
          <div className="space-y-3.5">
            {/* Celular: "Aproveite e leve junto" fica à vista antes das etapas. */}
            <CompreJunto items={leveJunto} cart={cart} className="lg:hidden" />
            {/* ---------- Identificação ---------- */}
            <Block
              n={1}
              title="Identificação"
              intro="Usamos seus dados para identificar o pedido e avisar sobre a entrega."
              state={step === 1 ? "open" : "done"}
              onEdit={() => setStep(1)}
              summary={[name, phone, email, `CPF ${cpf.slice(0, 3)}.***.***-${cpf.slice(-2)}`].filter(Boolean)}
            >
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
                    required
                    aria-required="true"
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
              <Button
                type="button"
                onClick={() => validateAll(CONTACT_KEYS) && setStep(2)}
                className="mt-1 h-[46px] w-full rounded-full text-[15px] font-extrabold shadow-none"
              >
                Ir para entrega
              </Button>
            </Block>

            {/* ---------- Entrega ---------- */}
            <Block
              n={2}
              title="Entrega"
              state={step === 2 ? "open" : step > 2 ? "done" : "wait"}
              hint="Preencha seus dados para continuar"
              onEdit={() => setStep(2)}
              summary={[
                pickupChosen
                  ? `Retirada no ponto: ${pickupChosen.nome}, ${pickupChosen.rua}, ${pickupChosen.bairro}`
                  : `${street}, ${number}${complement ? `, ${complement}` : ""}, ${district}`,
                ...(pickupChosen ? [] : [`${city}${uf ? ` - ${uf}` : ""}`, `CEP ${cep}`]),
                shippingMethod === "motoboy" ? `Motoboy ${shippingPriceLabel}` : `Transportadora ${shippingPriceLabel}`,
              ].filter(Boolean)}
            >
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
                <div className="flex items-start gap-3 rounded-[18px] bg-secondary px-4 py-3.5 text-[13.5px] leading-relaxed text-muted-foreground">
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
                <div role="radiogroup" aria-label="Como você quer receber?" className="grid gap-2.5">
                  <RadioRow
                    selected={shippingMethod === "standard" && deliveryMode === "casa"}
                    onSelect={chooseHome}
                    title="Receber em casa"
                    description="Transportadora, com rastreio"
                    right={carrierPrice}
                  />
                  <RadioRow
                    selected={shippingMethod === "standard" && deliveryMode === "ponto"}
                    onSelect={choosePoint}
                    title="Retirar em um ponto"
                    description={
                      pickupLoading && !pickupSearch
                        ? "Procurando pontos…"
                        : nearbyPoints.length
                          ? `${nearbyPoints.length} ${nearbyPoints.length === 1 ? "ponto perto" : "pontos perto"}, o mais perto a ${fmtDistance(nearbyPoints[0].distancia)}`
                          : "Busque o pedido num ponto perto de você"
                    }
                    right={carrierPrice}
                  />
                  {motoboyAvailable && (
                    <RadioRow
                      selected={shippingMethod === "motoboy"}
                      onSelect={() => {
                        setShippingMethod("motoboy");
                        clearError("pickup");
                      }}
                      title="Motoboy"
                      description={`Entrega em ${city}, combinada pelo WhatsApp`}
                      right={brl(motoboyFee)}
                    />
                  )}
                </div>
                {shippingMethod === "standard" && deliveryMode === "ponto" && (
                  <PickupList
                    cepOk={cepDigits.length === 8}
                    search={pickupSearch}
                    loading={pickupLoading}
                    selectedId={pickup?.id ?? null}
                    onSelect={(p) => {
                      setPickup(p);
                      clearError("pickup");
                    }}
                  />
                )}
              </div>
              <Button
                type="button"
                onClick={() => validateAll(DELIVERY_KEYS) && setStep(3)}
                className="mt-1 h-[46px] w-full rounded-full text-[15px] font-extrabold shadow-none"
              >
                Ir para pagamento
              </Button>
            </Block>

            {/* ---------- Pagamento ---------- */}
            <Block
              n={3}
              title="Pagamento"
              state={step === 3 ? "open" : "wait"}
              hint={step === 1 ? "Preencha seus dados para continuar" : "Escolha a entrega para continuar"}
            >
              <div className="grid gap-2.5">
                <RadioRow
                  selected
                  onSelect={() => setPaymentMethod("pix")}
                  title="Pix"
                  description={
                    viaPix
                      ? "Aprovação na hora · QR Code ou copia e cola"
                      : "O Pix é enviado pelo WhatsApp depois de combinar o frete"
                  }
                  right={brl(total)}
                />
              </div>
              <div className="space-y-2 pt-1">
                {finishButton}
                <p className="flex items-center justify-center gap-1.5 text-[12px] text-muted-foreground">
                  <Lock className="h-3 w-3" />{" "}
                  {viaPix
                    ? "Pagamento processado com segurança pela BrasPay"
                    : "Você confirma tudo com nosso time antes de pagar."}
                </p>
              </div>
            </Block>
          </div>

          <div className="space-y-3">
            <ErrorBanner show={!!submitError} message={submitError ?? ""} />
            {pendingWaUrl && (
              <div className="mt-5 rounded-[18px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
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
          </div>
        </main>

        {/* Computador: resumo fixo */}
        <aside className="sticky top-6 hidden space-y-4 card-soft p-[22px] lg:block">
          <h2 className="text-[17px] font-extrabold text-foreground">Resumo</h2>
          {couponBox}
          {totals}
          {productList}
          {leveJunto.length > 0 && (
            <div className="border-t border-border pt-4">
              <CompreJunto bare items={leveJunto} cart={cart} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Etapa numerada (Identificação, Entrega, Pagamento): aberta, pronta (linha compacta) ou ainda por vir. */
function Block({
  n,
  title,
  state = "open",
  summary,
  hint,
  intro,
  onEdit,
  children,
}: {
  n: number;
  title: string;
  state?: "open" | "done" | "wait";
  summary?: string[];
  /** Texto da etapa que ainda vai abrir. */
  hint?: string;
  /** Texto curto embaixo do título da etapa aberta. */
  intro?: string;
  onEdit?: () => void;
  children?: React.ReactNode;
}) {
  if (state === "done")
    return (
      <section
        id={`ck-step-${n}`}
        className="flex scroll-mt-4 items-center gap-3 card-soft px-4 py-[15px] sm:px-[18px]"
      >
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[14.5px] font-extrabold text-foreground">{title}</h2>
          <p className="mt-0.5 text-[13.5px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
            {summary?.map((s, i) => (
              <span key={i}>
                <span className="inline-block">{i < summary.length - 1 ? `${s} ·` : s}</span>{" "}
              </span>
            ))}
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Alterar ${title}`}
          className="h-9 shrink-0 rounded-full border border-border px-3.5 text-[13px] font-extrabold text-primary transition hover:bg-secondary"
        >
          Alterar
        </button>
      </section>
    );
  if (state === "wait")
    return (
      <section
        id={`ck-step-${n}`}
        className="card-soft p-[18px] opacity-55 sm:p-[22px]"
      >
        <div className="flex items-center gap-2.5">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-muted text-[12px] font-extrabold text-muted-foreground">
            {n}
          </span>
          <h2 className="text-[17px] font-extrabold text-foreground">{title}</h2>
        </div>
        {hint && <p className="mt-1.5 text-[13px] text-muted-foreground">{hint}</p>}
      </section>
    );
  return (
    <section
      id={`ck-step-${n}`}
      className="scroll-mt-4 card-float p-[18px] sm:p-[22px]"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-[12px] font-extrabold text-primary-foreground">
          {n}
        </span>
        <h2 className="text-[17px] font-extrabold text-foreground">{title}</h2>
      </div>
      {intro && <p className="mt-1.5 text-[13px] leading-normal text-muted-foreground">{intro}</p>}
      <div className="mt-4 space-y-3.5">{children}</div>
    </section>
  );
}

/** Produtos do resumo. */
function SummaryItems({ items }: { items: Resumo["items"] }) {
  return (
    <ul className="space-y-3.5">
      {items.map((l) => (
        <li key={l.key} className="flex items-center gap-3">
          <div className="relative h-14 w-14 shrink-0 rounded-[18px] bg-primary-soft p-1">
            {l.image ? (
              <img
                src={l.image}
                alt={l.name}
                loading="lazy"
                className="h-full w-full object-contain mix-blend-multiply"
              />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[13.5px] font-bold text-foreground">{l.name}</p>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              {l.variant ? `${l.variant} · ` : ""}
              {l.qty}x
            </p>
          </div>
          <span className="shrink-0 text-[13.5px] font-extrabold tabular-nums text-foreground">{brl(l.total)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Valores do resumo. */
function SummaryTotals({ rows, total, note }: { rows: Resumo["rows"]; total: number; note?: string }) {
  return (
    <div className="space-y-2.5 rounded-[18px] bg-primary-soft p-4 text-sm">
      {rows.map((r) => (
        <SummaryRow key={r.label} label={r.label} value={r.value} muted={r.muted} />
      ))}
      <div className="flex items-start justify-between gap-3 pt-1">
        <span className="text-[18px] font-extrabold text-primary">Total</span>
        <span className="text-right">
          <span className="block text-[18px] font-extrabold tabular-nums text-primary">{brl(total)}</span>
          {note && <span className="block text-[12px] font-semibold text-muted-foreground">{note}</span>}
        </span>
      </div>
    </div>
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
      className={`grid w-full grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-3.5 rounded-[18px] border-[1.5px] px-4 py-[14px] text-left transition-colors ${
        selected ? "border-primary bg-primary-soft" : "border-border bg-card hover:border-primary/40"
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
  `h-[46px] rounded-full border bg-card px-5 text-[15px] font-semibold shadow-none transition-colors placeholder:font-medium placeholder:text-muted-foreground/60 focus-visible:ring-[3px] focus-visible:ring-primary/15 ${
    invalid ? "border-destructive focus-visible:ring-destructive/15" : "border-border focus:border-primary"
  }`;

function ErrorBanner({ show, message }: { show: boolean; message: string }) {
  if (!show) return null;
  return (
    <div
      role="alert"
      className="mt-5 flex items-start gap-2.5 rounded-[18px] border border-destructive/25 bg-destructive/5 px-4 py-3 text-[13px] font-medium text-destructive animate-in fade-in duration-200"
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
        <Label htmlFor={id} className="text-[12.5px] font-bold text-foreground">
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
/** Opção A: os pontos mais perto em lista (5 e "Ver mais"), ordenados pela distância. */
function PickupList({
  cepOk,
  search,
  loading,
  selectedId,
  onSelect,
}: {
  cepOk: boolean;
  search: PickupSearch | null;
  loading: boolean;
  selectedId: string | null;
  onSelect: (p: PickupPoint) => void;
}) {
  const points = search?.kind === "ok" ? search.pontos.slice(0, 10) : [];
  const [more, setMore] = useState(() => points.findIndex((p) => p.id === selectedId) >= 5);
  const box = "rounded-[18px] border border-border px-4 py-3.5 text-[13.5px] text-muted-foreground";
  if (!cepOk) return <p className={box}>Preencha o CEP para ver os pontos perto de você.</p>;
  if (!points.length && (loading || !search))
    return (
      <p className={`${box} flex items-center gap-2`}>
        <Loader2 className="h-4 w-4 animate-spin text-primary" /> Procurando pontos perto de você…
      </p>
    );
  if (!points.length)
    return (
      <p className={box}>
        {search?.kind === "indisponivel"
          ? "Não foi possível carregar os pontos agora. Tente de novo em instantes ou escolha Receber em casa."
          : "Não encontramos pontos perto desse endereço. Confira o CEP ou escolha Receber em casa."}
      </p>
    );
  const shown = more ? points : points.slice(0, 5);
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3 text-[12.5px] font-bold text-muted-foreground">
        <span>Escolha o ponto de retirada</span>
        <span className="flex items-center gap-1.5 font-semibold">
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
          ordenado pela distância
        </span>
      </div>
      <div
        role="radiogroup"
        aria-label="Pontos de retirada"
        className="overflow-hidden rounded-[18px] border border-border"
      >
        {shown.map((p) => {
          const on = p.id === selectedId;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onSelect(p)}
              className={`grid w-full grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-3 border-t border-border px-4 py-3.5 text-left transition-colors first:border-t-0 ${
                on ? "bg-primary/[0.06]" : "hover:bg-secondary/60"
              }`}
            >
              <span
                className={`mt-0.5 grid h-[18px] w-[18px] place-items-center rounded-full border-2 bg-card ${
                  on ? "border-primary" : "border-border"
                }`}
              >
                {on && <span className="h-2 w-2 rounded-full bg-primary" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-bold text-foreground">{p.nome}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">
                  {p.rua}, {p.bairro}
                </span>
                <PickupStatus point={p} className="mt-1.5" />
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[12.5px] font-extrabold text-foreground">
                {fmtDistance(p.distancia)}
              </span>
            </button>
          );
        })}
        {!more && points.length > 5 && (
          <button
            type="button"
            onClick={() => setMore(true)}
            className="w-full border-t border-border py-3 text-[13.5px] font-bold text-primary hover:bg-secondary/60"
          >
            Ver mais {points.length - 5} pontos
          </button>
        )}
      </div>
    </div>
  );
}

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
      className={`relative grid content-start gap-2.5 rounded-[18px] border bg-card p-4 text-left transition-[border-color,box-shadow] ${
        selected ? "border-primary ring-1 ring-primary" : "border-border hover:border-foreground/20"
      }`}
    >
      <span
        className={`absolute right-4 top-4 h-5 w-5 rounded-full border bg-card ${selected ? "border-[6px] border-primary" : "border-[1.5px] border-border"}`}
      />
      <span
        className={`grid h-9 w-9 place-items-center rounded-lg ${selected ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}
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
