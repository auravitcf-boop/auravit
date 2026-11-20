import { orderDisplayName, orderCode } from "@/utils/format";
import { Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowLeft,
  Check,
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
  ChevronDown,
  MoreHorizontal,
  Store,
} from "lucide-react";
import { pickupText } from "@/utils/tracking";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import { computeLineTotal, ORDER_STATUS_LABEL, promoSavings } from "@/types";
import { brl, formatDate, waLink } from "@/utils/format";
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
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-[20px] border p-4",
        paid ? "border-success/40 bg-success/10" : "border-border/60 bg-muted/40",
      )}
    >
      <span
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-full",
          paid ? "bg-success text-background" : "bg-muted text-muted-foreground",
        )}
      >
        <Check className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">Pedido já pago</span>
        <span className="block text-xs text-muted-foreground">O entregador não verá o valor nem a cobrança</span>
      </span>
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

function Card({
  title,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  icon: typeof User;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("glass-surface rounded-[22px] p-5", className)}>
      <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-foreground">
        <Icon className="h-4 w-4 text-primary" /> {title}
      </h3>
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

export function OrderDetailView({
  order,
  orders,
  settings,
  onEdit,
  onDelete,
  loading = false,
}: {
  order: Order | null;
  loading?: boolean;
  orders: Order[];
  settings: unknown;
  onEdit: (o: Order) => void;
  onDelete: (o: Order) => void;
}) {
  const [delivererName, setDelivererName] = useState<string | null>(null);
  const [dCard, setDCard] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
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

  const list = (
    <aside className="glass-surface hidden max-h-[calc(100vh-9rem)] flex-col overflow-hidden rounded-[24px] lg:flex">
      <div className="border-b border-border/60 px-5 py-4">
        <p className="text-sm font-bold text-foreground">Pedidos</p>
        <p className="text-[11px] text-muted-foreground">{orders.length} no total</p>
      </div>
      <ul className="custom-scrollbar flex-1 space-y-1 overflow-y-auto p-2">
        {orders.map((o) => {
          const active = o.id === order?.id;
          return (
            <li key={o.id}>
              <Link
                to="/admin/pedidos/$orderId"
                params={{ orderId: o.id }}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3 py-2.5 transition",
                  active ? "bg-primary text-primary-foreground" : "hover:bg-secondary/60",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                    active ? "bg-primary-foreground/20" : "bg-secondary text-foreground",
                  )}
                >
                  {initials(o.clientName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-[13px] font-semibold", active ? "" : "text-foreground")}>
                    {orderDisplayName(o)}
                  </span>
                  <span
                    className={cn("block text-[11px]", active ? "text-primary-foreground/75" : "text-muted-foreground")}
                  >
                    {orderCode(o)} · {formatDate(o.createdAt)}
                  </span>
                </span>
                <span className="text-right">
                  <span className={cn("num block text-[12px] font-bold", active ? "" : "text-foreground")}>
                    {brl(o.total)}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 text-[10px]",
                      active ? "text-primary-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[o.status])} />{" "}
                    {ORDER_STATUS_LABEL[o.status]}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </aside>
  );

  if (!order) {
    return (
      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        {list}
        <div className="glass-surface flex min-h-64 flex-col items-center justify-center gap-3 rounded-[24px] p-8 text-center">
          {loading ? (
            <p className="text-sm text-muted-foreground">Carregando pedido…</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Pedido não encontrado.</p>
              <Link to="/admin/pedidos" className="text-sm font-semibold text-primary">
                Voltar para pedidos
              </Link>
            </>
          )}
        </div>
      </div>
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

  const backLink = (
    <Link
      to="/admin/pedidos"
      className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> Voltar para pedidos
    </Link>
  );

  const header = (
    <section className="brand-gradient relative overflow-hidden rounded-[24px] p-5 text-primary-foreground sm:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-30 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:14px_14px]"
      />
      <div className="relative flex flex-wrap items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary-foreground/90 font-display text-lg font-bold text-primary">
          {initials(o.clientName)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold sm:text-2xl">{orderDisplayName(o)}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-primary-foreground/85">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(orderCode(o));
                toast.success("Código copiado");
              }}
              className="inline-flex items-center gap-1 font-bold text-primary-foreground"
            >
              {orderCode(o)} <Copy className="h-3 w-3" />
            </button>
            <span>{dateLabel}</span>
            <span>
              {payLabel}
              {o.paymentReceived ? " · pago" : ""}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className="num font-display text-2xl font-extrabold">{brl(o.total)}</span>
          <div className="rounded-full bg-background/95 shadow-sm">
            <OrderStatusPicker
              orderId={o.id}
              status={o.status}
              trackingCode={o.trackingCode}
              orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
            />
          </div>
        </div>
      </div>
    </section>
  );

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={waLink(o.clientPhone) ?? undefined}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        <MessageCircle className="h-4 w-4" /> WhatsApp
      </a>
      <Button variant="outline" onClick={() => onEdit(o)} className="gap-2 rounded-xl">
        <Pencil className="h-4 w-4" /> Editar
      </Button>
      <Button variant="outline" disabled={!o.secureToken} onClick={() => void copyLink()} className="gap-2 rounded-xl">
        <LinkIcon className="h-4 w-4" /> Copiar link
      </Button>
      {canShowPix && (
        <Button variant="outline" onClick={openPix} className="gap-2 rounded-xl">
          <QrCode className="h-4 w-4" /> QR Pix
        </Button>
      )}
      <div className="relative ml-auto">
        <Button
          variant="ghost"
          aria-label="Mais ações"
          onClick={() => setMoreOpen(!moreOpen)}
          className="rounded-xl px-3"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
        {moreOpen && (
          <div className="absolute right-0 top-11 z-30 min-w-44 rounded-xl border border-border bg-popover p-1 shadow-xl">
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
  );

  const stepper =
    o.status !== "cancelled" ? (
      <section className="glass-surface rounded-[22px] p-5">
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
          <li
            key={it.id ?? i}
            className="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/30 p-3 text-sm"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
              <Package className="h-4 w-4" />
            </span>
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
      <dl className="mt-4 space-y-2 rounded-2xl bg-muted/30 p-4 text-sm">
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
        <div className="flex justify-between border-t border-border/60 pt-3 text-base font-bold">
          <dt className="text-foreground">Total do pedido</dt>
          <dd className="num font-display text-lg text-primary">{brl(o.total)}</dd>
        </div>
      </dl>
    </>
  );

  const payment = (
    <div className="space-y-3">
      {credit?.isValid && (
        <div className="glass-surface flex justify-between gap-3 rounded-[20px] px-4 py-3 text-sm">
          <span className="text-muted-foreground">Valor a cobrar</span>
          <span className="num text-right text-foreground">
            {brl(credit.charge)}
            {(o.installments ?? 1) > 1 ? ` (${o.installments}x de ${brl(credit.perInstallment)})` : ""}
          </span>
        </div>
      )}
      <PaidToggle orderId={o.id} paid={!!o.paymentReceived} />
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

  const deliveryRows = (
    <div className="space-y-3">
      <Row icon={Truck}>{deliveryLabel}</Row>
      <Row icon={MapPin}>
        {addressLine || cityLine ? (
          <>
            {addressLine && (
              <div>
                {addressLine}
                {o.deliveryComplement ? ` · ${o.deliveryComplement}` : ""}
              </div>
            )}
            {cityLine && <div className="text-muted-foreground">{cityLine}</div>}
            {o.deliveryCep && <div className="text-muted-foreground">CEP {o.deliveryCep}</div>}
            {o.deliveryReference && <div className="text-muted-foreground">Ref.: {o.deliveryReference}</div>}
          </>
        ) : (
          "Endereço não informado"
        )}
      </Row>
      {o.pickupPoint && (
        <Row icon={Store}>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Retirada no ponto
          </div>
          <div className="font-semibold">{o.pickupPoint.nome}</div>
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
        </Row>
      )}
    </div>
  );

  const productsCard = (
    <section className="glass-surface rounded-[22px] p-5">
      <h3 className="mb-3 font-display text-base font-bold text-foreground">Produtos do pedido</h3>
      {productsList}
    </section>
  );

  const D_CARDS = [
    {
      key: "produtos",
      icon: Package,
      label: "Produtos",
      value: `${o.items.reduce((n, it) => n + it.quantity, 0)} item(s) · ${brl(o.subtotal)}`,
    },
    {
      key: "pagamento",
      icon: CreditCard,
      label: "Pagamento",
      value: `${payLabel}${o.paymentReceived ? " · pago" : " · a receber"}`,
    },
    { key: "entrega", icon: Truck, label: "Entrega", value: deliveryLabel },
    { key: "cliente", icon: User, label: "Cliente", value: o.clientPhone || "—" },
  ] as const;

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
      {list}

      <div className="mx-auto w-full max-w-3xl space-y-4 pb-24">
        {backLink}

        {header}
        {actions}

        <>
          {nextStatus && (
            <section className="glass-surface flex flex-wrap items-center gap-4 rounded-[22px] border border-primary/40 p-5">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Próximo passo</p>
                <p className="font-display text-lg font-bold text-foreground">
                  {ORDER_STATUS_LABEL[nextStatus as keyof typeof ORDER_STATUS_LABEL]}
                </p>
              </div>
              <Button
                className="h-11 rounded-xl px-5"
                disabled={setStatus.isPending}
                onClick={() => {
                  if (nextStatus === "dispatched") {
                    setAskTracking(true);
                    return;
                  }
                  setStatus.mutate(
                    { id: o.id, status: nextStatus as Order["status"] },
                    {
                      onSuccess: () =>
                        toast.success(`Status: ${ORDER_STATUS_LABEL[nextStatus as keyof typeof ORDER_STATUS_LABEL]}`),
                      onError: () => toast.error("Não foi possível mudar o status"),
                    },
                  );
                }}
              >
                Marcar como {ORDER_STATUS_LABEL[nextStatus as keyof typeof ORDER_STATUS_LABEL].toLowerCase()}
              </Button>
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
            </section>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {D_CARDS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setDCard(dCard === c.key ? null : c.key)}
                className={cn(
                  "glass-surface flex items-center gap-3 rounded-[20px] border p-4 text-left transition-all",
                  dCard === c.key ? "border-primary" : "border-transparent",
                )}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                  <c.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">{c.label}</span>
                  <span className="block truncate text-sm font-semibold text-foreground">{c.value}</span>
                </span>
                <ChevronDown
                  className={cn("h-4 w-4 text-muted-foreground transition-transform", dCard === c.key && "rotate-180")}
                />
              </button>
            ))}
          </div>
          {dCard === "produtos" && productsCard}
          {dCard === "pagamento" && payment}
          {dCard === "entrega" && (
            <Card title="Entrega" icon={Truck}>
              {deliveryRows}
            </Card>
          )}
          {dCard === "cliente" && (
            <Card title="Cliente" icon={User}>
              {clientRows}
            </Card>
          )}
          {stepper}
        </>
      </div>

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
    </div>
  );
}
