import { orderDisplayName, orderCode } from "@/utils/format";
import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Banknote,
  Check,
  ChevronDown,
  History,
  Copy,
  CreditCard,
  Link as LinkIcon,
  MapPin,
  Package,
  Pencil,
  Phone,
  Mail,
  QrCode,
  Trash2,
  Truck,
  User,
  FileText,
  MessageCircle,
  MoreHorizontal,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { pickupText } from "@/utils/tracking";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import { computeLineTotal, ORDER_STATUS_LABEL, promoSavings } from "@/types";
import { brl, formatDate, fullDeliveryAddress, maskPhone, waLink } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { buildOrderLink } from "@/lib/public-url";
import { Button } from "@/components/ui/button";
import { OrderStatusPicker, TrackingCodeDialog } from "../OrderStatusPicker";
import { Switch } from "@/components/ui/switch";
import { useOrderMutations, useOrderOperationMutations } from "@/hooks/useDb";

// O gerador de QR Code só é carregado quando o botão é usado.
const PixQrDialog = lazy(() => import("@/components/routes/PixQrDialog").then((m) => ({ default: m.PixQrDialog })));

function PaidToggle({ orderId, paid }: { orderId: string; paid: boolean }) {
  const { markPayment } = useOrderOperationMutations();
  return (
    <label
      className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-foreground"
      title="Pedido pago: o entregador não verá o valor nem a cobrança"
    >
      <Switch
        checked={paid}
        disabled={markPayment.isPending}
        onCheckedChange={(v) =>
          markPayment.mutate(
            { id: orderId, received: v },
            {
              onSuccess: () => toast.success(v ? "Marcado como pago" : "Marcado como não pago"),
              onError: () => toast.error("Não foi possível salvar"),
            },
          )
        }
      />
      <span className={cn("font-semibold", paid ? "text-success" : "text-muted-foreground")}>
        {paid ? "Pago" : "Marcar como pago"}
      </span>
    </label>
  );
}

export { orderCode } from "@/utils/format";
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

const FLOW = ["waiting_client", "confirmed", "delivering", "delivered"] as const;

/** Transportadora: o pedido é despachado em vez de sair para entrega. */
const FLOW_CARRIER = ["waiting_client", "confirmed", "dispatched", "delivered"] as const;

export const STATUS_DOT: Record<string, string> = {
  pending: "bg-muted-foreground",
  waiting_client: "bg-muted-foreground/70",
  confirmed: "bg-primary/60",
  delivering: "bg-primary-glow",
  delivered: "bg-primary",
  dispatched: "bg-primary",
  cancelled: "bg-destructive",
};

/** Bloco do painel lateral: título pequeno e conteúdo já aberto. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-border/60 py-4 last:border-b-0">
      <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Row({ icon: Icon, children }: { icon: typeof User; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 text-sm text-foreground">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

/**
 * Detalhe do pedido em painel lateral (layout B, escolhido em 21/11/2026).
 * Abre por cima da lista de pedidos; fechar volta para a lista no mesmo lugar.
 */
