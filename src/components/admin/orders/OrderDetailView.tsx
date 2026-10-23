import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Check, Copy, CreditCard, Link as LinkIcon, MapPin, Pencil, Phone, Mail, Trash2, Truck, User, FileText } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import { computeLineTotal, ORDER_STATUS_LABEL } from "@/types";
import { brl, formatDate } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";
import { buildOrderLink } from "@/lib/public-url";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { OrderStatusPicker } from "../OrderStatusPicker";

export const orderCode = (o: Order) => `#AV${o.id.slice(0, 6).toUpperCase()}`;
export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

const FLOW = ["waiting_client", "confirmed", "delivering", "delivered"] as const;

export const STATUS_DOT: Record<string, string> = {
  pending: "bg-muted-foreground",
  waiting_client: "bg-muted-foreground/70",
  confirmed: "bg-primary/60",
  delivering: "bg-primary-glow",
  delivered: "bg-primary",
  cancelled: "bg-destructive",
};

function Card({ title, icon: Icon, children, className }: { title: string; icon: typeof User; children: React.ReactNode; className?: string }) {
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
  order, orders, settings, onEdit, onDelete,
}: {
  order: Order | null;
  orders: Order[];
  settings: unknown;
  onEdit: (o: Order) => void;
  onDelete: (o: Order) => void;
}) {
  const [checked, setChecked] = useState<Record<number, boolean>>({});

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
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold", active ? "bg-primary-foreground/20" : "bg-secondary text-foreground")}>
                  {initials(o.clientName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-[13px] font-semibold", active ? "" : "text-foreground")}>{o.clientName}</span>
                  <span className={cn("block text-[11px]", active ? "text-primary-foreground/75" : "text-muted-foreground")}>{orderCode(o)} · {formatDate(o.createdAt)}</span>
                </span>
                <span className="text-right">
                  <span className={cn("num block text-[12px] font-bold", active ? "" : "text-foreground")}>{brl(o.total)}</span>
                  <span className={cn("inline-flex items-center gap-1 text-[10px]", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[o.status])} /> {ORDER_STATUS_LABEL[o.status]}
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
          <p className="text-sm text-muted-foreground">Pedido não encontrado.</p>
          <Link to="/admin/pedidos" className="text-sm font-semibold text-primary">Voltar para pedidos</Link>
        </div>
      </div>
    );
  }

  const o = order;
  const flowIndex = FLOW.indexOf(o.status as (typeof FLOW)[number]);
  const historyFor = (s: string) => (o.statusHistory ?? []).filter((h) => h.status === s).sort((a, b) => b.createdAt - a.createdAt)[0];
  const credit = o.paymentMethod === "cartao" && settings
    ? calculateCreditCharge(o.total, o.installments ?? 1, settings as Record<string, unknown>)
    : null;
  const addressLine = [o.deliveryStreet, o.deliveryNumber].filter(Boolean).join(", ");
  const cityLine = [o.deliveryNeighborhood, [o.deliveryCity, o.deliveryState].filter(Boolean).join(" - ")].filter(Boolean).join(", ");
  const doneCount = o.items.filter((_, i) => checked[i]).length;

  const copyLink = async () => {
    if (!o.secureToken) return;
    try { await navigator.clipboard.writeText(buildOrderLink(o.secureToken)); toast.success("Link copiado!"); }
    catch { toast.error("Falha ao copiar link"); }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
      {list}

      <div className="space-y-4">
        <Link to="/admin/pedidos" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Voltar para pedidos
        </Link>

        <section className="glass-strong relative overflow-hidden rounded-[26px] p-5 sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary font-display text-lg font-bold text-foreground">{initials(o.clientName)}</span>
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl font-bold text-foreground sm:text-2xl">{o.clientName}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => { void navigator.clipboard.writeText(orderCode(o)); toast.success("Código copiado"); }}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    {orderCode(o)} <Copy className="h-3 w-3" />
                  </button>
                  <span>·</span>
                  <span>{formatDate(o.createdAt)}</span>
                </div>
                <div className="mt-2"><OrderStatusPicker orderId={o.id} status={o.status} /></div>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-muted-foreground">Valor do pedido</p>
              <p className="num font-display text-3xl font-extrabold text-foreground sm:text-4xl">{brl(o.total)}</p>
            </div>
          </div>

          {o.status !== "cancelled" && (
            <ol className="relative mt-7 grid grid-cols-4 gap-2">
              {FLOW.map((s, i) => {
                const done = flowIndex >= i;
                const h = historyFor(s);
                return (
                  <li key={s} className="relative flex flex-col items-center text-center">
                    {i > 0 && <span className={cn("absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2", flowIndex >= i ? "bg-primary" : "bg-border")} />}
                    <span className={cn("relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2", done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground")}>
                      {done ? <Check className="h-4 w-4" /> : <span className="text-[11px] font-bold">{i + 1}</span>}
                    </span>
                    <span className={cn("mt-2 text-[11px] font-semibold leading-tight", done ? "text-foreground" : "text-muted-foreground")}>{ORDER_STATUS_LABEL[s]}</span>
                    <span className="text-[10px] text-muted-foreground">{h ? formatDate(h.createdAt) : "—"}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Cliente" icon={User}>
            <div className="space-y-3">
              <Row icon={User}>{o.clientName}</Row>
              <Row icon={Phone}>{o.clientPhone || "—"}</Row>
              {o.clientEmail && <Row icon={Mail}>{o.clientEmail}</Row>}
              {o.clientCpf && <Row icon={FileText}>CPF {o.clientCpf}</Row>}
            </div>
          </Card>

          <Card title="Entrega" icon={Truck}>
            <div className="space-y-3">
              <Row icon={Truck}>{o.deliveryType === "motoboy" ? "Motoboy" : o.deliveryType ? "Transportadora" : "A definir"}{o.deliveryDate ? ` · ${o.deliveryDate.split("-").reverse().join("/")}` : ""}</Row>
              <Row icon={MapPin}>
                {addressLine || cityLine ? (
                  <>
                    {addressLine && <div>{addressLine}{o.deliveryComplement ? ` · ${o.deliveryComplement}` : ""}</div>}
                    {cityLine && <div className="text-muted-foreground">{cityLine}</div>}
                    {o.deliveryCep && <div className="text-muted-foreground">CEP {o.deliveryCep}</div>}
                    {o.deliveryReference && <div className="text-muted-foreground">Ref.: {o.deliveryReference}</div>}
                  </>
                ) : "Endereço não informado"}
              </Row>
            </div>
          </Card>

          <Card title={`Produtos (${o.items.length})`} icon={FileText}>
            <ul className="space-y-3">
              {o.items.map((it, i) => (
                <li key={it.id ?? i} className="flex items-center gap-3 text-sm">
                  <span className="num flex h-8 min-w-8 items-center justify-center rounded-lg bg-primary/15 px-2 text-xs font-bold text-primary">{it.quantity}x</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")}</span>
                    <span className="text-[11px] uppercase text-muted-foreground">{it.variant === "unit" ? "Ampola" : "Caixa"}</span>
                  </span>
                  <span className="num font-semibold text-foreground">{brl(computeLineTotal(it))}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Valores e pagamento" icon={CreditCard}>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="num text-foreground">{brl(o.subtotal)}</dd></div>
              {o.discountAmount > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Desconto</dt><dd className="num text-destructive">−{brl(o.discountAmount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted-foreground">Frete</dt><dd className="num text-foreground">{brl(o.deliveryFee)}</dd></div>
              <div className="flex justify-between border-t border-border/60 pt-2 text-base font-bold"><dt className="text-foreground">Total</dt><dd className="num text-primary">{brl(o.total)}</dd></div>
              <div className="flex justify-between pt-2"><dt className="text-muted-foreground">Pagamento</dt>
                <dd className="text-right font-semibold text-foreground">
                  {o.paymentMethod === "pix" ? "Pix" : o.paymentMethod === "cartao" ? `Cartão ${o.installments ?? 1}x` : o.paymentMethod === "dinheiro" ? "Dinheiro" : "A definir"}
                  {o.paymentReceived ? " · pago" : ""}
                </dd>
              </div>
              {credit?.isValid && (
                <div className="flex justify-between"><dt className="text-muted-foreground">Valor a cobrar</dt>
                  <dd className="num text-right text-foreground">{brl(credit.charge)}{(o.installments ?? 1) > 1 ? ` (${o.installments}x de ${brl(credit.perInstallment)})` : ""}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card title="Checklist de separação" icon={Check} className="xl:col-span-2">
            <p className="-mt-2 mb-3 text-[11px] text-muted-foreground">{doneCount}/{o.items.length} separados</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {o.items.map((it, i) => (
                <li key={it.id ?? i}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-secondary/40 px-3 py-2.5 text-sm text-foreground">
                    <input type="checkbox" checked={!!checked[i]} onChange={(e) => setChecked((c) => ({ ...c, [i]: e.target.checked }))} className="h-4 w-4 accent-primary" />
                    <span className={cn(checked[i] && "text-muted-foreground line-through")}>
                      {it.quantity}x {it.name.replace(/\s*[·-]\s*(caixa|ampola)\s*$/i, "")} — {it.variant === "unit" ? "ampola" : "caixa"}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" onClick={() => onDelete(o)} className="gap-2 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 className="h-4 w-4" /> Excluir
          </Button>
          {o.origin === "link" && o.secureToken && (
            <Button variant="outline" onClick={() => void copyLink()} className="gap-2 rounded-full"><LinkIcon className="h-4 w-4" /> Copiar link</Button>
          )}
          <Button variant="outline" onClick={() => onEdit(o)} className="gap-2 rounded-full"><Pencil className="h-4 w-4" /> Editar</Button>
          <WhatsAppButton phone={o.clientPhone} className="h-10 w-10 rounded-full border-primary bg-primary text-primary-foreground hover:bg-primary/90" />
        </div>
      </div>
    </div>
  );
}
