import { orderDisplayName, orderCode } from "@/utils/format";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowLeft,
  Banknote,
  Bike,
  ChevronDown,
  Component,
  History,
  Copy,
  CreditCard,
  Link as LinkIcon,
  MapPin,
  MoreHorizontal,
  Package,
  Pencil,
  QrCode,
  Trash2,
  Truck,
  User,
  MessageCircle,
  Wallet,
} from "lucide-react";
import { pickupText } from "@/utils/tracking";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import { ORDER_STATUS_LABEL, promoSavings } from "@/types";
import { brl, formatDate, fullDeliveryAddress, maskPhone, waLink } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { buildOrderLink } from "@/lib/public-url";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrderStatusPicker, TrackingCodeDialog } from "../OrderStatusPicker";
import { useOrderMutations, useOrderOperationMutations } from "@/hooks/useDb";

// O gerador de QR Code só é carregado quando o botão é usado.
const PixQrDialog = lazy(() => import("@/components/routes/PixQrDialog").then((m) => ({ default: m.PixQrDialog })));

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

/**
 * Detalhe do pedido em painel lateral em cartões, igual à extensão.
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
  // Subtotal, desconto e frete ficam recolhidos; o total já aparece no topo.
  const [totalsOpen, setTotalsOpen] = useState(false);

  // Esc fecha o painel; a página atrás não rola enquanto ele está aberto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Se uma janela (editar, QR Pix, rastreio) estiver aberta, o Esc fecha só ela.
      if (
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"]',
        )
      )
        return;
      onClose();
    };
    // captura: roda antes do menu "⋯" se fechar, para o Esc fechar só o menu
    window.addEventListener("keydown", onKey, true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  const [askTracking, setAskTracking] = useState(false);
  const { setStatus } = useOrderMutations();
  const [pixOpen, setPixOpen] = useState(false);
  const { markPayment } = useOrderOperationMutations();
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
      aria-label="Voltar"
      className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
    </button>
  );

  /** Fundo escuro + painel à direita. */
  const shell = (content: React.ReactNode) => (
    <div className="fixed inset-0 z-[45] m-0 flex justify-end" role="presentation">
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
        <div className="flex p-4 sm:px-5">{closeBtn}</div>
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

  const wa = waLink(o.clientPhone);
  const timeLabel = new Date(o.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const contact = [o.clientPhone ? maskPhone(o.clientPhone) : null, o.deliveryCity || null].filter(Boolean).join(" · ");
  const orderLabel = `Pedido ${orderCode(o)} · ${orderDisplayName(o)}`;
  const actBtn =
    "inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-border bg-transparent px-2 text-[13px] font-bold text-foreground transition hover:bg-secondary disabled:opacity-40";
  const blk = "rounded-xl border border-border bg-card px-4 py-[18px]";
  const blkTitle = "mb-3.5 text-[17px] font-extrabold text-foreground";
  const linkBtn = "shrink-0 text-[13px] font-bold text-[#6db5f7] transition hover:opacity-75 disabled:opacity-50";

  const copyText = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(ok);
    } catch {
      toast.error("Não foi possível copiar");
    }
  };
  const togglePaid = () =>
    markPayment.mutate(
      { id: o.id, received: !o.paymentReceived },
      {
        onSuccess: () => toast.success(!o.paymentReceived ? "Marcado como pago" : "Marcado como não pago"),
        onError: () => toast.error("Não foi possível salvar"),
      },
    );

  // Voltar, código, status e ⋯
  const header = (
    <div className="flex items-center gap-2.5 px-4 pb-3.5 sm:gap-3 pt-[18px] sm:px-5">
      {closeBtn}
      <button
        type="button"
        onClick={() => void copyText(orderCode(o), "Código copiado")}
        className="num min-w-0 truncate text-[17px] font-extrabold text-foreground hover:text-primary sm:text-2xl"
        title={`${dateLabel} às ${timeLabel} · copiar código`}
      >
        {orderCode(o)}
      </button>
      <span className="ml-auto" />
      <OrderStatusPicker
        orderId={o.id}
        status={o.status}
        trackingCode={o.trackingCode}
        orderLabel={orderLabel}
        plain
        className="[&>span]:text-[15px]"
      />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Mais ações"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="z-[60] w-56 rounded-[10px] border-border bg-card p-1.5">
          <p className="num px-2 pb-1.5 pt-1 text-xs text-muted-foreground">
            Criado em {dateLabel} às {timeLabel}
          </p>
          <DropdownMenuItem onClick={() => onEdit(o)} className="gap-2.5 py-2 font-semibold">
            <Pencil className="h-4 w-4" /> Editar pedido
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!o.secureToken}
            onClick={() => void copyLink()}
            className="gap-2.5 py-2 font-semibold"
          >
            <LinkIcon className="h-4 w-4" /> Copiar link do pedido
          </DropdownMenuItem>
          {canShowPix && (
            <DropdownMenuItem onClick={openPix} className="gap-2.5 py-2 font-semibold">
              <QrCode className="h-4 w-4" /> QR Code Pix
            </DropdownMenuItem>
          )}
          {onOpenHistory && (
            <DropdownMenuItem onClick={() => onOpenHistory(o)} className="gap-2.5 py-2 font-semibold">
              <History className="h-4 w-4" /> Histórico
            </DropdownMenuItem>
          )}
          {onOpenClient && (o.clientId || o.clientPhone) && (
            <DropdownMenuItem onClick={() => onOpenClient(o)} className="gap-2.5 py-2 font-semibold">
              <User className="h-4 w-4" /> Ver perfil do cliente
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => onDelete(o)}
            className="gap-2.5 py-2 font-semibold text-destructive focus:bg-destructive/10 focus:text-destructive"
          >
            <Trash2 className="h-4 w-4" /> Excluir pedido
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const client = (
    <div className={blk}>
      <div className="mb-3.5 flex items-center gap-3">
        <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7]">
          {initials(orderDisplayName(o))}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[17px] font-extrabold text-foreground">{orderDisplayName(o)}</h2>
          <p className="num truncate text-[13px] text-muted-foreground">
            {contact || "O cliente ainda não preencheu os dados"}
          </p>
        </div>
      </div>

      <div className={cn("gap-2.5", canShowPix ? "grid grid-cols-2 sm:flex" : "flex")}>
        {wa ? (
          <a
            href={wa}
            target="_blank"
            rel="noreferrer"
            className={cn(
              actBtn,
              "border-transparent bg-success/15 text-success hover:bg-success/25 flex-[1.5] sm:flex-[1.15]",
            )}
          >
            <MessageCircle className="h-4 w-4 shrink-0" /> <span className="truncate">WhatsApp</span>
          </a>
        ) : (
          <button type="button" disabled className={cn(actBtn, "flex-[1.5] sm:flex-[1.15]")}>
            <MessageCircle className="h-4 w-4 shrink-0" /> <span className="truncate">WhatsApp</span>
          </button>
        )}
        <button type="button" onClick={() => onEdit(o)} className={actBtn}>
          <Pencil className="h-4 w-4 shrink-0" /> <span className="truncate">Editar</span>
        </button>
        <button type="button" disabled={!o.secureToken} onClick={() => void copyLink()} className={actBtn}>
          <LinkIcon className="h-4 w-4 shrink-0" /> <span className="truncate">Link</span>
        </button>
        {canShowPix && (
          <button type="button" onClick={openPix} className={actBtn}>
            <QrCode className="h-4 w-4 shrink-0" /> <span className="truncate">Pix</span>
          </button>
        )}
      </div>
    </div>
  );

  const products = (
    <div className={blk}>
      <h3 className={blkTitle}>Produtos</h3>
      <ul className="space-y-2.5">
        {o.items.map((it, i) => (
          <li key={it.id ?? i} className="flex items-center gap-3 text-sm">
            {it.productImage ? (
              <img
                src={it.productImage}
                alt=""
                loading="lazy"
                className="h-[52px] w-[52px] shrink-0 rounded-[10px] bg-white object-cover"
              />
            ) : (
              <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[10px] bg-secondary text-muted-foreground">
                <Package className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-foreground">
                {it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")}
              </span>
              <span className="text-[13px] text-muted-foreground">
                {it.variant === "unit" ? "Ampola" : "Caixa"} · {it.quantity}x
              </span>
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setTotalsOpen((v) => !v)}
        aria-expanded={totalsOpen}
        className="mt-3.5 flex w-full items-baseline justify-between gap-3 text-left"
      >
        <span className="inline-flex items-center gap-1 text-[13px] text-muted-foreground">
          Total
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", totalsOpen && "rotate-180")} />
        </span>
        <span className="num text-[22px] font-extrabold text-foreground">{brl(o.total)}</span>
      </button>
      {totalsOpen && (
        <dl className="mt-2 space-y-1.5 text-[13px]">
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
    </div>
  );

  const PayIcon =
    o.paymentMethod === "pix"
      ? Component
      : o.paymentMethod === "cartao"
        ? CreditCard
        : o.paymentMethod === "dinheiro"
          ? Banknote
          : Wallet;

  const DeliveryIcon = o.deliveryType === "motoboy" ? Bike : Truck;
  const kv = "flex items-center gap-3 py-3.5 first:pt-0 last:pb-0";
  const kvIcon = "h-[18px] w-[18px] shrink-0 text-muted-foreground";
  const small = "mt-0.5 block text-[13px] leading-relaxed text-muted-foreground";
  const addressText = [
    addressLine ? addressLine + (o.deliveryComplement ? ` · ${o.deliveryComplement}` : "") : null,
    cityLine || null,
    o.deliveryCep ? `CEP ${o.deliveryCep}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Pix caiu a menos (o pedido mudou depois): entrou parte, falta o resto.
  const parcial = !o.paymentReceived && (o.paidAmount ?? 0) > 0;
  const payDelivery = (
    <div className={blk}>
      <h3 className={blkTitle}>Pagamento e entrega</h3>
      <div className="divide-y divide-border/50">
        <div className={kv}>
          <PayIcon className={kvIcon} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-foreground">
              {payLabel} ·{" "}
              <span
                className={
                  o.paymentReceived
                    ? "text-success"
                    : parcial
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-muted-foreground"
                }
              >
                {o.paymentReceived ? "pago" : parcial ? "pago em parte" : "aguardando"}
              </span>
            </p>
            {parcial && (
              <span className={cn(small, "num")}>
                Recebido {brl(o.paidAmount ?? 0)} · falta {brl(Math.max(0, o.total - (o.paidAmount ?? 0)))}
              </span>
            )}
            {credit?.isValid && (
              <span className={cn(small, "num")}>
                Cobrar {brl(credit.charge)}
                {(o.installments ?? 1) > 1 ? ` (${o.installments}x de ${brl(credit.perInstallment)})` : ""}
              </span>
            )}
          </div>
          <button type="button" onClick={togglePaid} disabled={markPayment.isPending} className={linkBtn}>
            {o.paymentReceived ? "Desmarcar" : "Marcar pago"}
          </button>
        </div>

        <div className={kv}>
          <DeliveryIcon className={kvIcon} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-foreground">{deliveryLabel}</p>
            {o.pickupPoint && (
              <>
                <span className={small}>
                  {[o.pickupPoint.nome, o.pickupPoint.endereco, o.pickupPoint.cep ? `CEP ${o.pickupPoint.cep}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {o.pickupPoint.horarios && <span className={small}>{o.pickupPoint.horarios}</span>}
              </>
            )}
            {o.trackingCode && <span className={cn(small, "num")}>Rastreio {o.trackingCode}</span>}
          </div>
          {o.pickupPoint && (
            <button
              type="button"
              onClick={() => void copyText(pickupText(o.pickupPoint!), "Endereço do ponto copiado")}
              className={linkBtn}
            >
              Copiar
            </button>
          )}
        </div>

        <div className={kv}>
          <MapPin className={kvIcon} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-foreground">Endereço do cliente</p>
            <span className={small}>{addressText || "Não informado"}</span>
            {o.deliveryReference && <span className={small}>Ref.: {o.deliveryReference}</span>}
          </div>
          {fullAddress && (
            <button type="button" onClick={() => void copyAddress()} className={linkBtn}>
              Copiar
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const clientData =
    o.clientEmail || o.clientCpf ? (
      <div className={blk}>
        <h3 className={blkTitle}>Dados do cliente</h3>
        <div className="space-y-1 text-sm text-foreground">
          {o.clientEmail && <p className="truncate">{o.clientEmail}</p>}
          {o.clientCpf && (
            <button
              type="button"
              onClick={() => void copyText(o.clientCpf!, "CPF copiado")}
              className="num inline-flex items-center gap-1.5 hover:text-primary"
              title="Copiar CPF"
            >
              CPF {o.clientCpf} <Copy className="h-3 w-3 text-muted-foreground" />
            </button>
          )}
        </div>
      </div>
    ) : null;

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

  const stepper =
    o.status !== "cancelled" ? (
      <div className={blk}>
        <ol className="flex gap-1.5">
          {flow.map((s, i) => {
            const done = stepIndex >= i;
            const h = historyFor(s);
            return (
              <li
                key={s}
                className="flex min-w-0 flex-1 flex-col gap-1.5"
                title={h ? formatDate(h.createdAt) : undefined}
              >
                <span className={cn("h-[3px] rounded-full", done ? "bg-primary" : "bg-foreground/15")} />
                <span
                  className={cn(
                    "truncate text-[11px] font-bold sm:text-xs",
                    done ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {ORDER_STATUS_LABEL[s as keyof typeof ORDER_STATUS_LABEL]}
                </span>
              </li>
            );
          })}
        </ol>
        {nextStatus && (
          <Button
            className="mt-3.5 h-[50px] w-full rounded-xl text-[15px] font-extrabold"
            disabled={setStatus.isPending}
            onClick={advance}
          >
            Marcar como {nextLabel.toLowerCase()}
          </Button>
        )}
      </div>
    ) : null;

  return shell(
    <>
      {header}
      <div className="custom-scrollbar flex-1 space-y-3.5 overflow-y-auto px-4 pb-6 sm:px-5">
        {stepper}
        {client}
        {products}
        {payDelivery}
        {clientData}
      </div>
      <TrackingCodeDialog
        open={askTracking}
        onOpenChange={setAskTracking}
        orderLabel={orderLabel}
        initialCode={o.trackingCode ?? ""}
        pending={setStatus.isPending}
        onConfirm={(code) =>
          setStatus.mutate(
            { id: o.id, status: "dispatched", trackingCode: code },
            {
              onSuccess: () => {
                setAskTracking(false);
                toast.success(code ? `Despachado · rastreio ${code}` : "Status: Despachado");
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
