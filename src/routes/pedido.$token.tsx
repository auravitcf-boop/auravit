import { missingOrderLinkFields } from "@/utils/order-link-validation";
import { createFileRoute, Link, useLoaderData, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  getOrderByToken,
  getOrderTokenByCode,
  confirmOrderLink,
  preloadOrderByToken,
  type PreloadedOrder,
} from "@/services/order-links";
import type { Order, PaymentMethod } from "@/types";
import { promoSavings } from "@/types";
import { brl, orderCode, waLink } from "@/utils/format";
import { STORE_WHATSAPP } from "@/config/store";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { Logo } from "@/components/brand/Logo";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  MessageCircle,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  MapPin,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useAppSettings, useProducts } from "@/hooks/useDb";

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
      <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-card p-10 text-center shadow-[0_2px_40px_-24px_rgba(15,23,42,0.4)]">
        <Logo size={32} className="mx-auto" />
        {state === "error" ? (
          <>
            <p className="mt-6 font-display text-lg font-bold text-foreground">Não foi possível carregar o pedido</p>
            <p className="mt-2 text-sm text-muted-foreground">Verifique sua conexão e tente novamente.</p>
            <Button className="mt-6 h-12 w-full rounded-full font-semibold" onClick={() => setAttempt((a) => a + 1)}>
              Tentar novamente
            </Button>
          </>
        ) : (
          <>
            <p className="mt-6 font-display text-lg font-bold text-foreground">Pedido não encontrado</p>
            <p className="mt-2 text-sm text-muted-foreground">Confira se o link foi copiado inteiro.</p>
            <Button
              className="mt-6 h-12 w-full rounded-full font-semibold"
              onClick={() => (window.location.href = "/")}
            >
              Ir para o início
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

const STEPS = [
  { id: "summary", label: "Resumo" },
  { id: "data", label: "Dados" },
  { id: "payment", label: "Pagamento" },
] as const;

type StepId = (typeof STEPS)[number]["id"];

const inputCls =
  "h-12 rounded-xl border-transparent bg-muted focus:bg-card text-[15px] text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-primary/30";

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

/**
 * Página do pedido por link. Usada por /pedido/<token> e pelo link curto /p/<código>.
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
  const [step, setStep] = useState<StepId | "success">("summary");
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const { data: settings } = useAppSettings();
  const { data: products = [] } = useProducts(true);

  // Client Data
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

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [installments, setInstallments] = useState(1);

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
          const cepDigits = (o.deliveryCep || "").replace(/\D/g, "");
          setName(o.clientName || "");
          setWhatsapp(o.clientPhone || "");
          setEmail(o.clientEmail || "");
          setCpf(o.clientCpf || "");
          setCep(cepDigits.length === 8 ? `${cepDigits.slice(0, 5)}-${cepDigits.slice(5)}` : cepDigits);
          setStreet(o.deliveryStreet || "");
          setNumber(o.deliveryNumber || "");
          setComplement(o.deliveryComplement || "");
          setReference(o.deliveryReference || "");
          setNeighborhood(o.deliveryNeighborhood || "");
          setCity(o.deliveryCity || "");
          setState(o.deliveryState || "");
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

  const installmentValue = useMemo(() => {
    if (!order || !isCredit || !settings) return 0;
    return calculateCreditCharge(order.total, installments, settings as unknown as Record<string, unknown>)
      .perInstallment;
  }, [order, isCredit, settings, installments]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary font-sans">
        <p className="animate-pulse text-sm font-semibold text-muted-foreground">Carregando pedido…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 font-sans">
        <div className="w-full max-w-sm rounded-lg border border-border bg-card p-8 text-center" role="alert">
          <Logo size={32} className="mx-auto" />
          <h1 className="mt-6 font-display text-lg font-bold text-foreground">Não foi possível carregar o pedido</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Verifique sua conexão e tente novamente. Seu pedido não foi alterado.
          </p>
          <Button className="mt-6 h-12 w-full font-semibold" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary px-4 font-sans">
        <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-card p-10 text-center shadow-[0_2px_40px_-24px_rgba(15,23,42,0.4)]">
          <Logo size={32} className="mx-auto" />
          <p className="mt-6 font-display text-lg font-bold text-foreground">Pedido não encontrado</p>
          <p className="mt-2 text-sm text-muted-foreground">O link pode ter expirado ou o código está incorreto.</p>
          <Button className="mt-6 h-12 w-full rounded-full font-semibold" onClick={() => (window.location.href = "/")}>
            Ir para o início
          </Button>
        </div>
      </div>
    );
  }

  const missingNow = missingOrderLinkFields({ name, whatsapp, cep, street, number, neighborhood, city, state });
  const fieldErrors: Record<string, string> = {};
  if (showErrors) for (const m of missingNow) fieldErrors[FIELD_IDS[m]] = FIELD_MSGS[m];
  const checkRequired = () => {
    if (missingNow.length) {
      setShowErrors(true);
      setTimeout(() => {
        const el = document.getElementById(FIELD_IDS[missingNow[0]]);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus({ preventScroll: true });
      }, 50);
      return false;
    }
    return true;
  };

  const handleConfirm = async () => {
    if (!checkRequired()) {
      setStep("data");
      return;
    }
    try {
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
      const refreshed = await getOrderByToken(token);
      if (refreshed) setOrder(refreshed);
      setStep("success");
      toast.success("Pedido confirmado com sucesso!");
    } catch (e: any) {
      toast.error(e?.message && !/fetch|network/i.test(e.message) ? e.message : "Erro ao confirmar pedido");
    }
  };

  // Desconto de promoção dos itens (preço cheio − preço cobrado), somado ao desconto do pedido no resumo.
  const promoOff = promoSavings(order.items);
  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const currentStep = STEPS[stepIndex] ?? STEPS[STEPS.length - 1];

  const summaryRows = (
    <div className="space-y-3 text-sm">
      <SummaryRow label="Subtotal" value={brl(order.subtotal + promoOff)} />
      {promoOff + order.discountAmount > 0 && (
        <SummaryRow label="Desconto" value={`-${brl(promoOff + order.discountAmount)}`} muted />
      )}
      {order.deliveryFee > 0 && <SummaryRow label="Frete" value={brl(order.deliveryFee)} />}
      <div className="border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-bold text-foreground">Total</span>
          <span className="text-[15px] font-bold tabular-nums text-foreground">{brl(order.total)}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen font-sans text-foreground lg:grid lg:min-h-screen lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {/* ============ Resumo ============ */}
      <aside className="glass-surface border-x-0 border-t-0 lg:border-b-0 lg:border-r">
        <div className="lg:sticky lg:top-0 lg:flex lg:min-h-screen lg:flex-col lg:justify-between lg:px-14 lg:py-14">
          {/* Mobile */}
          <div className="lg:hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <Logo size={26} />
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <Lock className="h-3 w-3 text-primary" /> Pedido seguro
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMobileSummaryOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 border-t border-border px-4 py-3.5 text-left"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Total do pedido
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${mobileSummaryOpen ? "rotate-180" : ""}`}
                  />
                </span>
                <span className="mt-0.5 block font-display text-[26px] font-bold leading-none tabular-nums text-foreground">
                  {brl(order.total)}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-card px-3 py-1 text-[11px] font-semibold text-muted-foreground ring-1 ring-border">
                {mobileSummaryOpen ? "Ocultar" : "Detalhes"}
              </span>
            </button>

            {mobileSummaryOpen && (
              <div className="border-t border-border px-4 py-4">
                {summaryRows}
                <ul className="mt-4 space-y-3 border-t border-border pt-4">
                  {enrichedItems.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-3 text-[13px]">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-card ring-1 ring-border">
                        {item.product?.image || item.productImage ? (
                          <img
                            src={item.product?.image || item.productImage}
                            alt={item.productName}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-foreground">{item.productName}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.variantLabel} · {item.quantity}x
                        </p>
                      </div>
                      <span className="shrink-0 tabular-nums text-foreground">{brl(item.lineTotal || 0)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Desktop */}
          <div className="hidden lg:block">
            <Logo size={30} />

            <div className="brand-gradient relative mt-9 overflow-hidden rounded-[28px] px-7 py-7 text-primary-foreground shadow-[var(--glass-shadow-lg)]">
              <div
                className="promo-grain pointer-events-none absolute inset-y-0 right-0 w-2/5 opacity-60"
                aria-hidden
              />
              <div className="relative">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-85">Total do pedido</p>
                <p className="mt-2 font-display text-[44px] font-bold leading-none tabular-nums tracking-tight">
                  {brl(order.total)}
                </p>
                {isCredit && installmentValue > 0 && (
                  <span className="mt-4 inline-flex rounded-full bg-primary-foreground/15 px-4 py-1.5 text-sm ring-1 ring-primary-foreground/25">
                    {installments}x de <span className="ml-1 font-semibold">{brl(installmentValue)}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-[28px] border border-border/70 bg-card p-6 shadow-[var(--glass-shadow)]">
              <ul className="space-y-4">
                {enrichedItems.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-secondary ring-1 ring-border">
                      {item.product?.image || item.productImage ? (
                        <img
                          src={item.product?.image || item.productImage}
                          alt={item.productName}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-foreground">{item.productName}</p>
                      <p className="text-[13px] text-muted-foreground">
                        {item.variantLabel} · {item.quantity}x
                      </p>
                    </div>
                    <span className="shrink-0 text-[15px] font-bold tabular-nums text-foreground">
                      {brl(item.lineTotal || 0)}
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
          {step !== "success" && (
            <div className="brand-gradient px-6 pb-14 pt-7 text-primary-foreground sm:px-10">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-80">
                  Etapa {stepIndex + 1} de {STEPS.length}
                </p>
                <p className="text-[13px] font-semibold">{currentStep.label}</p>
              </div>
              <div className="mt-6 flex items-center">
                {STEPS.map((s, i) => (
                  <div key={s.id} className={`flex items-center ${i < STEPS.length - 1 ? "flex-1" : ""}`}>
                    <button
                      type="button"
                      onClick={() => {
                        if (i < stepIndex) setStep(s.id);
                      }}
                      disabled={i > stepIndex}
                      aria-label={s.label}
                      aria-current={i === stepIndex ? "step" : undefined}
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold transition-all ${
                        i === stepIndex
                          ? "scale-110 bg-card text-primary shadow-lg"
                          : i < stepIndex
                            ? "cursor-pointer bg-primary-foreground/25 text-primary-foreground ring-1 ring-primary-foreground/40"
                            : "cursor-default bg-primary-foreground/10 text-primary-foreground/70"
                      }`}
                    >
                      {i + 1}
                    </button>
                    {i < STEPS.length - 1 && (
                      <span
                        className={`mx-2 h-0.5 flex-1 rounded-full ${i < stepIndex ? "bg-primary-foreground/80" : "bg-primary-foreground/25"}`}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            className={`${step !== "success" ? "-mt-8" : ""} flex min-h-full w-full flex-col rounded-t-[32px] bg-card px-5 pb-8 pt-8 sm:px-10`}
          >
            <div key={step} className="flex-1 animate-in fade-in duration-300">
              {/* ---------- Resumo ---------- */}
              {step === "summary" && (
                <>
                  <SectionHeader title="Itens do pedido" subtitle="Confira os produtos antes de continuar." />
                  <div className="mt-7 overflow-hidden rounded-2xl border border-border">
                    {enrichedItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-3 border-b border-border px-4 py-4 last:border-b-0"
                      >
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-card ring-1 ring-border">
                          {item.product?.image || item.productImage ? (
                            <img
                              src={item.product?.image || item.productImage}
                              alt={item.productName}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-foreground">{item.productName}</p>
                          <p className="text-[12px] text-muted-foreground">
                            {item.variantLabel} · {item.quantity}x
                          </p>
                        </div>
                        <span className="shrink-0 text-[13px] font-bold tabular-nums text-foreground">
                          {brl(item.lineTotal || 0)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 rounded-2xl border border-border px-4 py-4">{summaryRows}</div>

                  <StepActions nextLabel="Confirmar itens e continuar" onNext={() => setStep("data")} />
                </>
              )}

              {/* ---------- Dados ---------- */}
              {step === "data" && (
                <>
                  {showErrors && missingNow.length > 0 && (
                    <div
                      role="alert"
                      className="mb-5 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" /> Preencha os campos destacados
                    </div>
                  )}
                  <SectionHeader
                    icon={UserRound}
                    title="Contato"
                    subtitle="Seus dados para identificação e comunicação."
                  />
                  <div className="mt-7 space-y-4">
                    <Field id="pl-name" error={fieldErrors["pl-name"]} label="Nome completo">
                      <Input id="pl-name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="pl-phone" error={fieldErrors["pl-phone"]} label="WhatsApp">
                        <Input
                          id="pl-phone"
                          value={whatsapp}
                          inputMode="tel"
                          onChange={(e) => setWhatsapp(e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                      <Field id="pl-cpf" error={fieldErrors["pl-cpf"]} label="CPF">
                        <Input
                          id="pl-cpf"
                          value={cpf}
                          inputMode="numeric"
                          onChange={(e) => setCpf(e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                    </div>
                    <Field id="pl-email" error={fieldErrors["pl-email"]} label="E-mail">
                      <Input
                        id="pl-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>

                  <div className="mt-9 border-t border-border pt-8">
                    <SectionHeader
                      icon={MapPin}
                      title="Endereço de entrega"
                      subtitle="Informe o endereço onde deseja receber seu pedido."
                    />
                  </div>
                  <div className="mt-6 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
                      <Field id="pl-cep" error={fieldErrors["pl-cep"]} label="CEP">
                        <Input
                          id="pl-cep"
                          value={cep}
                          inputMode="numeric"
                          placeholder="00000-000"
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, "").slice(0, 8);
                            const masked = v.length > 5 ? `${v.slice(0, 5)}-${v.slice(5)}` : v;
                            setCep(masked);
                            if (v.length === 8) {
                              fetch(`https://viacep.com.br/ws/${v}/json/`)
                                .then((r) => r.json())
                                .then((j) => {
                                  if (j.erro) return;
                                  setStreet(j.logradouro || "");
                                  setNeighborhood(j.bairro || "");
                                  setCity(j.localidade || "");
                                  setState(j.uf || "");
                                });
                            }
                          }}
                          className={inputCls}
                        />
                      </Field>
                      <Field id="pl-number" error={fieldErrors["pl-number"]} label="Número">
                        <Input
                          id="pl-number"
                          value={number}
                          onChange={(e) => setNumber(e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                    </div>
                    <Field id="pl-street" error={fieldErrors["pl-street"]} label="Rua / Logradouro">
                      <Input
                        id="pl-street"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="pl-comp" error={fieldErrors["pl-comp"]} label="Complemento" hint="Opcional">
                        <Input
                          id="pl-comp"
                          value={complement}
                          onChange={(e) => setComplement(e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                      <Field id="pl-district" error={fieldErrors["pl-district"]} label="Bairro">
                        <Input
                          id="pl-district"
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                    </div>
                    <Field id="pl-ref" error={fieldErrors["pl-ref"]} label="Ponto de referência" hint="Opcional">
                      <Input
                        id="pl-ref"
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                        placeholder="Próximo à praça, portão azul..."
                        className={inputCls}
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
                      <Field id="pl-city" error={fieldErrors["pl-city"]} label="Cidade">
                        <Input
                          id="pl-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                      <Field id="pl-uf" error={fieldErrors["pl-uf"]} label="Estado">
                        <Input
                          id="pl-uf"
                          value={state}
                          maxLength={2}
                          onChange={(e) => setState(e.target.value.toUpperCase())}
                          className={inputCls}
                        />
                      </Field>
                    </div>
                  </div>

                  <StepActions
                    onBack={() => setStep("summary")}
                    onNext={() => {
                      if (checkRequired()) setStep("payment");
                    }}
                  />
                </>
              )}

              {/* ---------- Pagamento ---------- */}
              {step === "payment" && (
                <>
                  <SectionHeader title="Forma de pagamento" subtitle="Escolha como prefere pagar." />

                  <div className="mt-7 overflow-hidden rounded-2xl border border-border">
                    <OptionRow
                      selected={paymentMethod === "pix"}
                      onSelect={() => setPaymentMethod("pix")}
                      icon={QrCode}
                      title="Pix"
                      description="Pagamento instantâneo"
                      right="Sem juros"
                      free
                    />
                    <OptionRow
                      selected={isCredit}
                      onSelect={() => setPaymentMethod("cartao")}
                      icon={CreditCard}
                      title="Cartão de crédito"
                      description="Até 12x com taxas"
                    />
                  </div>

                  {isCredit && settings && (
                    <div className="mt-5 space-y-2">
                      <Label className="text-[13px] font-semibold text-foreground">Parcelas</Label>
                      <Select value={String(installments)} onValueChange={(v) => setInstallments(Number(v))}>
                        <SelectTrigger className="h-12 rounded-xl border-border bg-card text-[15px] text-foreground">
                          <SelectValue placeholder="Selecione o número de parcelas" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-border bg-card">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                            const parcelTotal = calculateCreditCharge(
                              order.total,
                              n,
                              settings as unknown as Record<string, unknown>,
                            ).perInstallment;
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

                  <StepActions nextLabel="Finalizar pedido" onBack={() => setStep("data")} onNext={handleConfirm} />
                </>
              )}

              {/* ---------- Sucesso ---------- */}
              {step === "success" &&
                (() => {
                  const code = orderCode(order);
                  const when = new Date(order.createdAt || Date.now());
                  const whenTxt = `${when.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })} às ${when.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
                  const payTxt =
                    order.paymentMethod === "cartao"
                      ? `Cartão${order.installments && order.installments > 1 ? ` · ${order.installments}x` : ""}`
                      : order.paymentMethod === "dinheiro"
                        ? "Dinheiro"
                        : "Pix";
                  const wa =
                    waLink(STORE_WHATSAPP, `Olá! Acabei de confirmar o pedido ${code}.`) ??
                    `https://wa.me/?text=${encodeURIComponent(`Pedido ${code}`)}`;
                  return (
                    <div className="animate-in fade-in zoom-in-95">
                      <div className="relative overflow-hidden rounded-[24px] brand-gradient px-6 py-10 text-center text-primary-foreground shadow-none">
                        <div
                          className="pointer-events-none absolute inset-0 opacity-30"
                          style={{
                            backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
                            backgroundSize: "14px 14px",
                            maskImage: "linear-gradient(to right, black, transparent 35%, transparent 65%, black)",
                          }}
                        />
                        <div className="relative">
                          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-background text-primary">
                            <Check className="h-10 w-10" strokeWidth={3} />
                          </span>
                          <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">Pedido confirmado!</h1>
                          <p className="mx-auto mt-2 max-w-xs text-sm opacity-90">
                            O vendedor foi notificado e entrará em contato em breve.
                          </p>
                        </div>
                      </div>

                      <div className="mt-6 rounded-t-2xl border border-b-0 border-border bg-card px-5 pb-6 pt-6">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-display text-xl font-bold text-foreground">Pedido {code}</p>
                            <p className="mt-1 text-[13px] text-muted-foreground">{whenTxt}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(code);
                              toast.success("Código copiado");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/15"
                          >
                            <Copy className="h-4 w-4" /> Copiar
                          </button>
                        </div>
                        <div className="my-5 border-t border-dashed border-border" />
                        <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-3 text-sm">
                          <span className="text-[12px] text-muted-foreground">Produto</span>
                          <span className="text-[12px] text-muted-foreground">Qtd.</span>
                          <span className="text-right text-[12px] text-muted-foreground">Valor</span>
                          {enrichedItems.map((item, idx) => (
                            <div key={idx} className="contents">
                              <span className="min-w-0 truncate text-foreground">
                                {item.productName} · {item.variantLabel}
                              </span>
                              <span className="tabular-nums text-foreground">{item.quantity} ×</span>
                              <span className="text-right tabular-nums text-foreground">
                                {brl(item.lineTotal || 0)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="my-5 border-t border-dashed border-border" />
                        <div className="space-y-2 text-sm">
                          <SummaryRow label="Subtotal" value={brl(order.subtotal + promoOff)} />
                          {promoOff + order.discountAmount > 0 && (
                            <SummaryRow label="Desconto" value={`-${brl(promoOff + order.discountAmount)}`} muted />
                          )}
                          <SummaryRow label="Frete" value={brl(order.deliveryFee || 0)} />
                        </div>
                        <div className="my-5 border-t border-dashed border-border" />
                        <div className="flex items-center justify-between">
                          <span className="font-display text-lg font-bold text-foreground">Total</span>
                          <span className="font-display text-2xl font-bold tabular-nums text-primary">
                            {brl(order.total)}
                          </span>
                        </div>
                        <div className="my-5 border-t border-dashed border-border" />
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Forma de pagamento</span>
                          <span className="font-medium text-foreground">{payTxt}</span>
                        </div>
                      </div>
                      <div
                        aria-hidden
                        className="h-3 w-full"
                        style={{
                          background:
                            "linear-gradient(135deg, var(--card) 50%, transparent 50%) 0 0 / 16px 12px repeat-x, linear-gradient(-135deg, var(--card) 50%, transparent 50%) 0 0 / 16px 12px repeat-x",
                        }}
                      />

                      <a
                        href={wa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-base font-bold text-primary-foreground transition hover:bg-primary/90"
                      >
                        <MessageCircle className="h-5 w-5" /> Acompanhar pelo WhatsApp{" "}
                        <ArrowRight className="h-5 w-5" />
                      </a>
                      {order.deliveryType === "standard" && (
                        <Link
                          to={`/r/${encodeURIComponent(code.replace(/^#/, ""))}` as never}
                          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-primary/30 bg-card text-sm font-bold text-primary transition hover:bg-primary/5"
                        >
                          Acompanhar entrega <ArrowRight className="h-4 w-4" />
                        </Link>
                      )}
                    </div>
                  );
                })()}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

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

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={
        error
          ? "space-y-1.5 [&_input]:border-destructive [&_input]:bg-destructive/5 [&_button]:border-destructive"
          : "space-y-1.5"
      }
    >
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="text-[13px] font-semibold text-foreground">
          {label}
        </Label>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

const FIELD_IDS: Record<string, string> = {
  "Nome completo": "pl-name",
  "WhatsApp com DDD": "pl-phone",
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
  CEP: "Informe o CEP",
  Rua: "Informe a rua",
  Número: "Informe o número",
  Bairro: "Informe o bairro",
  Cidade: "Informe a cidade",
  Estado: "Informe o estado",
};

function StepActions({
  onBack,
  onNext,
  nextLabel = "Continuar",
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
}) {
  return (
    <div className="mt-8 space-y-3">
      <Button onClick={onNext} className="h-13 w-full rounded-full text-[15px] font-bold shadow-none">
        {nextLabel}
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

function SummaryRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium tabular-nums ${muted ? "text-emerald-600" : "text-foreground"}`}>{value}</span>
    </div>
  );
}
