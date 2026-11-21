import { orderDisplayName, orderCode } from "@/utils/format";
import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Check,
  Copy,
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
  X,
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
  loading = false,
}: {
  order: Order | null;
  loading?: boolean;
  settings: unknown;
  onEdit: (o: Order) => void;
  onDelete: (o: Order) => void;
  onClose: () => void;
}) {
  const [delivererName, setDelivererName] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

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

  const header = (
    <div className="border-b border-border/60 px-5 pb-4 pt-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold text-foreground">{orderDisplayName(o)}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(orderCode(o));
                toast.success("Código copiado");
              }}
              className="inline-flex items-center gap-1 font-bold text-foreground/80 hover:text-foreground"
            >
              {orderCode(o)} <Copy className="h-3 w-3" />
            </button>
            <span>{dateLabel}</span>
          </div>
        </div>
        {closeBtn}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <OrderStatusPicker
          orderId={o.id}
          status={o.status}
          trackingCode={o.trackingCode}
          orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
        />
        <span className="num font-display text-2xl font-extrabold text-foreground">{brl(o.total)}</span>
      </div>
    </div>
  );

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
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

  // Barra de etapas (layout A, escolhido em 21/11/2026): tocar na próxima etapa avança o pedido.
  const stepper =
    o.status !== "cancelled" ? (
      <div className="pt-4">
        <ol className="grid grid-cols-4 gap-1.5">
          {flow.map((s, i) => {
            const done = stepIndex >= i;
            const isNext = s === nextStatus;
            const h = historyFor(s);
            const label = ORDER_STATUS_LABEL[s as keyof typeof ORDER_STATUS_LABEL];
            return (
              <li key={s} className="min-w-0">
                <button
                  type="button"
                  disabled={!isNext || setStatus.isPending}
                  onClick={() => advance()}
                  title={isNext ? `Marcar como ${label.toLowerCase()}` : h ? formatDate(h.createdAt) : label}
                  className={cn(
                    "flex w-full min-w-0 flex-col items-center gap-0.5 rounded-xl px-1.5 py-2 text-center transition",
                    stepIndex === i
                      ? "bg-primary text-primary-foreground"
                      : done
                        ? "bg-primary/20 text-foreground"
                        : isNext
                          ? "border border-dashed border-primary/60 text-primary hover:bg-primary/10"
                          : "bg-secondary/40 text-muted-foreground",
                    !isNext && "cursor-default",
                  )}
                >
                  <span className="flex max-w-full items-center gap-1 truncate text-[11px] font-bold leading-tight">
                    {done && <Check className="h-3 w-3 shrink-0" />}
                    <span className="truncate">{label}</span>
                  </span>
                  <span className={cn("num text-[10px]", stepIndex === i ? "opacity-85" : "text-muted-foreground")}>
                    {isNext
                      ? "tocar p/ avançar"
                      : h
                        ? new Date(h.createdAt).toLocaleDateString("pt-BR").slice(0, 5)
                        : "—"}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    ) : null;

  const productsList = (
    <>
      <ul className="space-y-2">
        {o.items.map((it, i) => (
          <li key={it.id ?? i} className="flex items-baseline gap-3 text-sm">
            <span className="min-w-0 flex-1 text-foreground">
              <span className="num font-bold">{it.quantity}×</span>{" "}
              {it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")}
              <span className="text-muted-foreground"> ({it.variant === "unit" ? "ampola" : "caixa"})</span>
            </span>
            <span className="num shrink-0 font-semibold text-foreground">{brl(computeLineTotal(it))}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1.5 border-t border-border/60 pt-3 text-sm">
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
        <div className="flex justify-between pt-1 text-base font-bold">
          <dt className="text-foreground">Total</dt>
          <dd className="num text-foreground">{brl(o.total)}</dd>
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

  const wa = waLink(o.clientPhone);
  const clientRows = (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-sm text-foreground">
        <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="num min-w-0 flex-1 truncate">{o.clientPhone || "—"}</span>
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-success/15 px-3 text-xs font-bold text-success hover:bg-success/25"
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        )}
      </div>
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
      <div className="custom-scrollbar flex-1 overflow-y-auto px-5">
        {stepper}
        <div className="py-4">{actions}</div>
        <Section title="Cliente">{clientRows}</Section>
        <Section title="Itens">{productsList}</Section>
        <Section title="Pagamento">
          <p className="mb-3 text-sm text-foreground">
            {payLabel}
            <span className="text-muted-foreground">{o.paymentReceived ? " · pago" : " · a receber"}</span>
          </p>
          {payment}
        </Section>
        <Section title="Entrega">{deliveryRows}</Section>
        <div className="pb-6" />
      </div>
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
