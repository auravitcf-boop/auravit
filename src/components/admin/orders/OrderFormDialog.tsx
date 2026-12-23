import { friendlyError } from "@/utils/validation";
import { ClientEditDialog } from "@/components/admin/ClientEditDialog";
import { ClientSearchResults } from "@/components/admin/ClientSearchResults";
import { clientDuplicateNotice } from "@/utils/client-duplicates";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  Plus,
  Search,
  Trash2,
  X,
  UserPlus,
  Minus,
  CreditCard,
  MapPin,
  LayoutList,
  Link,
  Truck,
  Bike,
  Banknote,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  type DiscountType,
  type Order,
  type OrderStatus,
  type Product,
  type Client,
  type PaymentMethod,
  computeLineTotal,
  computeOrderTotals,
  effectivePrice,
  hasAmpouleVariant,
  promoSavings,
  orderStatusLabel,
} from "@/types";
import { paidSoFar, validateCoupon, type OrderInput } from "@/services/db";
import {
  applyCoupon,
  couponEligibility,
  type AppliedCoupon,
  type CouponRules,
} from "@/utils/coupon";
import { findMotoboyRule } from "@/utils/link-freight";
import { brl, digitsOnly, maskPhone, maskCEP } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  useClientMutations,
  useAppSettings,
  useDeliveryBase,
  useDeliveryRules,
  useCarriers,
} from "@/hooks/useDb";
import { initials } from "@/components/admin/orders/OrderDetailView";
import { ProductRowList } from "@/components/admin/orders/ProductRowList";
import { STATUSES } from "@/components/admin/orders/order-filters";
import {
  toLocalDateTimeInput,
  parseDateInput,
  PixMark,
} from "@/components/admin/orders/order-marks";
import {
  type DraftItem,
  StepBlock,
  Fold,
  ChoiceRow,
} from "@/components/admin/orders/order-form-parts";