export function OrderDetailView({
  order,
  settings,
  onEdit,
  onDelete,
  onClose,
  onOpenClient,
  onOpenHistory,
  loading = false,
}: {
  order: Order | null;
  loading?: boolean;
  settings: unknown;
  onEdit: (o: Order) => void;
  onDelete: (o: Order) => void;
  onClose: () => void;
  /** "Ver perfil": abre o perfil do cliente por cima do painel. */
  onOpenClient?: (o: Order) => void;
  onOpenHistory?: (o: Order) => void;
}) {
  const [delivererName, setDelivererName] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  // Subtotal, desconto e frete ficam recolhidos; o total já aparece no topo.
  const [totalsOpen, setTotalsOpen] = useState(false);

  // Esc fecha o painel; a página atrás não rola enquanto ele está aberto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Se uma janela (editar, QR Pix, rastreio) estiver aberta, o Esc fecha só ela.
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  const [askTracking, setAskTracking] = useState(false);
  const { setStatus } = useOrderMutations();
  const [pixOpen, setPixOpen] = useState(false);
  const orderId = order?.id;
  const fallbackDelivererId = order?.delivererId;
  useEffect(() => {
    let cancelled = false;
    setDelivererName(null);
    if (!orderId) return;
    (async () => {
      const { data } = await supabase
        .from("delivery_route_stops")
        .select("created_at, delivery_routes(deliverers(name))")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(1);
      let name =
        (data?.[0] as { delivery_routes?: { deliverers?: { name?: string } | null } | null } | undefined)
          ?.delivery_routes?.deliverers?.name ?? null;
      if (!name && fallbackDelivererId) {
        const { data: d } = await supabase
          .from("deliverers")
          .select("name")
          .eq("id", fallbackDelivererId)
          .maybeSingle();
        name = d?.name ?? null;
      }
      if (!cancelled) setDelivererName(name);
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId, fallbackDelivererId]);

  const closeBtn = (
    <button
      type="button"
      onClick={onClose}
      aria-label="Fechar"
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border/60 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
    >
      <X className="h-4 w-4" />
    </button>
  );

  /** Fundo escuro + painel à direita. */
  const shell = (content: React.ReactNode) => (
    <div className="fixed inset-0 z-[45] flex justify-end" role="presentation">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <aside
        role="complementary"
        aria-label="Detalhes do pedido"
        className="relative flex h-full w-full max-w-[480px] flex-col border-l border-border bg-background shadow-2xl animate-in slide-in-from-right duration-200"
      >
        {content}
      </aside>
    </div>
  );

  if (!order) {
    return shell(
      <div className="flex flex-1 flex-col">
        <div className="flex justify-end p-4">{closeBtn}</div>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <p className="text-sm text-muted-foreground">{loading ? "Carregando pedido…" : "Pedido não encontrado."}</p>
        </div>
      </div>,
    );
  }

  const o = order;
  const historyFor = (s: string) =>
    (o.statusHistory ?? []).filter((h) => h.status === s).sort((a, b) => b.createdAt - a.createdAt)[0];
  const credit =
    o.paymentMethod === "cartao" && settings
      ? calculateCreditCharge(o.total, o.installments ?? 1, settings as Record<string, unknown>)
      : null;
  const addressLine = [o.deliveryStreet, o.deliveryNumber].filter(Boolean).join(", ");
  const cityLine = [o.deliveryNeighborhood, [o.deliveryCity, o.deliveryState].filter(Boolean).join(" - ")]
    .filter(Boolean)
    .join(", ");
  const fullAddress = fullDeliveryAddress(o);

  const copyAddress = async () => {
    if (!fullAddress) return;
    try {
      await navigator.clipboard.writeText(fullAddress);
      toast.success("Endereço copiado");
    } catch {
      toast.error("Falha ao copiar endereço");
    }
  };

  const copyLink = async () => {
    if (!o.secureToken) return;
    try {
      await navigator.clipboard.writeText(buildOrderLink(o.secureToken, o.shortCode));
      toast.success("Link copiado!");
    } catch {
      toast.error("Falha ao copiar link");
    }
  };

  const payLabel =
    o.paymentMethod === "pix"
      ? "Pix"
      : o.paymentMethod === "cartao"
        ? `Cartão ${o.installments ?? 1}x`
        : o.paymentMethod === "dinheiro"
          ? "Dinheiro"
          : "A definir";

  const pix = settings as { pixKey?: string; pixName?: string; pixCity?: string } | null | undefined;
  const canShowPix = o.paymentMethod === "pix" && !o.paymentReceived && o.status !== "cancelled";

  const flow: readonly string[] = o.deliveryType === "standard" ? FLOW_CARRIER : FLOW;
  const stepIndex = flow.indexOf(o.status);
  const nextStatus =
    o.status === "cancelled" || o.status === "delivered"
      ? null
      : stepIndex < 0
        ? "confirmed"
        : (flow[stepIndex + 1] ?? null);
  const dateLabel = new Date(o.createdAt).toLocaleDateString("pt-BR");
  const deliveryLabel =
    (o.deliveryType === "motoboy"
      ? "Motoboy"
      : o.deliveryType
        ? o.pickupPoint
          ? "Transportadora · retirada no ponto"
          : "Transportadora"
        : "A definir") +
    (o.deliveryType === "motoboy" && delivererName ? ` · ${delivererName}` : "") +
    (o.deliveryDate ? ` · ${o.deliveryDate.split("-").reverse().join("/")}` : "");
  const openPix = () => {
    if (!pix?.pixKey || !pix?.pixName || !pix?.pixCity) return toast.error("Cadastre a chave Pix em Configurações");
    setPixOpen(true);
  };

  const iconBtn =
    "grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border/60 bg-secondary/40 text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-40";
  const wa = waLink(o.clientPhone);
  const contact = [o.clientPhone ? maskPhone(o.clientPhone) : null, o.clientEmail || null].filter(Boolean).join(" · ");

  // Detalhe A (22/11/2026): a cliente fica no topo, o pedido logo abaixo.
  const header = (
    <div className="border-b border-border/60 px-5 pb-4 pt-5">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {initials(orderDisplayName(o))}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold text-foreground">{orderDisplayName(o)}</h2>
          <p className="num truncate text-xs text-muted-foreground">
            {contact || "O cliente ainda não preencheu os dados"}
          </p>
        </div>
        {closeBtn}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-full bg-[#25d366] px-4 text-sm font-bold text-[#04210f] transition hover:opacity-90"
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        )}
        {onOpenClient && (o.clientId || o.clientPhone) && (
          <Button variant="outline" onClick={() => onOpenClient(o)} className="h-9 gap-2 rounded-full px-4">
            <User className="h-4 w-4" /> Ver perfil
          </Button>
        )}
        {o.clientCpf && <span className="num ml-auto text-xs text-muted-foreground">CPF {o.clientCpf}</span>}
      </div>
    </div>
  );

  const orderBox = (
    <section className="rounded-[18px] border border-border/60 bg-muted/20 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(orderCode(o));
              toast.success("Código copiado");
            }}
            className="inline-flex items-center gap-1 text-sm font-bold text-foreground/85 hover:text-foreground"
            title="Copiar código"
          >
            {orderCode(o)} <Copy className="h-3 w-3" />
          </button>
          <span>· {dateLabel}</span>
        </div>
        <span className="num shrink-0 font-display text-2xl font-extrabold text-foreground">{brl(o.total)}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <OrderStatusPicker
          orderId={o.id}
          status={o.status}
          trackingCode={o.trackingCode}
          orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(o)}
            className={iconBtn}
            title="Editar pedido"
            aria-label="Editar pedido"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!o.secureToken}
            onClick={() => void copyLink()}
            className={iconBtn}
            title="Copiar link do pedido"
            aria-label="Copiar link do pedido"
          >
            <LinkIcon className="h-4 w-4" />
          </button>
          {canShowPix && (
            <button type="button" onClick={openPix} className={iconBtn} title="QR Pix" aria-label="QR Pix">
              <QrCode className="h-4 w-4" />
            </button>
          )}
          <div className="relative">
            <button type="button" aria-label="Mais ações" onClick={() => setMoreOpen(!moreOpen)} className={iconBtn}>
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {moreOpen && (
              <div className="absolute right-0 top-11 z-30 min-w-44 rounded-xl border border-border bg-popover p-1 shadow-xl">
                {onOpenHistory && <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => {
                  setMoreOpen(false);
                  onOpenHistory(o);
                }}><History className="h-4 w-4" />Histórico do pedido</Button>}
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onDelete(o);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" /> Excluir pedido
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );

  const stepper =
    o.status !== "cancelled" ? (
      <section className="rounded-[18px] border border-border/60 bg-muted/20 p-4">
        <ol className="relative grid grid-cols-4 gap-2">
          {flow.map((s, i) => {
            const done = stepIndex >= i;
            const h = historyFor(s);
            return (
              <li key={s} className="relative flex flex-col items-center text-center">
                {i > 0 && (
                  <span
                    className={cn(
                      "absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2",
                      stepIndex >= i ? "bg-primary" : "bg-border",
                    )}
                  />
                )}
                <span
                  className={cn(
                    "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold",
                    done
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span
                  className={cn(
                    "mt-2 text-[11px] font-semibold leading-tight sm:text-xs",
                    done ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {ORDER_STATUS_LABEL[s as keyof typeof ORDER_STATUS_LABEL]}
                </span>
                <span className="text-[10px] text-muted-foreground">{h ? formatDate(h.createdAt) : "—"}</span>
              </li>
            );
          })}
        </ol>
      </section>
    ) : null;

  const productsList = (
    <>
      <ul className="space-y-2">
        {o.items.map((it, i) => (
          <li key={it.id ?? i} className="flex items-center gap-3 rounded-xl p-1.5 text-sm">
            {it.productImage ? (
              <img
                src={it.productImage}
                alt=""
                loading="lazy"
                className="h-14 w-14 shrink-0 rounded-xl border border-border/50 object-cover"
              />
            ) : (
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
                <Package className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-foreground">
                {it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")}
              </span>
              <span className="text-xs text-muted-foreground">
                {it.variant === "unit" ? "Ampola" : "Caixa"} · {it.quantity}x
              </span>
            </span>
            <span className="num shrink-0 font-bold text-foreground">{brl(computeLineTotal(it))}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setTotalsOpen((v) => !v)}
        aria-expanded={totalsOpen}
        aria-label={totalsOpen ? "Ocultar subtotal, desconto e frete" : "Ver subtotal, desconto e frete"}
        className="mt-3 flex w-full items-center justify-between gap-3 border-t border-border/60 pt-3 text-left"
      >
        <span className="text-base font-bold text-foreground">Total</span>
        <span className="flex flex-col items-end">
          <span className="flex items-center gap-1.5">
            <span className="num font-display text-lg font-extrabold text-primary">{brl(o.total)}</span>
            <ChevronDown
              className={cn("h-4 w-4 text-muted-foreground transition-transform", totalsOpen && "rotate-180")}
            />
          </span>
          <span className="text-xs text-muted-foreground">{totalsOpen ? "Ocultar detalhes" : "Ver detalhes"}</span>
        </span>
      </button>
      {totalsOpen && (
        <dl className="mt-3 space-y-2 px-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="num text-foreground">{brl(o.subtotal + promoSavings(o.items))}</dd>
          </div>
          {promoSavings(o.items) + o.discountAmount > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Desconto</dt>
              <dd className="num text-destructive">−{brl(promoSavings(o.items) + o.discountAmount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Frete</dt>
            <dd className="num text-foreground">{brl(o.deliveryFee)}</dd>
          </div>
        </dl>
      )}
    </>
  );

  const PayIcon =
    o.paymentMethod === "pix"
      ? QrCode
      : o.paymentMethod === "cartao"
        ? CreditCard
        : o.paymentMethod === "dinheiro"
          ? Banknote
          : Wallet;

  const iconCircle =
    "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground";

  const paymentCard = (
    <div className="min-w-0 rounded-[18px] border border-border/60 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <span className={iconCircle}>
          <PayIcon className="h-5 w-5" />
        </span>
        <p className="min-w-0 text-sm">
          <span className="block truncate font-semibold text-foreground">{payLabel}</span>
          <span className={cn("block text-xs font-bold", o.paymentReceived ? "text-success" : "text-muted-foreground")}>
            {o.paymentReceived ? "Pago" : "A receber"}
          </span>
        </p>
      </div>
      {credit?.isValid && (
        <p className="num mt-2 text-xs text-muted-foreground">
          Cobrar {brl(credit.charge)}
          {(o.installments ?? 1) > 1 ? ` (${o.installments}x de ${brl(credit.perInstallment)})` : ""}
        </p>
      )}
      <PaidToggle orderId={o.id} paid={!!o.paymentReceived} />
    </div>
  );

  const deliveryCard = (
    <div className="min-w-0 rounded-[18px] border border-border/60 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <span className={iconCircle}>
          <Truck className="h-5 w-5" />
        </span>
        <p className="min-w-0 truncate text-sm font-semibold text-foreground">{deliveryLabel}</p>
      </div>
    </div>
  );

  const addressCard = (
    <div className="rounded-[18px] border border-border/60 bg-muted/20 p-4">
      <div className="flex items-start gap-3">
        <span className={iconCircle}>
          <MapPin className="h-5 w-5" />
        </span>
        <div className="min-w-0 text-sm">
          {addressLine || cityLine ? (
            <>
              <p className="break-words font-semibold text-foreground">
                {[
                  addressLine ? addressLine + (o.deliveryComplement ? ` · ${o.deliveryComplement}` : "") : null,
                  cityLine || null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {(o.deliveryCep || o.deliveryReference) && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {[
                    o.deliveryCep ? `CEP ${o.deliveryCep}` : null,
                    o.deliveryReference ? `Ref.: ${o.deliveryReference}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">Endereço não informado</p>
          )}
          {fullAddress && (
            <button
              type="button"
              onClick={() => void copyAddress()}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-primary hover:opacity-75"
            >
              <Copy className="h-3 w-3" /> Copiar endereço completo
            </button>
          )}
        </div>
      </div>
      {o.pickupPoint && (
        <div className="mt-3 flex items-start gap-3 border-t border-border/60 pt-3 text-sm">
          <span className={iconCircle}>
            <Store className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Retirada no ponto
            </div>
            <div className="font-semibold text-foreground">{o.pickupPoint.nome}</div>
            <div className="text-muted-foreground">{o.pickupPoint.endereco}</div>
            {o.pickupPoint.cep && <div className="text-muted-foreground">CEP {o.pickupPoint.cep}</div>}
            {o.pickupPoint.horarios && <div className="text-muted-foreground">{o.pickupPoint.horarios}</div>}
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(pickupText(o.pickupPoint!));
                toast.success("Endereço do ponto copiado");
              }}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-primary hover:opacity-75"
            >
              <Copy className="h-3 w-3" /> Copiar endereço do ponto
            </button>
          </div>
        </div>
      )}
    </div>
  );
  const clientRows = (
    <div className="space-y-3">
      <Row icon={User}>{orderDisplayName(o)}</Row>
      <Row icon={Phone}>{o.clientPhone || "—"}</Row>
      {o.clientEmail && <Row icon={Mail}>{o.clientEmail}</Row>}
      {o.clientCpf && <Row icon={FileText}>CPF {o.clientCpf}</Row>}
    </div>
  );

  const nextLabel = nextStatus ? ORDER_STATUS_LABEL[nextStatus as keyof typeof ORDER_STATUS_LABEL] : "";
  const advance = () => {
    if (!nextStatus) return;
    if (nextStatus === "dispatched") {
      setAskTracking(true);
      return;
    }
    setStatus.mutate(
      { id: o.id, status: nextStatus as Order["status"] },
      {
        onSuccess: () => toast.success(`Status: ${nextLabel}`),
        onError: () => toast.error("Não foi possível mudar o status"),
      },
    );
  };

  return shell(
    <>
      {header}
      <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {orderBox}
        <section>
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Produtos</h3>
          <div className="rounded-[18px] border border-border/60 bg-muted/20 p-3">{productsList}</div>
        </section>
        <section>
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Pagamento e entrega
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {paymentCard}
            {deliveryCard}
          </div>
          <div className="mt-3">{addressCard}</div>
        </section>
        <div className="pb-2">{stepper}</div>
      </div>
      {nextStatus && (
        <div className="border-t border-border/60 bg-background px-5 py-4">
          <Button className="h-11 w-full rounded-xl" disabled={setStatus.isPending} onClick={advance}>
            Marcar como {nextLabel.toLowerCase()}
          </Button>
        </div>
      )}
      <TrackingCodeDialog
        open={askTracking}
        onOpenChange={setAskTracking}
        orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
        initialCode={o.trackingCode ?? ""}
        pending={setStatus.isPending}
        onConfirm={(code) =>
          setStatus.mutate(
            { id: o.id, status: "dispatched", trackingCode: code },
            {
              onSuccess: () => {
                setAskTracking(false);
                toast.success(code ? `Transportadora · rastreio ${code}` : "Status: Transportadora");
              },
              onError: () => toast.error("Não foi possível mudar o status"),
            },
          )
        }
      />

      {canShowPix && pixOpen && pix?.pixKey && pix.pixName && pix.pixCity && (
        <Suspense fallback={null}>
          <PixQrDialog
            open={pixOpen}
            onClose={() => setPixOpen(false)}
            amount={o.total}
            clientName={orderDisplayName(o)}
            pixKey={pix.pixKey}
            pixName={pix.pixName}
            pixCity={pix.pixCity}
          />
        </Suspense>
      )}
    </>,
  );
}
