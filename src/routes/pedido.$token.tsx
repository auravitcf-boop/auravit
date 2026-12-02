import { missingOrderLinkFields } from "@/utils/order-link-validation";
import { createFileRoute, Link, useLoaderData, useParams } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getOrderByToken,
  getOrderTokenByCode,
  confirmOrderLink,
  setOrderPickupByToken,
  preloadOrderByToken,
  type PreloadedOrder,
} from "@/services/order-links";
import type { Order, PaymentMethod } from "@/types";
import { promoSavings } from "@/types";
import { brl, maskCPF, maskPhone, orderCode, waLink } from "@/utils/format";
import { STORE_WHATSAPP } from "@/config/store";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { linkStage, orderSteps, resolveLinkFreight, type FreightQuote, type LinkState } from "@/utils/link-freight";
import { supabase } from "@/integrations/supabase/client";
import { Logo, SiteFooter, SiteHeader } from "@/components/brand/Logo";
import { useCartCount } from "@/hooks/useCart";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Home,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAppSettings, useProducts } from "@/hooks/useDb";
import { PickupStatus, geocodeAddress } from "@/hooks/use-mobile";
import { nearbyPickupPoints, linkPayOptions, linkPayOnDelivery } from "@/lib/tracking.functions";
import { PixTela } from "@/components/routes/PixQrDialog";
import { fmtDistance, pickupChoiceOf, type PickupPoint, type PickupSearch } from "@/utils/tracking";

const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));