export function OrderFormDialog({
  open,
  mode,
  initial,
  onClose,
  onSubmit,
  products,
  clients,
  presetClient = null,
}: {
  open: boolean;
  mode: "create" | "edit";
  initial: Order | null;
  onClose: () => void;
  onSubmit: (input: OrderInput) => Promise<void>;
  products: Product[];
  clients: Client[];
  /** Novo pedido aberto pelo perfil: a cliente já vem escolhida. */
  presetClient?: Client | null;
}) {
  const { upsert: upsertClient } = useClientMutations();
  const { data: deliveryBase } = useDeliveryBase();
  const { data: deliveryRules = [] } = useDeliveryRules();
  const [currentStep, setCurrentStep] = useState(0);
  /** Etapas já liberadas (no Editar, todas). */
  const [reached, setReached] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [newClient, setNewClient] = useState(false);

  const [q, setQ] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [email, setEmail] = useState("");

  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [reference, setReference] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [dt, setDt] = useState<DiscountType>("none");
  const [dv, setDv] = useState(0);
  const [deliveryType, setDeliveryType] = useState<"standard" | "motoboy">("standard");
  const [trackingCode, setTrackingCode] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const { data: carriers = [] } = useCarriers();
  const [status, setStatus] = useState<OrderStatus>("pending");
  const [notes, setNotes] = useState("");
  const [orderDate, setOrderDate] = useState<string>(() => toLocalDateTimeInput(new Date()));
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [createViaLink, setCreateViaLink] = useState(false);
  const [payOnDelivery, setPayOnDelivery] = useState(false);
  /** Novo pedido: o cliente já pagou. */
  const [markPaid, setMarkPaid] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [installments, setInstallments] = useState(1);
  const { data: appSettings } = useAppSettings();

  const [coupon, setCoupon] = useState<(AppliedCoupon & CouponRules) | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const baseTotals = computeOrderTotals(items, dt, dv, deliveryFee);
  // Cupom desconta só dos produtos (ou zera o frete, se for de frete grátis), igual ao checkout.
  const couponResult = applyCoupon(baseTotals.subtotal, baseTotals.deliveryFee, coupon);
  const totals = coupon
    ? {
        ...baseTotals,
        discountAmount: couponResult.discount,
        deliveryFee: couponResult.shipping,
        total: couponResult.total,
      }
    : baseTotals;

  const applyCouponCode = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await validateCoupon(code);
      if (res.ok) {
        const rules = { minSubtotal: res.minSubtotal, deliveryScope: res.deliveryScope };
        const blocked = couponEligibility(baseTotals.subtotal, deliveryType, rules);
        if (blocked) setCouponError(blocked);
        else {
          setCoupon({ code: res.code, type: res.type, value: res.value, ...rules });
          setCouponInput("");
          // O servidor usa o desconto do cupom no lugar do manual.
          setDt("none");
          setDv(0);
        }
      } else setCouponError(res.error);
    } catch {
      setCouponError("Não foi possível validar o cupom.");
    } finally {
      setCouponLoading(false);
    }
  };

  // Remove o cupom se os itens ou a forma de entrega deixarem de atender às regras.
  useEffect(() => {
    if (!coupon) return;
    const blocked = couponEligibility(baseTotals.subtotal, deliveryType, coupon);
    if (blocked) {
      setCoupon(null);
      setCouponError(blocked);
    }
  }, [coupon, baseTotals.subtotal, deliveryType]);

  const reset = () => {
    setMarkPaid(false);
    setCurrentStep(0);
    setReached(0);
    setSummaryOpen(false);
    setNewClient(false);
    setQ("");
    setClientId(null);
    setClientName("");
    setClientPhone("");
    setEmail("");
    setCpf("");
    setCep("");
    setStreet("");
    setNumber("");
    setComplement("");
    setReference("");
    setNeighborhood("");
    setCity("");
    setState("");

    setItems([]);
    setDt("none");
    setDv(0);
    setCoupon(null);
    setCouponInput("");
    setCouponError(null);
    setDeliveryType("standard");
    setDeliveryFee(0);
    setStatus("pending");
    setNotes("");
    setOrderDate(toLocalDateTimeInput(new Date()));
    setDeliveryDate("");
    setCreateViaLink(false);
    setPayOnDelivery(false);
    setPaymentMethod("pix");
    setInstallments(1);
  };

  // Preenche o formulário quando abrir para editar
  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initial) {
      setCurrentStep(0);
      setReached(4);
      setSummaryOpen(false);
      setNewClient(false);
      setClientId(initial.clientId ?? null);
      setClientName(initial.clientName ?? "");
      setClientPhone(initial.clientPhone ?? "");
      setItems(
        initial.items.map((it, i) => ({ ...it, _key: it.id ?? `existing-${i}-${Date.now()}` })),
      );
      setDt(initial.discountType);
      setDv(initial.discountValue);
      setDeliveryFee(initial.deliveryFee ?? 0);
      setStatus(initial.status);
      setNotes(initial.notes ?? "");
      setOrderDate(toLocalDateTimeInput(new Date(initial.createdAt)));
      setDeliveryDate(initial.deliveryDate ?? "");
      setPaymentMethod(initial.paymentMethod ?? "pix");
      setInstallments(initial.installments ?? 1);
      setPayOnDelivery(!!initial.allowPayOnDelivery);
      setDeliveryType(initial.deliveryType ?? "standard");
      setTrackingCode(initial.trackingCode ?? "");
      const linkedClient = clients.find((c) => c.id === initial.clientId);
      setEmail(initial.clientEmail || linkedClient?.email || "");
      setCpf(initial.clientCpf || linkedClient?.cpf || "");
      setCep(initial.deliveryCep || linkedClient?.cep || "");
      setStreet(initial.deliveryStreet || linkedClient?.street || "");
      setNumber(initial.deliveryNumber || linkedClient?.number || "");
      setComplement(initial.deliveryComplement || linkedClient?.complement || "");
      setReference(initial.deliveryReference || linkedClient?.reference || "");
      setNeighborhood(initial.deliveryNeighborhood || linkedClient?.neighborhood || "");
      setCity(initial.deliveryCity || linkedClient?.city || "");
      setState(initial.deliveryState || linkedClient?.state || "");
    } else {
      reset();
      if (presetClient) fillFromClient(presetClient);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id, mode, presetClient?.id]);

  const fillFromClient = (client: Client) => {
    setClientId(client.id);
    setClientName(client.name);
    setClientPhone(client.whatsapp);
    setEmail(client.email || "");
    setCpf(client.cpf || "");
    setCep(client.cep || "");
    setStreet(client.street || "");
    setNumber(client.number || "");
    setComplement(client.complement || "");
    setReference(client.reference || "");
    setNeighborhood(client.neighborhood || "");
    setCity(client.city || "");
    setState(client.state || "");
  };

  const clearSelectedClient = () => {
    setClientId(null);
    setClientName("");
    setClientPhone("");
    setQ("");
    setEmail("");
    setCpf("");
    setCep("");
    setStreet("");
    setNumber("");
    setComplement("");
    setReference("");
    setNeighborhood("");
    setCity("");
    setState("");
  };

  const [quickEdit, setQuickEdit] = useState<Client | null>(null);
  const pickClient = (id: string) => {
    const client = clients.find((candidate) => candidate.id === id);
    if (client) fillFromClient(client);
  };

  const addProduct = (productId: string, variant: "unit" | "box") => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const isAmpoule = variant === "unit" && hasAmpouleVariant(p);
    // Mesmo preço do checkout: promocional quando preenchido e menor que a venda.
    // O preço cheio fica guardado para mostrar o desconto no resumo.
    const listPrice = isAmpoule ? p.ampoulePrice! : p.price;
    const price = isAmpoule
      ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice)
      : effectivePrice(p.price, p.promoPrice);
    const item: DraftItem = {
      _key: `${productId}-${variant}-${Date.now()}`,
      productId,
      name: isAmpoule ? `${p.name} · Ampola` : `${p.name} · Caixa`,
      price,
      listPrice: listPrice > price ? listPrice : undefined,
      quantity: 1,
      variant,
      dosesPerUnit: p.dosesPerUnit,
      weeksPerDose: p.weeksPerDose,
      itemDiscountType: "none",
      itemDiscountValue: 0,
      lineTotal: price,
    };
    setItems((cur) => {
      const existing = cur.find((x) => x.productId === productId && x.variant === variant);
      if (existing)
        return cur.map((x) =>
          x._key === existing._key
            ? {
                ...x,
                quantity: x.quantity + 1,
                lineTotal: computeLineTotal({ ...x, quantity: x.quantity + 1 }),
              }
            : x,
        );
      return [...cur, item];
    });
  };

  const patch = (key: string, p: Partial<DraftItem>) =>
    setItems((cur) =>
      cur.map((it) =>
        it._key === key ? { ...it, ...p, lineTotal: computeLineTotal({ ...it, ...p }) } : it,
      ),
    );

  const removeItem = (key: string) => setItems((cur) => cur.filter((it) => it._key !== key));

  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return;
    const pendingLink = mode === "edit" && initial?.status === "waiting_client" && !clientId;
    if (!createViaLink && !pendingLink && (!clientName.trim() || !clientPhone.trim())) {
      setCurrentStep(1);
      return toast.error("Escolha o cliente do pedido");
    }
    if (items.length === 0) {
      setCurrentStep(0);
      return toast.error("Adicione ao menos um item");
    }

    setSaving(true);
    try {
      if (createViaLink && mode === "create") {
        await onSubmit({
          // Com cliente escolhido, o link já vai pré-preenchido e o cliente pode corrigir os dados.
          clientId: clientId ?? null,
          clientName: clientId ? clientName.trim() : "",
          clientPhone: clientId ? digitsOnly(clientPhone) : "",
          ...(clientId
            ? {
                clientEmail: (email || "").trim(),
                clientCpf: digitsOnly(cpf || ""),
                deliveryCep: digitsOnly(cep || ""),
                deliveryStreet: (street || "").trim(),
                deliveryNumber: (number || "").trim(),
                deliveryComplement: (complement || "").trim(),
                deliveryNeighborhood: (neighborhood || "").trim(),
                deliveryCity: (city || "").trim(),
                deliveryState: (state || "").trim(),
                deliveryReference: (reference || "").trim(),
              }
            : {}),
          items: items.map(({ _key, ...rest }) => rest),
          discountType: dt,
          discountValue: dv,
          couponCode: coupon?.code ?? null,
          deliveryFee,
          status: "waiting_client",
          origin: "link",
          allowPayOnDelivery: payOnDelivery && deliveryType === "motoboy",
          notes: notes?.trim() || "",
          paymentMethod: null,
          installments: null,
          deliveryType,
          trackingCode,
          createdAt: parseDateInput(orderDate, new Date()),
          deliveryDate: deliveryDate || null,
        } as OrderInput);
        reset();
        onClose();
        return;
      }
      if (pendingLink) {
        // Pedido por link ainda sem cliente: salva só itens/valores, sem criar cliente vazio.
        await onSubmit({
          clientId: null,
          clientName: "",
          clientPhone: "",
          items: items.map(({ _key, ...rest }) => rest),
          discountType: dt,
          discountValue: dv,
          couponCode: coupon?.code ?? null,
          deliveryFee,
          status: "waiting_client",
          origin: initial?.origin ?? "link",
          allowPayOnDelivery: payOnDelivery && deliveryType === "motoboy",
          notes: notes?.trim() || "",
          paymentMethod: null,
          installments: null,
          deliveryType,
          trackingCode,
          createdAt: parseDateInput(orderDate, new Date()),
          deliveryDate: deliveryDate || null,
        } as OrderInput);
        onClose();
        return;
      }
      // Garante que o cliente exista no banco (cria ou atualiza) antes do pedido
      const savedClient = await upsertClient.mutateAsync({
        ...(clientId ? { id: clientId } : {}),
        name: clientName.trim(),
        whatsapp: digitsOnly(clientPhone),
        email: email?.trim() || "",
        cpf: digitsOnly(cpf),
        cep: digitsOnly(cep),
        street: street?.trim() || "",
        number: number?.trim() || "",
        complement: complement?.trim() || "",
        reference: reference?.trim() || "",
        neighborhood: neighborhood?.trim() || "",
        city: city?.trim() || "",
        state: state?.trim() || "",
      } as any);
      if (savedClient.existed && !clientId) {
        toast.info(
          `Cliente já cadastrado como ${savedClient.name}. O cadastro existente será utilizado.`,
          {
            id: "client-reused",
          },
        );
        fillFromClient(savedClient);
      }
      const duplicateNotice = clientDuplicateNotice({
        duplicateName: savedClient.duplicateOf?.name,
        typedPhone: clientPhone,
        storedPhone: initial?.clientPhone ?? "",
      });
      if (duplicateNotice) toast.info(duplicateNotice, { id: "client-duplicate" });

      const addressSource = savedClient.existed && !clientId ? savedClient : null;

      const payload: OrderInput = {
        clientId: savedClient?.id ?? clientId ?? null,
        clientName: clientName.trim(),
        clientPhone: digitsOnly(clientPhone),
        items: items.map(({ _key, ...rest }) => rest),
        discountType: dt,
        discountValue: dv,
        couponCode: coupon?.code ?? null,
        deliveryFee,
        status: createViaLink ? "waiting_client" : status,
        origin: createViaLink ? "link" : "site",
        ...(createViaLink || initial?.origin === "link"
          ? { allowPayOnDelivery: payOnDelivery && deliveryType === "motoboy" }
          : {}),
        notes: notes?.trim() || "",
        paymentMethod: createViaLink ? null : paymentMethod,
        installments: !createViaLink && paymentMethod === "cartao" ? installments : null,
        ...(!isEdit && !createViaLink && markPaid ? { paid: true } : {}),
        deliveryType,
        trackingCode,
        clientEmail: addressSource?.email || email.trim(),
        clientCpf: digitsOnly(addressSource?.cpf || cpf),
        deliveryCep: digitsOnly(addressSource?.cep || cep),
        deliveryStreet: addressSource?.street || street.trim(),
        deliveryNumber: addressSource?.number || number.trim(),
        deliveryComplement: addressSource?.complement || complement.trim(),
        deliveryNeighborhood: addressSource?.neighborhood || neighborhood.trim(),
        deliveryCity: addressSource?.city || city.trim(),
        deliveryState: addressSource?.state || state.trim(),
        deliveryReference: addressSource?.reference || reference.trim(),
        createdAt: parseDateInput(orderDate, new Date()),
        deliveryDate: deliveryDate || null,
      };

      await onSubmit(payload);
      if (mode === "create") reset();
      onClose();
    } catch (e: any) {
      console.error("[OrderFormDialog] Falha ao salvar pedido:", e);
      toast.error(friendlyError(e, "Erro ao salvar pedido"));
    } finally {
      setSaving(false);
    }
  };

  const isEdit = mode === "edit";
  // Editando pedido que já tinha pagamento: o resumo mostra "Já pago" e quanto falta (ou sobra).
  const paidBefore = isEdit && initial ? paidSoFar(initial) : 0;
  const paidHow =
    initial?.paymentMethod === "pix" ? "Pix" : initial?.paymentMethod === "cartao" ? "cartão" : "";
  const pendingLinkOrder = isEdit && initial?.status === "waiting_client" && !clientId;
  const close = () => {
    onClose();
    if (!isEdit) reset();
  };

  // Tela cheia: a página de trás não rola enquanto o pedido está aberto.
  useEffect(() => {
    if (!open) return;
    const el = document.documentElement;
    const before = el.style.overflow;
    el.style.overflow = "hidden";
    return () => {
      el.style.overflow = before;
    };
  }, [open]);

  const stepState = (i: number) => (i === currentStep ? "open" : i < reached ? "done" : "wait");
  const goNext = () => {
    if (currentStep === 0 && items.length === 0)
      return void toast.error("Adicione ao menos um item");
    if (
      currentStep === 1 &&
      !createViaLink &&
      !pendingLinkOrder &&
      (!clientName.trim() || !clientPhone.trim())
    )
      return void toast.error("Escolha o cliente do pedido");
    const next = currentStep + 1;
    setReached((r) => Math.max(r, next));
    setCurrentStep(next);
  };
  const nextBtn = (text: string) => (
    <Button
      type="button"
      onClick={goNext}
      className="h-[46px] w-full rounded-[10px] text-sm font-extrabold"
    >
      {text}
    </Button>
  );

  const qty = items.reduce((s, it) => s + it.quantity, 0);
  const itemsText = `${qty} ${qty === 1 ? "item" : "itens"}`;
  const addressText = [street && `${street}${number ? `, ${number}` : ""}`, neighborhood, city]
    .filter(Boolean)
    .join(" · ");
  const hasClient = !!clientId || (isEdit && !!clientName.trim());
  const clientSummary = hasClient
    ? [clientName, maskPhone(clientPhone), createViaLink && "pedido por link"]
        .filter(Boolean)
        .join(" · ")
    : "O cliente preenche pelo link";
  const deliverySummary = [
    deliveryType === "motoboy" ? "Motoboy" : "Transportadora",
    brl(totals.deliveryFee),
    !createViaLink && addressText,
  ]
    .filter(Boolean)
    .join(" · ");
  const paySummary = createViaLink
    ? "O cliente escolhe no link"
    : paymentMethod === "cartao"
      ? `Cartão · ${installments}x`
      : paymentMethod === "dinheiro"
        ? "Dinheiro"
        : "Pix";
  const saveLabel = saving
    ? "Salvando..."
    : isEdit
      ? "Salvar alterações"
      : createViaLink
        ? "Criar link do pedido"
        : markPaid
          ? `Salvar como pago · ${brl(totals.total)}`
          : `Salvar pedido · ${brl(totals.total)}`;
  const field =
    "h-[46px] rounded-[10px] border-border bg-[#12161b] text-sm text-foreground shadow-none";
  const label = "text-[13px] font-bold text-muted-foreground";
  const selectItem =
    "rounded-lg text-sm text-muted-foreground focus:bg-secondary focus:text-foreground";

  return (
    <Dialog
      open={open}
      modal={false}
      onOpenChange={(o) => {
        if (quickEdit || newClient) return;
        if (!o) close();
      }}
    >
      <DialogContent
        onEscapeKeyDown={(e) => {
          if (quickEdit || newClient) e.preventDefault();
        }}
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="admin-shell-content bottom-0 left-0 right-0 top-0 block h-[100dvh] max-h-none w-auto max-w-none translate-x-0 translate-y-0 overflow-y-auto overscroll-contain rounded-none border-0 bg-background p-0 text-foreground shadow-none custom-scrollbar data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:w-auto sm:rounded-none sm:p-0 md:left-[92px] [&>button:last-child]:hidden"
      >
        <ClientEditDialog
          open={!!quickEdit}
          onOpenChange={(o) => {
            if (!o) setQuickEdit(null);
          }}
          client={quickEdit}
          onSaved={(c) => {
            if (c?.id && c.id === clientId) fillFromClient(c);
          }}
        />
        <ClientEditDialog
          open={newClient}
          onOpenChange={setNewClient}
          client={null}
          onSaved={(c) => {
            if (c?.id) {
              fillFromClient(c);
              setQ("");
            }
          }}
        />
        <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-5 sm:px-8 sm:pt-8">
          <DialogHeader className="mb-5 flex-row items-center gap-3 space-y-0 text-left">
            <DialogTitle className="min-w-0 flex-1 truncate text-2xl font-extrabold leading-8 tracking-tight text-foreground">
              {isEdit ? "Editar pedido" : "Novo pedido"}
            </DialogTitle>
            {paidBefore > 0 && (
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                  initial?.paymentReceived
                    ? "bg-success/15 text-success"
                    : "bg-amber-500/15 text-amber-500"
                }`}
              >
                {initial?.paymentReceived ? "Pago" : "Pago em parte"}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={close}
              className="h-11 shrink-0 rounded-[10px] border-border bg-transparent px-4 font-bold"
            >
              Cancelar
            </Button>
          </DialogHeader>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_370px]">
            <aside className="min-w-0 rounded-xl border border-border bg-card lg:sticky lg:top-8 lg:order-2">
              <button
                type="button"
                aria-expanded={summaryOpen}
                onClick={() => setSummaryOpen(!summaryOpen)}
                className="flex w-full items-center gap-2 px-4 py-3.5 text-left text-sm font-bold text-foreground lg:hidden"
              >
                <span className="min-w-0 flex-1 truncate">
                  {summaryOpen ? "Ocultar resumo" : "Ver resumo"} · {itemsText}
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform",
                    summaryOpen && "rotate-180",
                  )}
                />
                <span className="num text-base font-extrabold">{brl(totals.total)}</span>
              </button>
              <div
                className={cn(
                  "space-y-4 p-4 sm:p-5 lg:block",
                  summaryOpen ? "border-t border-border lg:border-t-0" : "hidden",
                )}
              >
                <div className="flex items-center gap-2">
                  <h3 className="flex-1 text-base font-extrabold text-foreground">Resumo</h3>
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setItems([])}
                      className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Limpar tudo
                    </button>
                  )}
                </div>
                {items.length === 0 ? (
                  <p className="rounded-[10px] bg-secondary py-6 text-center text-[13px] text-muted-foreground">
                    Adicione produtos ao pedido.
                  </p>
                ) : (
                  <ul className="max-h-72 divide-y divide-[#222931] overflow-y-auto custom-scrollbar">
                    {items.map((it) => {
                      const prod = products.find((x) => x.id === it.productId);
                      const qtyBtn =
                        "grid h-7 w-7 place-items-center rounded-lg bg-secondary text-[#6db5f7] transition hover:bg-accent";
                      return (
                        <li key={it._key} className="flex items-start gap-3 py-2.5 first:pt-0">
                          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white">
                            {prod?.image ? (
                              <img
                                src={prod.image}
                                alt=""
                                className="h-full w-full object-contain p-0.5"
                              />
                            ) : null}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold leading-snug">{it.name}</span>
                            <span className="num mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <button
                                type="button"
                                aria-label={it.quantity > 1 ? "Diminuir" : "Remover"}
                                onClick={() =>
                                  it.quantity > 1
                                    ? patch(it._key, { quantity: it.quantity - 1 })
                                    : removeItem(it._key)
                                }
                                className={qtyBtn}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-sm font-bold text-foreground">
                                {it.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Aumentar"
                                onClick={() => patch(it._key, { quantity: it.quantity + 1 })}
                                className={qtyBtn}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                              <span className="ml-1">× {brl(it.price)}</span>
                            </span>
                          </span>
                          <span className="num text-sm font-bold">{brl(computeLineTotal(it))}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {!isEdit && (
                  <div className="space-y-2">
                    {coupon ? (
                      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-secondary px-3 py-2.5">
                        <span className="text-[13px] font-bold text-[#6db5f7]">
                          {coupon.code} aplicado
                        </span>
                        <button
                          type="button"
                          aria-label="Remover cupom"
                          onClick={() => setCoupon(null)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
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
                          className={cn(field, "min-w-0 flex-1")}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={applyCouponCode}
                          disabled={couponLoading || !couponInput.trim()}
                          className="h-[46px] rounded-[10px] border-border bg-transparent px-4 font-bold"
                        >
                          {couponLoading ? "..." : "Aplicar"}
                        </Button>
                      </div>
                    )}
                    {couponError && (
                      <p className="text-xs font-medium text-destructive">{couponError}</p>
                    )}
                  </div>
                )}

                {!coupon &&
                  (dt === "none" ? (
                    <button
                      type="button"
                      onClick={() => setDt("amount")}
                      className="text-[13px] font-bold text-[#6db5f7] hover:underline"
                    >
                      + Desconto manual
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
                        <SelectTrigger aria-label="Tipo de desconto" className={field}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none" className={selectItem}>
                            Sem desconto
                          </SelectItem>
                          <SelectItem value="amount" className={selectItem}>
                            Valor fixo (R$)
                          </SelectItem>
                          <SelectItem value="percent" className={selectItem}>
                            Percentual (%)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        value={dv || ""}
                        onChange={(e) => setDv(Number(e.target.value))}
                        placeholder={dt === "percent" ? "%" : "R$"}
                        aria-label="Valor do desconto"
                        className={field}
                      />
                    </div>
                  ))}

                <div className="space-y-2 rounded-[10px] bg-[#12161b] p-4 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="num font-semibold text-foreground">
                      {brl(totals.subtotal + promoSavings(items))}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Frete ({deliveryType === "motoboy" ? "Motoboy" : "Transportadora"})</span>
                    <span className="num font-semibold text-foreground">
                      {coupon?.type === "free_shipping"
                        ? "Grátis (cupom)"
                        : brl(totals.deliveryFee)}
                    </span>
                  </div>
                  {promoSavings(items) + totals.discountAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Desconto</span>
                      <span className="num font-semibold text-success">
                        −{brl(promoSavings(items) + totals.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between border-t border-border pt-3">
                    <span className="font-bold">Total</span>
                    <span className="num text-2xl font-extrabold text-foreground">
                      {brl(totals.total)}
                    </span>
                  </div>
                  {paidBefore > 0 && (
                    <div className="space-y-2 border-t border-border pt-3">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Já pago{paidHow ? ` (${paidHow})` : ""}</span>
                        <span className="num font-semibold text-foreground">{brl(paidBefore)}</span>
                      </div>
                      {totals.total - paidBefore > 0.009 ? (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Falta pagar</span>
                          <span className="num font-extrabold text-amber-500">
                            {brl(totals.total - paidBefore)}
                          </span>
                        </div>
                      ) : paidBefore - totals.total > 0.009 ? (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Sobra para devolver</span>
                          <span className="num font-extrabold text-success">
                            {brl(paidBefore - totals.total)}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
                {isEdit && currentStep !== 3 && (
                  <Button
                    type="button"
                    onClick={submit}
                    disabled={saving}
                    className="h-[46px] w-full rounded-[10px] text-sm font-extrabold"
                  >
                    {saveLabel}
                  </Button>
                )}
              </div>
            </aside>

            <div className="min-w-0 space-y-3 lg:order-1">
              <StepBlock
                n={1}
                title="Produtos"
                state={stepState(0)}
                summary={[itemsText, ...items.map((it) => `${it.quantity}x ${it.name}`)].join(
                  " · ",
                )}
                onEdit={() => setCurrentStep(0)}
              >
                <ProductRowList
                  products={products}
                  counts={items.reduce<Record<string, number>>((acc, it) => {
                    if (it.productId) acc[it.productId] = (acc[it.productId] ?? 0) + it.quantity;
                    return acc;
                  }, {})}
                  onPick={addProduct}
                />
                {nextBtn("Ir para cliente")}
              </StepBlock>

              <StepBlock
                n={2}
                title="Cliente"
                state={stepState(1)}
                summary={clientSummary}
                hint="Escolha os produtos para continuar"
                onEdit={() => setCurrentStep(1)}
              >
                {!isEdit && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-border px-3.5 py-3">
                    <Link className="h-[18px] w-[18px] shrink-0 text-[#6db5f7]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">
                        Pedido por link
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {createViaLink && clientId
                          ? `O link vai pré-preenchido com os dados de ${clientName}. O cliente pode corrigir.`
                          : "O cliente preenche nome, WhatsApp e endereço. Escolher um cliente abaixo é opcional."}
                      </span>
                    </span>
                    <Switch checked={createViaLink} onCheckedChange={setCreateViaLink} />
                  </label>
                )}
                {hasClient ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-[10px] bg-secondary p-3.5">
                    <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7]">
                      {initials(clientName)}
                    </span>
                    <div className="min-w-0 flex-1 basis-40">
                      <div className="break-words text-[15px] font-bold text-foreground">
                        {clientName}
                      </div>
                      <div className="num text-[13px] text-muted-foreground">
                        {[maskPhone(clientPhone), cpf && `CPF ${cpf}`].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <div className="flex w-full gap-2 sm:w-auto">
                      {clientId && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            const c = clients.find((x) => x.id === clientId);
                            if (c) setQuickEdit(c);
                          }}
                          className="h-10 flex-1 rounded-[10px] border-border bg-transparent px-3.5 font-bold sm:flex-none"
                        >
                          Editar
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={clearSelectedClient}
                        className="h-10 flex-1 rounded-[10px] border-border bg-transparent px-3.5 font-bold sm:flex-none"
                      >
                        Trocar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Buscar cliente por nome ou WhatsApp"
                        onChange={(e) => setQ(e.target.value)}
                        value={q}
                        className="h-[46px] rounded-full border-border bg-[#12161b] pl-11 text-sm text-foreground shadow-none"
                      />
                      {q.trim().length > 0 && (
                        <ClientSearchResults
                          clients={clients}
                          q={q}
                          onPick={(c) => {
                            pickClient(c.id);
                            setQ("");
                          }}
                          onEdit={(c) => setQuickEdit(c)}
                        />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewClient(true)}
                      className="inline-flex items-center gap-2 text-sm font-bold text-[#6db5f7] hover:underline"
                    >
                      <UserPlus className="h-4 w-4" /> Cadastrar novo cliente
                    </button>
                  </>
                )}
                {nextBtn("Ir para entrega")}
              </StepBlock>

              <StepBlock
                n={3}
                title="Entrega"
                state={stepState(2)}
                summary={deliverySummary}
                hint="Escolha o cliente para continuar"
                onEdit={() => setCurrentStep(2)}
              >
                {!createViaLink && (
                  <Fold
                    title="Endereço de entrega"
                    hint={
                      addressText ||
                      "Normalmente o cliente preenche pelo link · toque para preencher"
                    }
                    solid
                  >
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label className={label}>CEP</Label>
                          <Input
                            value={cep}
                            onChange={(e) => {
                              const masked = maskCEP(e.target.value);
                              setCep(masked);
                              if (digitsOnly(masked).length === 8) {
                                // Auto-fetch CEP
                                fetch(`https://viacep.com.br/ws/${digitsOnly(masked)}/json/`)
                                  .then((r) => r.json())
                                  .then((j) => {
                                    if (j.erro) return;
                                    setStreet(j.logradouro || "");
                                    setNeighborhood(j.bairro || "");
                                    setCity(j.localidade || "");
                                    setState(j.uf || "");
                                  })
                                  .catch(console.error);
                              }
                            }}
                            placeholder="00000-000"
                            className={field}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className={label}>Rua</Label>
                          <Input
                            value={street}
                            onChange={(e) => setStreet(e.target.value)}
                            placeholder="Logradouro"
                            className={field}
                          />
                        </div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                          <Label className={label}>Número</Label>
                          <Input
                            value={number}
                            onChange={(e) => setNumber(e.target.value)}
                            placeholder="123"
                            className={field}
                          />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label className={label}>Bairro</Label>
                          <Input
                            value={neighborhood}
                            onChange={(e) => setNeighborhood(e.target.value)}
                            placeholder="Bairro"
                            className={field}
                          />
                        </div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label className={label}>Complemento (opcional)</Label>
                          <Input
                            value={complement}
                            onChange={(e) => setComplement(e.target.value)}
                            placeholder="Apto, bloco..."
                            className={field}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className={label}>Ponto de referência (opcional)</Label>
                          <Input
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            placeholder="Próximo à praça, portão azul..."
                            className={field}
                          />
                        </div>
                      </div>
                    </div>
                  </Fold>
                )}

                <div role="radiogroup" aria-label="Forma de entrega" className="space-y-2">
                  <ChoiceRow
                    on={deliveryType === "motoboy"}
                    icon={<Bike className="h-5 w-5" />}
                    title="Motoboy"
                    text="Entrega no mesmo dia"
                    price={deliveryType === "motoboy" ? brl(deliveryFee) : undefined}
                    onClick={() => setDeliveryType("motoboy")}
                  />
                  <ChoiceRow
                    on={deliveryType === "standard"}
                    icon={<Truck className="h-5 w-5" />}
                    title="Transportadora"
                    text="Prazo conforme região"
                    price={deliveryType === "standard" ? brl(deliveryFee) : undefined}
                    onClick={() => setDeliveryType("standard")}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className={label}>
                      {deliveryType === "motoboy"
                        ? "Taxa de entrega (motoboy)"
                        : "Taxa de envio (transportadora)"}
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        value={deliveryFee || ""}
                        onChange={(e) => setDeliveryFee(Number(e.target.value))}
                        placeholder="R$ 0,00"
                        className={cn(field, "min-w-0 flex-1")}
                      />
                      {deliveryType === "motoboy" && (
                        <Button
                          type="button"
                          variant="outline"
                          className="h-[46px] gap-2 rounded-[10px] border-border bg-transparent px-3.5 font-bold"
                          onClick={() => {
                            // Mesma regra do checkout: taxa do bairro na cidade, senão a taxa geral da cidade.
                            if (!city.trim()) return toast.error("Preencha a cidade para calcular");
                            const rule = findMotoboyRule(deliveryRules, city, neighborhood);
                            if (!rule)
                              return toast.info(
                                `Motoboy não atende este endereço: sem taxa cadastrada para ${city}.`,
                              );
                            setDeliveryFee(rule.fee);
                            toast.success(`Taxa calculada: ${brl(rule.fee)}`);
                          }}
                        >
                          <MapPin className="h-4 w-4" /> Calcular
                        </Button>
                      )}
                    </div>
                  </div>
                  {deliveryType === "standard" && (
                    <div className="space-y-2">
                      <Label className={label}>Código de rastreio (opcional)</Label>
                      <Input
                        value={trackingCode}
                        onChange={(e) => setTrackingCode(e.target.value.toUpperCase())}
                        placeholder="Ex.: BR123456789"
                        className={field}
                      />
                    </div>
                  )}
                </div>

                <Fold
                  title="Mais opções"
                  hint={`Observações, status e data · ${orderStatusLabel(status)}${notes.trim() ? " · com observação" : ""}`}
                  icon={LayoutList}
                  solid
                >
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className={label}>Observações do pedido</Label>
                      <Textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Adicione observações importantes sobre o pedido ou entrega..."
                        className="h-24 resize-none rounded-[10px] border-border bg-[#12161b] text-foreground"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label className={label}>Status do pedido</Label>
                        <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                          <SelectTrigger className={field}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((s) => (
                              <SelectItem key={s} value={s} className={selectItem}>
                                {orderStatusLabel(s)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className={label}>Data do pedido</Label>
                        <Input
                          type="datetime-local"
                          value={orderDate}
                          onChange={(e) => setOrderDate(e.target.value)}
                          className={field}
                        />
                      </div>
                    </div>
                  </div>
                </Fold>
                {nextBtn("Ir para pagamento")}
              </StepBlock>

              <StepBlock
                n={4}
                title="Pagamento"
                state={stepState(3)}
                summary={paySummary}
                hint="Escolha a entrega para continuar"
                onEdit={() => setCurrentStep(3)}
              >
                {deliveryType === "motoboy" && (createViaLink || initial?.origin === "link") && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-border px-3.5 py-3">
                    <Banknote className="h-5 w-5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">
                        Pagar na entrega
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Libera essa opção no link do cliente
                      </span>
                    </span>
                    <Switch checked={payOnDelivery} onCheckedChange={setPayOnDelivery} />
                  </label>
                )}
                {createViaLink ? (
                  <p className="rounded-[10px] bg-secondary px-3.5 py-3 text-[13px] text-muted-foreground">
                    O cliente escolhe a forma de pagamento ao abrir o link.
                  </p>
                ) : (
                  <>
                    <div role="radiogroup" aria-label="Forma de pagamento" className="space-y-2">
                      <ChoiceRow
                        on={paymentMethod === "pix"}
                        icon={<PixMark className="h-5 w-5" />}
                        title="Pix"
                        text="Aprovação imediata"
                        onClick={() => setPaymentMethod("pix")}
                      />
                      <ChoiceRow
                        on={paymentMethod === "cartao"}
                        icon={<CreditCard className="h-5 w-5" />}
                        title="Cartão de crédito"
                        text="Até 12x"
                        onClick={() => setPaymentMethod("cartao")}
                      />
                    </div>
                    {paymentMethod === "cartao" && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => {
                          const charge = calculateCreditCharge(
                            totals.total,
                            count,
                            appSettings as unknown as Record<string, unknown>,
                          ).charge;
                          const on = installments === count;
                          return (
                            <button
                              key={count}
                              type="button"
                              aria-pressed={on}
                              onClick={() => setInstallments(count)}
                              className={cn(
                                "num rounded-[10px] border px-2 py-2.5 text-center text-[13px] font-bold transition",
                                on
                                  ? "border-primary bg-[#12273b] text-foreground"
                                  : "border-border text-foreground hover:bg-accent",
                              )}
                            >
                              {count}x de {brl(charge / count)}
                              <span className="block text-[11px] font-medium text-muted-foreground">
                                Cobrar {brl(charge)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {!isEdit && (
                      <label
                        className={cn(
                          "flex w-fit cursor-pointer select-none items-center gap-2 text-[13px] font-bold transition",
                          markPaid ? "text-success" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={markPaid}
                          onChange={(e) => setMarkPaid(e.target.checked)}
                          className="h-[18px] w-[18px] cursor-pointer rounded-[5px] accent-emerald-500"
                        />
                        Pago
                      </label>
                    )}
                  </>
                )}
                <Button
                  type="button"
                  onClick={submit}
                  disabled={saving}
                  className="h-[46px] w-full rounded-[10px] text-sm font-extrabold"
                >
                  {saveLabel}
                </Button>
              </StepBlock>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
