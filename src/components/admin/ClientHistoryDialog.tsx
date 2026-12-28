import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CalendarDays, ChevronDown, Copy, FileText, KeyRound, Mail, MapPin, MessageCircle, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { brl, digitsOnly, formatDate, maskPhone, orderCode } from "@/utils/format";
import type { Client, Order } from "@/types";
import { StatusBadge } from "./DashboardTab";
import { followUpStatus, orderFollowUpAt } from "@/utils/followup";
import { useOrders } from "@/hooks/useDb";

const DAY = 86400000;
const initials = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

const ago = (ts: number) => {
  const d = Math.floor((Date.now() - ts) / DAY);
  return d <= 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;
};

const payText = (o: Order) =>
  o.paymentMethod === "pix"
    ? "Pix"
    : o.paymentMethod === "cartao"
      ? `Cartão ${o.installments ?? 1}x`
      : o.paymentMethod === "dinheiro"
        ? "Dinheiro"
        : "A definir";

const deliveryText = (o: Order) =>
  o.deliveryType === "motoboy" ? "Motoboy" : o.deliveryType ? "Transportadora" : "A definir";

/**
 * Perfil do cliente em painel lateral (Perfil E, escolhido em 22/11/2026).
 * Mesmo formato do detalhe do pedido: cliente no topo, números, aviso de recompra, dados e pedidos.
 */