export const Route = createFileRoute("/pedido/$token")({
  head: () => ({
    meta: [
      { title: "Confirmar pedido — Auravit" },
      { name: "description", content: "Confira seu pedido, informe os dados de entrega e escolha o pagamento." },
      { property: "og:title", content: "Confirmar pedido — Auravit" },
      { property: "og:description", content: "Confira seu pedido, informe os dados de entrega e escolha o pagamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  // Busca o pedido já no servidor: a página chega pronta, sem "Carregando pedido…".
  loader: ({ params }) => preloadOrderByToken(params.token),
  component: OrderLinkRoute,
});

/**
 * Componente das duas rotas: /pedido/<token> e o link curto /p/<código> (registrado em src/router.tsx,
 * que reaproveita este mesmo componente para a página ficar fora do pacote principal do site).
 */
function OrderLinkRoute() {
  const { token, code } = useParams({ strict: false }) as { token?: string; code?: string };
  const pre = useLoaderData({ strict: false }) as PreloadedOrder | undefined;
  if (code !== undefined) return <ShortOrderLink code={code} pre={pre} />;
  return <OrderLinkPage token={token ?? ""} initialOrder={pre?.order} />;
}

/** Link curto auravit.site/p/K7m2Qx9a: troca o código pelo token. */
function ShortOrderLink({ code, pre }: { code: string; pre: PreloadedOrder | undefined }) {
  const [token, setToken] = useState<string | null>(pre ? pre.token : null);
  const [state, setState] = useState<"loading" | "ok" | "notfound" | "error">(
    pre ? (pre.token ? "ok" : "notfound") : "loading",
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Já veio do servidor: só busca de novo no "Tentar novamente".
    if (pre && attempt === 0) return;
    const controller = new AbortController();
    setState("loading");
    getOrderTokenByCode(code, controller.signal)
      .then((t) => {
        setToken(t);
        setState(t ? "ok" : "notfound");
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [code, attempt]);

  if (state === "ok" && token)
    return <OrderLinkPage token={token} initialOrder={pre && pre.token === token ? pre.order : undefined} />;

  if (state === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary font-sans">
        <p className="animate-pulse text-sm font-semibold text-muted-foreground">Carregando pedido…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary px-4 font-sans">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 text-center">
        <Logo size={32} className="justify-center" />
        {state === "error" ? (
          <>
            <p className="mt-6 font-display text-lg font-bold text-foreground">Não foi possível carregar o pedido</p>
            <p className="mt-2 text-sm text-muted-foreground">Verifique sua conexão e tente novamente.</p>
            <Button className="mt-6 h-11 w-full rounded-[10px] font-bold" onClick={() => setAttempt((a) => a + 1)}>
              Tentar novamente
            </Button>
          </>
        ) : (
          <>
            <p className="mt-6 font-display text-lg font-bold text-foreground">Pedido não encontrado</p>
            <p className="mt-2 text-sm text-muted-foreground">Confira se o link foi copiado inteiro.</p>
            <Button className="mt-6 h-11 w-full rounded-[10px] font-bold" onClick={() => (window.location.href = "/")}>
              Ir para o início
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** Campos do formulário pré-preenchidos a partir do pedido. */
function formFromOrder(o: Order | null | undefined) {
  const cepDigits = (o?.deliveryCep || "").replace(/\D/g, "");
  return {
    name: o?.clientName || "",
    whatsapp: o?.clientPhone || "",
    email: o?.clientEmail || "",
    cpf: o?.clientCpf || "",
    cep: cepDigits.length === 8 ? `${cepDigits.slice(0, 5)}-${cepDigits.slice(5)}` : cepDigits,
    street: o?.deliveryStreet || "",
    number: o?.deliveryNumber || "",
    complement: o?.deliveryComplement || "",
    reference: o?.deliveryReference || "",
    neighborhood: o?.deliveryNeighborhood || "",
    city: o?.deliveryCity || "",
    state: o?.deliveryState || "",
  };
}

/** Busca de pontos: CEP (com endereço, quando houver). */
type PointQuery = { cep: string; endereco?: string };

/**
 * Página do pedido por link (layout B do checkout novo): uma página só, com os blocos
 * Seus dados, Entrega e Pagamento. O que o vendedor já preencheu aparece resumido com "Alterar".
 * `initialOrder` vem do servidor (loader); `undefined` = não veio, a página busca sozinha.
 */
function OrderLinkPage({ token, initialOrder }: { token: string; initialOrder?: Order | null }) {
  const preloaded = initialOrder !== undefined;
  const [init] = useState(() => formFromOrder(initialOrder));
  const [order, setOrder] = useState<Order | null>(initialOrder ?? null);
  const [loading, setLoading] = useState(!preloaded);
  const [showErrors, setShowErrors] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mobileSummary, setMobileSummary] = useState(false);
  const { data: settings } = useAppSettings();
  const { data: products = [] } = useProducts(true);

  const [name, setName] = useState(init.name);
  const [whatsapp, setWhatsapp] = useState(init.whatsapp);
  const [email, setEmail] = useState(init.email);
  const [cpf, setCpf] = useState(init.cpf);
  const [cep, setCep] = useState(init.cep);
  const [street, setStreet] = useState(init.street);
  const [number, setNumber] = useState(init.number);
  const [complement, setComplement] = useState(init.complement);
  const [reference, setReference] = useState(init.reference);
  const [neighborhood, setNeighborhood] = useState(init.neighborhood);
  const [city, setCity] = useState(init.city);
  const [state, setState] = useState(init.state);
  // Blocos que a cliente abriu com "Alterar" (os que faltam dados abrem sozinhos).
  const [editData, setEditData] = useState(false);
  const [editAddress, setEditAddress] = useState(false);

  // Por enquanto só Pix (cartão depois). "Pagar na entrega" só quando o admin liberou no pedido.
  const [paymentMethod] = useState<PaymentMethod>("pix");
  const [installments] = useState(1);
  const [payPick, setPay] = useState<"pix" | "entrega">("pix");
  const [pixView, setPixView] = useState(false);
  const [entregaLiberada, setPayOnDelivery] = useState(false);
  const [freeShipping, setFreeShipping] = useState(false);
  /** Situação do pedido ao abrir o link (null = ainda não veio). */
  const [linkState, setLinkState] = useState<LinkState | null>(null);
  const payOptions = useServerFn(linkPayOptions);
  const choosePayOnDelivery = useServerFn(linkPayOnDelivery);
  useEffect(() => {
    let vivo = true;
    payOptions({ data: { token } })
      .then((r) => {
        if (!vivo) return;
        setPayOnDelivery(r.payOnDelivery);
        setFreeShipping(r.freeShipping);
        if (r.status) setLinkState({ status: r.status, paid: r.paid, payMode: r.payMode });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  /** Etapa aberta: 1 Seus dados, 2 Entrega, 3 Pagamento (o que já veio preenchido começa pronto). */
  const [step, setStep] = useState(() => {
    const m = missingOrderLinkFields(init);
    return m.some((x) => PERSONAL.includes(x)) ? 1 : m.length ? 2 : 3;
  });
  const firstStepRender = useRef(true);
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    window.setTimeout(() => {
      document.getElementById(`pl-step-${step}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }, [step]);

  // Transportadora: receber em casa ou retirar num ponto da SPX.
  const [deliveryMode, setDeliveryMode] = useState<"casa" | "ponto">(initialOrder?.pickupPoint ? "ponto" : "casa");
  const [pickup, setPickup] = useState<PickupPoint | null>(null);
  const [pickupSearch, setPickupSearch] = useState<PickupSearch | null>(null);
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pickupError, setPickupError] = useState(false);
  const findPoints = useServerFn(nearbyPickupPoints);
  const searchPoints = async (data: PointQuery) => {
    setPickupLoading(true);
    try {
      const geo = data.endereco ? await geocodeAddress(data.endereco) : null;
      setPickupSearch(await findPoints({ data: geo ?? data }));
    } catch {
      setPickupSearch({ kind: "indisponivel" });
    } finally {
      setPickupLoading(false);
    }
  };

  useEffect(() => {
    // Pedido já veio do servidor: não busca de novo (o "Tentar novamente" ainda busca).
    if (preloaded && loadAttempt === 0) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadError(false);
    setOrder(null);

    const timeout = window.setTimeout(() => {
      if (!active) return;
      active = false;
      controller.abort();
      setLoadError(true);
      setLoading(false);
    }, 15000);

    getOrderByToken(token, controller.signal)
      .then((o) => {
        if (!active) return;
        setOrder(o);
        if (o) {
          // Pedido por link com cliente escolhido: os dados vêm pré-preenchidos
          // e o cliente pode corrigir qualquer campo antes de confirmar.
          const f = formFromOrder(o);
          setName(f.name);
          setWhatsapp(f.whatsapp);
          setEmail(f.email);
          setCpf(f.cpf);
          setCep(f.cep);
          setStreet(f.street);
          setNumber(f.number);
          setComplement(f.complement);
          setReference(f.reference);
          setNeighborhood(f.neighborhood);
          setCity(f.city);
          setState(f.state);
          if (o.pickupPoint) setDeliveryMode("ponto");
        }
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [token, loadAttempt]);

  // Frete pela cidade/bairro do CEP quando o admin ainda não definiu a taxa.
  const [quote, setQuote] = useState<FreightQuote>(null);
  const needsQuote = !!order && !(order.deliveryFee > 0 && order.deliveryType);
  useEffect(() => {
    if (!needsQuote || !city.trim()) {
      setQuote(null);
      return;
    }
    let alive = true;
    const t = window.setTimeout(async () => {
      // _type: pedido já marcado como motoboy/transportadora cota só esse tipo (SQL 20; ainda fora dos tipos gerados).
      const args = { _city: city, _neighborhood: neighborhood, _type: order?.deliveryType || "" };
      const { data } = await supabase.rpc("quote_delivery_fee", args);
      if (alive) setQuote((data as FreightQuote) ?? null);
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [needsQuote, city, neighborhood, order?.deliveryType]);
  const freight = resolveLinkFreight(
    { deliveryFee: order?.deliveryFee ?? 0, deliveryType: order?.deliveryType, total: order?.total ?? 0 },
    quote,
    freeShipping,
  );
  const freightLabel = freight.pending ? "A combinar" : freeShipping ? "Grátis (cupom)" : brl(freight.fee);
  const isCarrier = freight.type === "standard";
  // "Pagar na entrega": só motoboy, e só se o admin liberou neste pedido.
  const payOnDelivery = entregaLiberada && freight.type === "motoboy";
  const pay = payOnDelivery ? payPick : "pix";
  const cepDigits = cep.replace(/\D/g, "");
  const fullAddress =
    cepDigits.length === 8 && street.trim() && number.trim() && city.trim()
      ? `${street.trim()}, ${number.trim()} - ${neighborhood.trim()}, ${city.trim()} - ${state.trim()}, ${cepDigits}`
      : "";
  // Pontos perto do endereço (só transportadora): busca pelo CEP e refaz com o número.
  useEffect(() => {
    if (!isCarrier || cepDigits.length !== 8) return;
    const t = window.setTimeout(
      () => void searchPoints(fullAddress ? { cep: cepDigits, endereco: fullAddress } : { cep: cepDigits }),
      fullAddress ? 900 : 400,
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCarrier, cepDigits, fullAddress]);
  // Ponto que o pedido já tinha: marca de novo quando ele aparece na lista.
  useEffect(() => {
    if (pickupSearch?.kind !== "ok") return;
    if (pickup && !pickupSearch.pontos.some((p) => p.id === pickup.id)) setPickup(null);
    const saved = order?.pickupPoint;
    if (!pickup && saved?.id) {
      const again = pickupSearch.pontos.find((p) => p.id === saved.id);
      if (again) setPickup(again);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickupSearch]);

  const enrichedItems = useMemo(() => {
    if (!order) return [];
    return order.items.map((item) => {
      const product = products.find((p) => p.id === item.productId);
      const storedName = item.name || "";
      const productName = product?.name || storedName.split(" · ")[0] || storedName;
      const variantLabel = item.variant === "unit" ? "Ampola" : "Caixa";
      return { ...item, product, productName, variantLabel };
    });
  }, [order, products]);

  const isCredit = paymentMethod === "cartao";
  const feeSettings = settings as unknown as Record<string, unknown> | undefined;
  const charge = (n: number) => calculateCreditCharge(freight.total, n, feeSettings);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background font-sans">
        <p className="animate-pulse text-sm font-semibold text-muted-foreground">Carregando pedido…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 font-sans">
        <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 text-center" role="alert">
          <Logo size={32} className="justify-center" />
          <h1 className="mt-6 font-display text-lg font-bold text-foreground">Não foi possível carregar o pedido</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Verifique sua conexão e tente novamente. Seu pedido não foi alterado.
          </p>
          <Button
            className="mt-6 h-11 w-full rounded-[10px] font-bold"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
          >
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 font-sans">
        <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 text-center">
          <Logo size={32} className="justify-center" />
          <p className="mt-6 font-display text-lg font-bold text-foreground">Pedido não encontrado</p>
          <p className="mt-2 text-sm text-muted-foreground">O link pode ter expirado ou o código está incorreto.</p>
          <Button className="mt-6 h-11 w-full rounded-[10px] font-bold" onClick={() => (window.location.href = "/")}>
            Ir para o início
          </Button>
        </div>
      </div>
    );
  }

  const missingNow = missingOrderLinkFields({ name, whatsapp, cpf, cep, street, number, neighborhood, city, state });
  const addressMissing = missingNow.some((m) => !PERSONAL.includes(m));
  const addressOpen = editAddress || addressMissing;
  const freightDefined = (freeShipping || order.deliveryFee > 0) && !!order.deliveryType;
  // Até a situação chegar do servidor, vale a do pedido, sem oferecer Pix.
  const situation: LinkState = linkState ?? { status: order.status, paid: !!order.paymentReceived, payMode: "entrega" };
  const stage = linkStage(situation, missingOrderLinkFields(formFromOrder(order)).length > 0, freightDefined);
  const closed = stage !== "aberto";
  const paidNow = situation.paid;
  const fieldErrors: Record<string, string> = {};
  if (showErrors) for (const m of missingNow) fieldErrors[FIELD_IDS[m]] = FIELD_MSGS[m];

  const pickupChosen = isCarrier && deliveryMode === "ponto" ? pickup : null;
  const nearbyPoints = pickupSearch?.kind === "ok" ? pickupSearch.pontos.slice(0, 10) : [];
  const credit = charge(installments);
  const payableTotal = isCredit ? credit.charge : freight.total;
  const code = orderCode(order);

  const focusField = (m: string) =>
    setTimeout(() => {
      const el = document.getElementById(FIELD_IDS[m]);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    }, 60);
  /** Confere a etapa 1 (dados) ou 2 (entrega); se faltar algo, abre a etapa e leva até o campo. */
  const checkStep = (n: 1 | 2): boolean => {
    const miss = missingNow.filter((m) => (n === 1 ? PERSONAL.includes(m) : !PERSONAL.includes(m)));
    if (miss.length) {
      setShowErrors(true);
      if (n === 2) setEditAddress(true);
      setStep(n);
      focusField(miss[0]);
      return false;
    }
    if (n === 2 && isCarrier && deliveryMode === "ponto" && !pickup) {
      setPickupError(true);
      setStep(2);
      setTimeout(
        () => document.getElementById("pl-entrega")?.scrollIntoView({ behavior: "smooth", block: "center" }),
        60,
      );
      return false;
    }
    return true;
  };

  const handleConfirm = async () => {
    if (!checkStep(1) || !checkStep(2)) return;
    setBusy(true);
    try {
      // Grava (ou apaga) o ponto antes de confirmar: se falhar, o pedido não é confirmado pela metade.
      if (isCarrier && (pickupChosen || order.pickupPoint)) {
        await setOrderPickupByToken(token, pickupChosen ? pickupChoiceOf(pickupChosen) : null);
      }
      await confirmOrderLink(token, {
        name,
        whatsapp,
        email,
        cpf,
        cep,
        street,
        number,
        complement,
        reference,
        neighborhood,
        city,
        state,
        paymentMethod,
        installments,
      });
      if (pay === "entrega" && payOnDelivery) await choosePayOnDelivery({ data: { token } }).catch(() => null);
      const refreshed = await getOrderByToken(token).catch(() => null);
      if (refreshed) setOrder(refreshed);
      window.scrollTo({ top: 0 });
      // Pix com frete já definido: abre a tela do Pix. Frete a combinar: o Pix vai pelo WhatsApp.
      if (pay === "pix" && !freight.pending) {
        setPixView(true);
        return;
      }
      setDone(true);
      toast.success("Pedido confirmado com sucesso!");
    } catch (e: any) {
      toast.error(e?.message && !/fetch|network/i.test(e.message) ? e.message : "Erro ao confirmar pedido");
    } finally {
      setBusy(false);
    }
  };

  // Desconto de promoção dos itens (preço cheio − preço cobrado), somado ao desconto do pedido no resumo.
  const promoOff = promoSavings(order.items);
  const shippingLabel =
    freight.type === "motoboy" ? "Motoboy" : pickupChosen ? "Frete · retirada no ponto" : "Frete · transportadora";
  const itemCount = enrichedItems.reduce((n, i) => n + (i.quantity || 0), 0);

  const productList = (
    <ul className="space-y-3.5">
      {enrichedItems.map((item, idx) => (
        <li key={idx} className="flex items-center gap-3">
          <div className="relative h-[52px] w-[52px] shrink-0 rounded-xl bg-secondary">
            {item.product?.image || item.productImage ? (
              <img
                src={item.product?.image || item.productImage}
                alt={item.productName}
                loading="lazy"
                className="h-full w-full rounded-xl object-cover"
              />
            ) : null}
            {item.quantity > 1 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-[11px] font-extrabold text-background">
                {item.quantity}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-bold text-foreground">{item.productName}</p>
            <p className="text-[12px] font-semibold text-muted-foreground">
              {item.variantLabel} · {item.quantity}x
            </p>
          </div>
          <span className="shrink-0 text-[13.5px] font-bold tabular-nums text-foreground">
            {brl(item.lineTotal || 0)}
          </span>
        </li>
      ))}
    </ul>
  );

  const totals = (
    <div className="space-y-3 text-sm">
      <SummaryRow label="Subtotal" value={brl(order.subtotal + promoOff)} />
      {promoOff + order.discountAmount > 0 && (
        <SummaryRow label="Desconto" value={`− ${brl(promoOff + order.discountAmount)}`} muted />
      )}
      <SummaryRow label={freight.pending ? "Frete" : shippingLabel} value={freightLabel} muted={freight.pending} />
      <div className="flex items-start justify-between gap-3 border-t border-border pt-3.5">
        <span className="text-[18px] font-extrabold text-foreground">Total</span>
        <span className="text-right">
          <span className="block text-[18px] font-extrabold tabular-nums text-foreground">{brl(payableTotal)}</span>
          {isCredit && installments > 1 && (
            <span className="block text-[12px] font-semibold text-muted-foreground">
              {installments}x de {brl(credit.perInstallment)}
            </span>
          )}
        </span>
      </div>
      {freight.pending && (
        <p className="rounded-[10px] bg-muted px-3 py-2.5 text-[12.5px] font-semibold text-muted-foreground">
          O frete será combinado pelo WhatsApp. O valor final é confirmado antes do envio.
        </p>
      )}
    </div>
  );

  const header = (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between px-4 sm:h-16 sm:px-7">
        <Logo tagline={false} />
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-muted-foreground">
          <Lock className="h-3.5 w-3.5" /> Pedido seguro
        </span>
      </div>
    </header>
  );

  const waOrder =
    waLink(STORE_WHATSAPP, `Olá! Acabei de confirmar o pedido ${code}.`) ??
    `https://wa.me/?text=${encodeURIComponent(`Pedido ${code}`)}`;

  /* ---------- Tela do Pix ---------- */
  if (pixView && !done && !paidNow) {
    return (
      <div className="min-h-screen bg-background font-sans text-foreground">
        {header}
        <PixTela
          alvo={{ token, expected: freight.total }}
          pago={
            <>
              {order.deliveryType === "standard" && (
                <Link
                  to={`/r/${encodeURIComponent(code.replace(/^#/, ""))}` as never}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-primary text-[15px] font-extrabold text-primary-foreground transition hover:opacity-90"
                >
                  Acompanhar entrega <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <a
                href={waOrder}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-sm font-bold text-foreground transition hover:bg-secondary/60"
              >
                <MessageCircle className="h-4 w-4" /> Falar com a Auravit
              </a>
            </>
          }
          semPix={
            <a
              href={waOrder}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-emerald-600 text-[15px] font-extrabold text-white transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-5 w-5" /> Falar com a Auravit no WhatsApp
            </a>
          }
        />
      </div>
    );
  }

  /* ---------- Pedido confirmado ---------- */
  if (done || (closed && !pixView)) {
    const when = new Date(order.createdAt || Date.now());
    const whenTxt = `${when.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })} às ${when.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}`;
    const payTxt =
      (done ? pay : linkState?.payMode) === "entrega"
        ? "Na entrega"
        : order.paymentMethod === "cartao"
          ? `Cartão${order.installments && order.installments > 1 ? ` · ${order.installments}x` : ""}`
          : order.paymentMethod === "dinheiro"
            ? "Dinheiro"
            : "Pix";
    const wa = waOrder;
    const title = done
      ? "Pedido confirmado!"
      : situation.status === "cancelled"
        ? "Pedido cancelado"
        : situation.status === "delivered"
          ? "Pedido entregue"
          : situation.status === "delivering" || situation.status === "dispatched"
            ? "Pedido a caminho"
            : paidNow
              ? "Pagamento recebido!"
              : "Pedido confirmado!";
    const point = pickupChosen ? pickupChoiceOf(pickupChosen) : order.pickupPoint;
    const cancelled = !done && situation.status === "cancelled";
    const payMode = done ? pay : (linkState?.payMode ?? null);
    const steps = orderSteps({ status: done ? "confirmed" : situation.status, paid: paidNow, payMode });
    const payNote = cancelled
      ? "Pedido cancelado"
      : paidNow
        ? "Pagamento recebido"
        : stage === "pagar" && !done
          ? "Aguardando pagamento"
          : "";
    return (
      <ShopShell>
        <div className="mx-auto grid w-full max-w-6xl items-start gap-4 px-4 pb-14 pt-6 sm:px-6 sm:pt-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-9">
          <main className="min-w-0 space-y-3.5">
            <div className="pb-1">
              <h1 className="font-display text-[21px] font-extrabold tracking-tight text-foreground sm:text-2xl">
                {title}
              </h1>
              <p className="mt-1.5 text-[14.5px] text-muted-foreground">
                {stage === "pagar" && !done
                  ? "Falta só o pagamento para a Auravit separar seu pedido."
                  : situation.status === "cancelled"
                    ? "Se tiver dúvida, fale com a Auravit pelo WhatsApp."
                    : !done && situation.status === "delivered"
                      ? "Obrigada pela compra! Qualquer dúvida, fale com a Auravit pelo WhatsApp."
                      : !done && (situation.status === "delivering" || situation.status === "dispatched")
                        ? "Seu pedido já saiu. Qualquer dúvida, fale com a Auravit pelo WhatsApp."
                        : "A Auravit já recebeu seu pedido e vai falar com você pelo WhatsApp."}
              </p>
            </div>
            <section className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-extrabold text-foreground">Pedido {code}</h2>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(code);
                    toast.success("Código copiado");
                  }}
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-primary hover:opacity-75"
                >
                  <Copy className="h-4 w-4" /> Copiar
                </button>
              </div>
              <p className="mt-0.5 text-[12.5px] font-semibold text-muted-foreground">{whenTxt}</p>
              {!cancelled && (
                <ol className="mt-5 flex">
                  {steps.map((s, idx) => (
                    <li
                      key={s.label}
                      className={`relative flex-1 text-center text-[11.5px] font-bold sm:text-[12.5px] ${s.done ? "text-foreground" : "text-muted-foreground"}`}
                    >
                      {idx > 0 && (
                        <span
                          aria-hidden
                          className={`absolute right-1/2 top-3 h-0.5 w-full ${s.done && steps[idx - 1].done ? "bg-primary" : "bg-border"}`}
                        />
                      )}
                      <span
                        className={`relative mx-auto mb-1.5 grid h-[26px] w-[26px] place-items-center rounded-full ${s.done ? "bg-primary text-primary-foreground" : "bg-border"}`}
                      >
                        {s.done && <Check className="h-3.5 w-3.5" strokeWidth={3.2} />}
                      </span>
                      {s.label}
                      <span className="sr-only">{s.done ? " (feito)" : " (ainda não)"}</span>
                    </li>
                  ))}
                </ol>
              )}
              {stage === "pagar" && !done && (
                <Button
                  onClick={() => {
                    setPixView(true);
                    window.scrollTo({ top: 0 });
                  }}
                  className="mt-5 h-12 w-full rounded-[10px] text-[15px] font-extrabold shadow-none"
                >
                  Pagar com Pix · {brl(freight.total)}
                </Button>
              )}
              {order.deliveryType === "standard" && !cancelled && (
                <Link
                  to={`/r/${encodeURIComponent(code.replace(/^#/, ""))}` as never}
                  className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-sm font-bold text-primary transition hover:bg-secondary/60"
                >
                  Acompanhar entrega <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </section>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <section className="rounded-xl border border-border bg-card p-5 text-[13.5px] leading-relaxed">
                <h2 className="mb-1.5 text-[15px] font-extrabold text-foreground">Entrega</h2>
                <p className="font-bold text-foreground">
                  {point ? `Retirada: ${point.nome}` : [street, number].filter(Boolean).join(", ")}
                </p>
                <p className="text-muted-foreground">
                  {point
                    ? point.endereco
                    : [neighborhood, [city, state].filter(Boolean).join(" - ")].filter(Boolean).join(" · ")}
                </p>
                {(order.deliveryType === "motoboy" || order.deliveryType === "standard") && (
                  <p className="text-muted-foreground">
                    {order.deliveryType === "motoboy" ? "Motoboy" : "Transportadora"}
                  </p>
                )}
              </section>
              <section className="rounded-xl border border-border bg-card p-5 text-[13.5px] leading-relaxed">
                <h2 className="mb-1.5 text-[15px] font-extrabold text-foreground">Pagamento</h2>
                <p className="font-bold text-foreground">{payTxt}</p>
                {payNote && <p className="text-muted-foreground">{payNote}</p>}
              </section>
            </div>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-sm font-bold text-foreground transition hover:bg-secondary/60"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" /> Falar com a Auravit
            </a>
          </main>
          <aside className="space-y-4 rounded-xl border border-border bg-card p-5">
            <h2 className="text-[15px] font-extrabold text-foreground">Resumo do pedido</h2>
            {productList}
            <div className="border-t border-border" />
            {totals}
          </aside>
        </div>
      </ShopShell>
    );
  }

  const confirmButton = (
    <Button
      onClick={handleConfirm}
      disabled={busy}
      className="h-12 w-full rounded-[10px] text-[15px] font-extrabold shadow-none"
    >
      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {pay === "pix" && !freight.pending ? `Pagar com Pix · ${brl(freight.total)}` : "Confirmar pedido"}
    </Button>
  );

  const contactLine = [maskPhone(whatsapp), email].filter((v) => v.trim()).join(" · ");

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      {header}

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
            {totals}
          </div>
        )}
      </div>

      <div className="mx-auto grid max-w-[1080px] items-start gap-9 pb-12 sm:px-7 sm:py-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:pb-16">
        <main className="min-w-0">
          <div className="px-4 pt-5 sm:px-0 sm:pt-0">
            <h1 className="font-display text-[21px] font-extrabold tracking-tight text-foreground sm:text-2xl">
              Seu pedido {code}
            </h1>
          </div>

          <div className="mt-4 space-y-2 sm:mt-5 sm:space-y-3.5">
            {/* ---------- Seus dados ---------- */}
            <Block
              n={1}
              title="Seus dados"
              state={step === 1 ? "open" : "done"}
              onEdit={() => setStep(1)}
              summary={
                <>
                  <b className="block text-[15px]">{name}</b>
                  {contactLine}
                  {cpf && (
                    <>
                      <br />
                      CPF {cpf.slice(0, 3)}.***.***-{cpf.slice(-2)}
                    </>
                  )}
                </>
              }
            >
              <Field id="pl-name" error={fieldErrors["pl-name"]} label="Nome completo" required>
                <Input id="pl-name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
              </Field>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field id="pl-phone" error={fieldErrors["pl-phone"]} label="WhatsApp" required>
                  <Input
                    id="pl-phone"
                    value={whatsapp}
                    inputMode="tel"
                    placeholder="(00) 00000-0000"
                    onChange={(e) => setWhatsapp(maskPhone(e.target.value))}
                    className={inputCls}
                  />
                </Field>
                <Field id="pl-cpf" label="CPF" required error={fieldErrors["pl-cpf"]}>
                  <Input
                    id="pl-cpf"
                    required
                    aria-required="true"
                    value={cpf}
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    onChange={(e) => setCpf(maskCPF(e.target.value))}
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field id="pl-email" label="E-mail">
                <Input
                  id="pl-email"
                  type="email"
                  value={email}
                  placeholder="voce@email.com"
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Button
                type="button"
                onClick={() => checkStep(1) && setStep(2)}
                className="mt-1 h-12 w-full rounded-[10px] text-[15px] font-extrabold shadow-none"
              >
                Continuar
              </Button>
            </Block>

            {/* ---------- Entrega ---------- */}
            <Block
              n={2}
              title="Entrega"
              state={step === 2 ? "open" : step > 2 ? "done" : "wait"}
              onEdit={() => setStep(2)}
              summary={
                <>
                  {pickupChosen ? (
                    <>
                      <b>Retirada no ponto:</b> {pickupChosen.nome}
                      <br />
                      <span className="text-muted-foreground">
                        {pickupChosen.rua}, {pickupChosen.bairro}
                      </span>
                    </>
                  ) : (
                    <>
                      <b>Endereço:</b> {street}, {number}
                      {complement ? ` · ${complement}` : ""} — {neighborhood}
                      <br />
                      <span className="text-muted-foreground">
                        {city}
                        {state ? ` - ${state}` : ""} · CEP {cep}
                      </span>
                    </>
                  )}
                  <br />
                  <b>Forma de entrega:</b>{" "}
                  {freight.type === "motoboy"
                    ? `Motoboy · ${freightLabel}`
                    : freight.type === "standard"
                      ? `Transportadora${pickupChosen ? ", retirada no ponto" : ""} · ${freightLabel}`
                      : freightLabel}
                </>
              }
            >
              {!addressOpen ? (
                <div className="flex items-start gap-3 rounded-xl bg-secondary px-4 py-3.5 text-[13.5px] leading-relaxed text-muted-foreground">
                  <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-foreground">
                      {street}, {number}
                      {complement ? ` · ${complement}` : ""}
                    </span>
                    {neighborhood}
                    {neighborhood ? ", " : ""}
                    {city}
                    {state ? ` - ${state}` : ""} · {cep}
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
                  <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3.5 sm:grid-cols-[minmax(0,1fr)_130px]">
                    <Field id="pl-cep" error={fieldErrors["pl-cep"]} label="CEP" required>
                      <Input
                        id="pl-cep"
                        value={cep}
                        inputMode="numeric"
                        placeholder="00000-000"
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, "").slice(0, 8);
                          setCep(v.length > 5 ? `${v.slice(0, 5)}-${v.slice(5)}` : v);
                          if (v.length === 8) {
                            fetch(`https://viacep.com.br/ws/${v}/json/`)
                              .then((r) => r.json())
                              .then((j) => {
                                if (j.erro) return;
                                setStreet(j.logradouro || "");
                                setNeighborhood(j.bairro || "");
                                setCity(j.localidade || "");
                                setState(j.uf || "");
                              })
                              .catch(() => {});
                          }
                        }}
                        className={inputCls}
                      />
                    </Field>
                    <Field id="pl-number" error={fieldErrors["pl-number"]} label="Número" required>
                      <Input
                        id="pl-number"
                        value={number}
                        placeholder="123"
                        onChange={(e) => setNumber(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <Field id="pl-street" error={fieldErrors["pl-street"]} label="Rua" required>
                    <Input
                      id="pl-street"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field id="pl-district" error={fieldErrors["pl-district"]} label="Bairro" required>
                    <Input
                      id="pl-district"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <div className="grid grid-cols-[minmax(0,1fr)_90px] gap-3.5 sm:grid-cols-[minmax(0,1fr)_130px]">
                    <Field id="pl-city" error={fieldErrors["pl-city"]} label="Cidade" required>
                      <Input id="pl-city" value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
                    </Field>
                    <Field id="pl-uf" error={fieldErrors["pl-uf"]} label="UF" required>
                      <Input
                        id="pl-uf"
                        value={state}
                        maxLength={2}
                        onChange={(e) => setState(e.target.value.toUpperCase())}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <Field id="pl-comp" label="Complemento">
                      <Input
                        id="pl-comp"
                        value={complement}
                        placeholder="Apto, bloco"
                        onChange={(e) => setComplement(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field id="pl-ref" label="Referência">
                      <Input
                        id="pl-ref"
                        value={reference}
                        placeholder="Perto de…"
                        onChange={(e) => setReference(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                </>
              )}

              {isCarrier ? (
                <div id="pl-entrega" className="space-y-3 pt-1">
                  <p className="text-[13px] font-bold text-foreground">Como você quer receber?</p>
                  {pickupError && !pickup && deliveryMode === "ponto" && (
                    <p role="alert" className="flex items-center gap-1.5 text-[13px] font-semibold text-destructive">
                      <AlertTriangle className="h-4 w-4" /> Escolha o ponto de retirada ou selecione Receber em casa.
                    </p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ChoiceCard
                      selected={deliveryMode === "casa"}
                      onSelect={() => {
                        setDeliveryMode("casa");
                        setPickupError(false);
                      }}
                      icon={Home}
                      title="Receber em casa"
                      description="Transportadora, com rastreio"
                      price={freightLabel}
                    />
                    <ChoiceCard
                      selected={deliveryMode === "ponto"}
                      onSelect={() => setDeliveryMode("ponto")}
                      icon={Store}
                      title="Retirar em um ponto"
                      description={
                        pickupLoading && !pickupSearch
                          ? "Procurando pontos…"
                          : nearbyPoints.length
                            ? `${nearbyPoints.length} ${nearbyPoints.length === 1 ? "ponto perto" : "pontos perto"}, o mais perto a ${fmtDistance(nearbyPoints[0].distancia)}`
                            : "Busque o pedido num ponto perto de você"
                      }
                      price={freightLabel}
                    />
                  </div>
                  {deliveryMode === "ponto" && (
                    <PickupList
                      cepOk={cepDigits.length === 8}
                      search={pickupSearch}
                      loading={pickupLoading}
                      selectedId={pickup?.id ?? null}
                      onSelect={(p) => {
                        setPickup(p);
                        setPickupError(false);
                      }}
                    />
                  )}
                </div>
              ) : freight.type === "motoboy" ? (
                <div className="flex items-center justify-between gap-3 rounded-[10px] border border-border px-4 py-3.5">
                  <span>
                    <span className="block text-[14px] font-bold text-foreground">Motoboy</span>
                    <span className="block text-[13px] text-muted-foreground">Entrega combinada pelo WhatsApp</span>
                  </span>
                  <span className="text-[14px] font-extrabold text-foreground">{freightLabel}</span>
                </div>
              ) : null}
              <Button
                type="button"
                onClick={() => checkStep(2) && setStep(3)}
                className="mt-1 h-12 w-full rounded-[10px] text-[15px] font-extrabold shadow-none"
              >
                Continuar
              </Button>
            </Block>

            {/* ---------- Pagamento ---------- */}
            <Block n={3} title="Pagamento" state={step === 3 ? "open" : "wait"}>
              <div className="overflow-hidden rounded-[10px] border border-border">
                <RadioRow
                  selected={pay === "pix"}
                  onSelect={() => setPay("pix")}
                  title="Pix"
                  description={
                    freight.pending
                      ? "O Pix é enviado pelo WhatsApp depois de combinar o frete"
                      : "Aprovação na hora · QR Code ou copia e cola"
                  }
                  right={brl(freight.total)}
                />
                {payOnDelivery && (
                  <RadioRow
                    selected={pay === "entrega"}
                    onSelect={() => setPay("entrega")}
                    title="Pagar na entrega"
                    description=""
                    right={brl(freight.total)}
                  />
                )}
              </div>
              <div className="space-y-2 pt-1">
                {confirmButton}
                <p className="flex items-center justify-center gap-1.5 text-[12px] text-muted-foreground">
                  <Lock className="h-3 w-3" />{" "}
                  {pay === "pix" && !freight.pending
                    ? "Pagamento processado com segurança pela BrasPay"
                    : `Pedido ${code} · a Auravit recebe na hora.`}
                </p>
              </div>
            </Block>
          </div>

          {showErrors && missingNow.length > 0 && (
            <p
              role="alert"
              className="mx-4 mt-4 flex items-center gap-2 rounded-[10px] border border-destructive/30 bg-destructive/5 px-4 py-3 text-[13px] font-semibold text-destructive sm:mx-0"
            >
              <AlertCircle className="h-4 w-4 shrink-0" /> Preencha os campos destacados
            </p>
          )}
        </main>

        {/* Computador: resumo fixo */}
        <aside className="sticky top-6 hidden space-y-4 rounded-xl border border-border bg-card p-5 lg:block">
          <h2 className="text-[15px] font-extrabold text-foreground">Resumo do pedido</h2>
          {productList}
          <div className="border-t border-border" />
          {totals}
        </aside>
      </div>
    </div>
  );
}

const inputCls =
  "h-12 rounded-xl border border-border bg-card px-3.5 text-[15px] font-semibold shadow-none transition-colors placeholder:font-medium placeholder:text-muted-foreground/60 focus:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15";

/** Etapa numerada (igual ao checkout): aberta, pronta (resumo verde) ou ainda por vir. */
function Block({
  n,
  title,
  state = "open",
  summary,
  onEdit,
  children,
}: {
  n: number;
  title: string;
  state?: "open" | "done" | "wait";
  summary?: React.ReactNode;
  onEdit?: () => void;
  children?: React.ReactNode;
}) {
  if (state === "done")
    return (
      <section
        id={`pl-step-${n}`}
        className="scroll-mt-4 border-y border-transparent bg-emerald-50/70 sm:rounded-xl sm:border"
      >
        <div className="flex items-center gap-3 px-4 pt-4 sm:px-[22px] sm:pt-[18px]">
          <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-emerald-600 text-white">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
          <h2 className="flex-1 text-base font-extrabold text-emerald-700">{title}</h2>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-bold text-muted-foreground transition hover:bg-black/5 hover:text-foreground"
          >
            <Pencil className="h-3.5 w-3.5" /> Alterar
          </button>
        </div>
        <div className="px-4 pb-4 pt-2 text-[13.5px] leading-relaxed text-foreground sm:px-[22px] sm:pb-[18px] sm:pl-[56px]">
          {summary}
        </div>
      </section>
    );
  if (state === "wait")
    return (
      <section id={`pl-step-${n}`} className="border-y border-border bg-card opacity-55 sm:rounded-xl sm:border">
        <div className="flex items-center gap-3 px-4 py-4 sm:px-[22px]">
          <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-muted text-[12px] font-extrabold text-muted-foreground">
            {n}
          </span>
          <h2 className="text-base font-extrabold text-muted-foreground">{title}</h2>
        </div>
      </section>
    );
  return (
    <section
      id={`pl-step-${n}`}
      className="scroll-mt-4 border-y border-border bg-card sm:rounded-xl sm:border sm:border-foreground/25 sm:shadow-[0_1px_3px_rgba(0,0,0,.04)]"
    >
      <div className="flex items-center gap-3 px-4 pb-1 pt-4 sm:px-[22px] sm:pt-[18px]">
        <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-primary text-[12px] font-extrabold text-primary-foreground">
          {n}
        </span>
        <h2 className="text-base font-extrabold text-foreground">{title}</h2>
      </div>
      <div className="space-y-3.5 px-4 pb-5 pt-3 sm:px-[22px] sm:pb-[22px]">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={
        error ? "space-y-1.5 [&_input]:border-destructive [&_input]:focus-visible:ring-destructive/15" : "space-y-1.5"
      }
    >
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="text-[13px] font-semibold text-foreground">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden>
              *
            </span>
          )}
        </Label>
        {!required && <span className="text-[11px] text-muted-foreground">Opcional</span>}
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

/** Campos da etapa 1 (os outros são da entrega). */
const PERSONAL = ["Nome completo", "WhatsApp com DDD", "CPF", "CPF inválido"];

const FIELD_IDS: Record<string, string> = {
  "Nome completo": "pl-name",
  "WhatsApp com DDD": "pl-phone",
  CPF: "pl-cpf",
  "CPF inválido": "pl-cpf",
  CEP: "pl-cep",
  Rua: "pl-street",
  Número: "pl-number",
  Bairro: "pl-district",
  Cidade: "pl-city",
  Estado: "pl-uf",
};
const FIELD_MSGS: Record<string, string> = {
  "Nome completo": "Informe seu nome completo",
  "WhatsApp com DDD": "Informe o WhatsApp com DDD",
  CPF: "Informe seu CPF",
  "CPF inválido": "CPF inválido",
  CEP: "Informe o CEP",
  Rua: "Informe a rua",
  Número: "Informe o número",
  Bairro: "Informe o bairro",
  Cidade: "Informe a cidade",
  Estado: "Informe o estado",
};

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
        {description && <span className="mt-0.5 block text-[13px] text-muted-foreground">{description}</span>}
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

/** Cabeçalho e rodapé da loja em volta do pedido já confirmado. */
function ShopShell({ children }: { children: React.ReactNode }) {
  const cartCount = useCartCount();
  const [isCartOpen, setIsCartOpen] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans text-foreground">
      <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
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
      className={`relative grid content-start gap-2.5 rounded-[10px] border bg-card p-4 text-left transition-[border-color,box-shadow] ${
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

/** Os pontos mais perto em lista (5 e "Ver mais"), ordenados pela distância — igual ao checkout. */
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
  const box = "rounded-[10px] border border-border px-4 py-3.5 text-[13.5px] text-muted-foreground";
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
        className="overflow-hidden rounded-[10px] border border-border"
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