export function ClientHistoryDialog({
  client,
  onClose,
  onEdit,
  onResetCode,
  onNewOrder,
  onOpenOrder,
}: {
  client: Client | null;
  onClose: () => void;
  onEdit?: (c: Client) => void;
  /** "Código de acesso": só para clientes com conta na loja. */
  onResetCode?: (c: Client) => void;
  /** Botão "Novo pedido" (aparece só quando a tela sabe abrir o formulário). */
  onNewOrder?: (c: Client) => void;
  /** "Abrir pedido": sem isso, vai para a página do pedido. */
  onOpenOrder?: (o: Order) => void;
}) {
  const navigate = useNavigate();
  const { data: orders = [] } = useOrders();
  const [sort, setSort] = useState<"desc" | "asc">("desc");
  const [openId, setOpenId] = useState<string | null>(null);

  const clientOrders = useMemo<Order[]>(() => {
    if (!client) return [];
    const wa = digitsOnly(client.whatsapp);
    return orders
      .filter((o) => o.clientId === client.id || (wa && digitsOnly(o.clientPhone) === wa))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, client]);

  const shown = sort === "desc" ? clientOrders : [...clientOrders].reverse();

  const stats = useMemo(() => {
    const valid = clientOrders.filter((o) => o.status !== "cancelled");
    const total = valid.reduce((s, o) => s + o.total, 0);
    const last = valid[0]?.createdAt ?? null;
    const first = valid[valid.length - 1]?.createdAt ?? null;
    const every = valid.length > 1 && last && first ? Math.round((last - first) / DAY / (valid.length - 1)) : null;
    // Lembrete da compra mais recente que ainda não foi feito.
    const pending = valid
      .map((o) => ({ o, st: followUpStatus(o), at: orderFollowUpAt(o) }))
      .find((x) => x.st && x.st !== "done" && x.at);
    const active = valid.some((o) => {
      const st = followUpStatus(o);
      return st === "upcoming" || st === "due";
    });
    return {
      count: valid.length,
      total,
      ticket: valid.length ? total / valid.length : 0,
      last,
      every,
      pending,
      active,
    };
  }, [clientOrders]);

  if (!client) return null;

  const wa = digitsOnly(client.whatsapp);
  const waHref = wa ? `https://wa.me/55${wa}` : null;
  const street = [client.street, client.number].filter(Boolean).join(", ");
  const cityLine = [client.neighborhood, [client.city, client.state].filter(Boolean).join(" - ")]
    .filter(Boolean)
    .join(", ");
  const fullAddress = [
    street + (client.complement ? ` · ${client.complement}` : ""),
    cityLine,
    client.cep ? `CEP ${client.cep}` : "",
  ]
    .filter((s) => s.trim())
    .join(" · ");

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(fullAddress);
      toast.success("Endereço copiado");
    } catch {
      toast.error("Falha ao copiar");
    }
  };

  // Fora da tela de pedidos, "Novo pedido" vai para Pedidos já com a cliente escolhida.
  const newOrder = (c: Client) => {
    if (onNewOrder) return onNewOrder(c);
    onClose();
    void navigate({ to: "/admin/pedidos", search: { novo: c.id } as never });
  };

  const openOrder = (o: Order) => {
    if (onOpenOrder) return onOpenOrder(o);
    onClose();
    void navigate({ to: "/admin/pedidos/$orderId", params: { orderId: o.id } });
  };

  const p = stats.pending;
  const alert = p ? (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[18px] border p-4",
        p.st === "upcoming" ? "border-border/60 bg-muted/20" : "border-success/40 bg-success/10",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-foreground">
          {p.st === "overdue"
            ? "Hora de chamar"
            : p.st === "due"
              ? "Hora de chamar"
              : `Próximo lembrete em ${formatDate(p.at!)}`}
        </p>
        <p className="text-xs text-muted-foreground">
          {[
            stats.every ? `Compra a cada ~${stats.every} dias` : null,
            p.st === "overdue"
              ? `lembrete atrasado desde ${formatDate(p.at!)}`
              : p.st === "due"
                ? `lembrete desde ${formatDate(p.at!)}`
                : null,
          ]
            .filter(Boolean)
            .join(" · ") || "Lembrete da última compra"}
        </p>
      </div>
      {waHref && p.st !== "upcoming" && (
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="tap inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-[#25d366] px-4 text-sm font-bold text-[#04210f] hover:opacity-90"
        >
          Chamar
        </a>
      )}
    </div>
  ) : null;

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="admin-shell-content flex w-full flex-col gap-0 overflow-hidden border-l border-border bg-background p-0 sm:max-w-[480px] [&>button:last-child]:right-5 [&>button:last-child]:top-5"
      >
        {/* Cliente no topo */}
        <SheetHeader className="space-y-0 border-b border-border/60 px-5 pb-4 pt-5 text-left">
          <div className="flex items-start gap-3 pr-8">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
              {initials(client.name)}
            </span>
            <div className="min-w-0 flex-1">
              <SheetTitle className="truncate font-display text-xl font-bold text-foreground">{client.name}</SheetTitle>
              <SheetDescription className="num truncate text-xs text-muted-foreground">
                {[maskPhone(client.whatsapp), client.city].filter(Boolean).join(" · ")}
              </SheetDescription>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-full bg-[#25d366] px-4 text-sm font-bold text-[#04210f] hover:opacity-90"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            )}
            <Button onClick={() => newOrder(client)} className="h-9 gap-2 rounded-full px-4">
              <Plus className="h-4 w-4" /> Novo pedido
            </Button>
            {onResetCode && client.userId && (
              <Button
                variant="secondary"
                onClick={() => onResetCode(client)}
                className="h-9 gap-2 rounded-full px-4"
              >
                <KeyRound className="h-4 w-4" /> Código de acesso
              </Button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(client)}
                aria-label="Editar cliente"
                title="Editar cliente"
                className="tap ml-auto grid h-9 w-9 place-items-center rounded-full border border-border/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {stats.count > 0 && (
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]",
                  stats.active
                    ? "border-success/40 bg-success/10 text-success"
                    : "border-border bg-secondary text-muted-foreground",
                )}
                title={stats.active ? "Ainda está usando o que comprou" : "O tempo da última compra já passou"}
              >
                {stats.active ? "Ativa" : "Sem compra recente"}
              </span>
            )}
            {client.createdAt ? (
              <span>Cliente desde {new Date(client.createdAt).toLocaleDateString("pt-BR")}</span>
            ) : null}
          </div>
        </SheetHeader>

        <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Números */}
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Compras" value={String(stats.count)} />
            <Stat label="Total gasto" value={brl(stats.total)} />
            <Stat label="Ticket médio" value={stats.count ? brl(stats.ticket) : "—"} />
            <Stat label="Última compra" value={stats.last ? ago(stats.last) : "—"} />
          </div>

          {alert}

          {/* Dados */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Dados</h3>
              {fullAddress && (
                <button
                  type="button"
                  onClick={() => void copyAddress()}
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:opacity-75"
                >
                  <Copy className="h-3 w-3" /> Copiar endereço
                </button>
              )}
            </div>
            <div className="space-y-2.5 rounded-[18px] border border-border/60 bg-muted/20 p-4 text-sm">
              {client.cpf && <InfoRow icon={FileText}>CPF {client.cpf}</InfoRow>}
              {client.email && <InfoRow icon={Mail}>{client.email}</InfoRow>}
              <InfoRow icon={MapPin}>
                {street || cityLine ? (
                  <>
                    {street && (
                      <div>
                        {street}
                        {client.complement ? ` · ${client.complement}` : ""}
                      </div>
                    )}
                    <div className="text-muted-foreground">
                      {[cityLine, client.cep ? `CEP ${client.cep}` : ""].filter(Boolean).join(" · ")}
                    </div>
                    {client.reference && <div className="text-muted-foreground">Ref.: {client.reference}</div>}
                  </>
                ) : (
                  <span className="text-muted-foreground">Endereço não informado</span>
                )}
              </InfoRow>
            </div>
          </section>

          {/* Pedidos */}
          <section className="pb-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Pedidos ({clientOrders.length})
              </h3>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as "desc" | "asc")}
                aria-label="Ordenar pedidos"
                className="h-8 rounded-full border border-border bg-secondary/40 px-3 text-xs text-muted-foreground"
              >
                <option value="desc">Mais recentes primeiro</option>
                <option value="asc">Mais antigos primeiro</option>
              </select>
            </div>
            {clientOrders.length === 0 ? (
              <div className="rounded-[18px] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Nenhuma compra registrada.
              </div>
            ) : (
              <ul className="space-y-2">
                {shown.map((o) => {
                  const open = openId === o.id;
                  const fu = followUpStatus(o);
                  const fuAt = orderFollowUpAt(o);
                  const first = o.items[0];
                  const summary = first
                    ? `${first.quantity} × ${first.name.replace(/ · (Caixa|Ampola)$/, "")}${o.items.length > 1 ? ` +${o.items.length - 1}` : ""}`
                    : "";
                  return (
                    <li
                      key={o.id}
                      className={cn(
                        "rounded-[18px] border bg-muted/20",
                        open ? "border-primary/40" : "border-border/60",
                      )}
                    >
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setOpenId(open ? null : o.id)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm">
                            <b className="num text-foreground">{new Date(o.createdAt).toLocaleDateString("pt-BR")}</b>{" "}
                            <span className="text-xs text-muted-foreground">{open ? orderCode(o) : summary}</span>
                          </span>
                          {open && <StatusBadge status={o.status} className="mt-1.5 rounded-full" />}
                        </span>
                        <span className="num shrink-0 font-bold text-foreground">{brl(o.total)}</span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                            open && "rotate-180",
                          )}
                        />
                      </button>
                      {open && (
                        <div className="space-y-1.5 border-t border-border/60 px-4 pb-4 pt-3 text-sm">
                          {o.items.map((it, i) => (
                            <div key={it.id ?? i} className="flex justify-between gap-3">
                              <span className="min-w-0 text-muted-foreground">
                                {it.quantity} × {it.name}
                              </span>
                              <span className="num shrink-0 text-foreground">
                                {brl(it.lineTotal ?? it.price * it.quantity)}
                              </span>
                            </div>
                          ))}
                          <div className="flex justify-between gap-3">
                            <span className="text-muted-foreground">Pagamento</span>
                            <span className="font-semibold text-foreground">
                              {payText(o)} ·{" "}
                              <span className={o.paymentReceived ? "text-success" : "text-muted-foreground"}>
                                {o.paymentReceived ? "pago" : "a receber"}
                              </span>
                            </span>
                          </div>
                          <div className="flex justify-between gap-3">
                            <span className="text-muted-foreground">Entrega</span>
                            <span className="num font-semibold text-foreground">
                              {deliveryText(o)}
                              {o.deliveryFee ? ` · ${brl(o.deliveryFee)}` : ""}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              onClick={() => openOrder(o)}
                              className="text-sm font-bold text-primary hover:opacity-75"
                            >
                              Abrir pedido
                            </button>
                            {fu && fuAt && (
                              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                <CalendarDays className="h-3.5 w-3.5" />
                                lembrete{" "}
                                {fu === "done"
                                  ? "feito"
                                  : fu === "overdue"
                                    ? "atrasado"
                                    : fu === "due"
                                      ? "desde"
                                      : "em"}{" "}
                                {formatDate(fuAt)}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[16px] border border-border/60 px-3.5 py-2.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="num truncate text-lg font-bold text-foreground">{value}</div>
    </div>
  );
}

function InfoRow({ icon: Icon, children }: { icon: typeof MapPin; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 break-words text-foreground">{children}</div>
    </div>
  );
}
