import { friendlyError } from "@/utils/validation";
import { isPixDirect } from "@/utils/link-freight";
import { matchesDelivery, type DeliveryFilter } from "@/utils/delivery-kind";
import { OrderHistoryDialog } from "./orders/OrderHistoryDialog";
import { ClientEditDialog } from "./ClientEditDialog";
import { orderDisplayName, waLink, brl, digitsOnly, monthYearLabel } from "@/utils/format";
import {
  MessageCircle,
  History,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Check,
  Link,
  CheckCircle2,
  ShoppingBag,
  Truck,
  Eye,
  CalendarDays,
  MoreHorizontal,
} from "lucide-react";
import { useEffect, useMemo, useState, useCallback } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { type Order, type Client, isOrderCompleted } from "@/types";
import type { OrderInput } from "@/services/db";
import { OrderStatusPicker } from "./OrderStatusPicker";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useOrders,
  useOrderMutations,
  useProducts,
  useClients,
  useClientMutations,
  useAppSettings,
} from "@/hooks/useDb";
import { OrderLinkDialog } from "./OrderLinkDialog";
import { OrderMessageDialog } from "./OrderMessageDialog";
import { OrderSummaryDialog } from "./OrderSummaryDialog";
import { buildOrderLink } from "@/lib/public-url";
import { useNavigate } from "@tanstack/react-router";
import { OrderDetailView, initials, orderCode } from "./orders/OrderDetailView";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ClientHistoryDialog } from "./ClientHistoryDialog";
import { readOrdersView, writeOrdersView, type OrdersView } from "@/utils/orders-view";
import {
  type StatusGroupKey,
  DELIVERY_KEY,
  type SubKey,
  matchesSub,
  STATUS_GROUPS,
  matchesStatus,
  type FilterProps,
  StatusFilterMain,
  StatusFilterSub,
} from "@/components/admin/orders/order-filters";
import { OrderMarks } from "@/components/admin/orders/order-marks";
import { OrderFormDialog } from "@/components/admin/orders/OrderFormDialog";

export function OrdersTab({ selectedId }: { selectedId?: string } = {}) {
  const navigate = useNavigate();
  const { data: orders = [], isFetched: ordersFetched } = useOrders();
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: appSettings } = useAppSettings();
  const { setStatus, remove, create, update, setDiscount } = useOrderMutations();
  const { upsert: upsertClient } = useClientMutations();

  const [q, setQ] = useState("");
  /** Mês escolhido no calendário ("2026-12"); null = automático. */
  const [month, setMonth] = useState<string | null>(null);
  /** Mostrando o que ficou sem entregar em outros meses (aviso "Ver"). */
  const [others, setOthers] = useState(false);
  const [group, setGroup] = useState<StatusGroupKey>("all");
  const [delivery, setDeliveryState] = useState<DeliveryFilter>("all");
  useEffect(() => {
    try {
      const v = localStorage.getItem(DELIVERY_KEY);
      if (v === "motoboy" || v === "standard") setDeliveryState(v);
    } catch {}
  }, []);
  const setDelivery = (v: DeliveryFilter) => {
    setDeliveryState(v);
    try {
      localStorage.setItem(DELIVERY_KEY, v);
    } catch {}
  };
  const [sub, setSub] = useState<SubKey | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Order | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [messageFor, setMessageFor] = useState<Order | null>(null);
  // Mensagem logo após criar: pedido no Pix (sem pagar na entrega) vai só com o link do Pix.
  const [messagePix, setMessagePix] = useState(false);
  const [linkOrder, setLinkOrder] = useState<Order | null>(null);
  const [historyFor, setHistoryFor] = useState<Order | null>(null);
  const [viewing, setViewing] = useState<Order | null>(null);
  const [panelId, setPanelId] = useState<string | null>(null);
  const [profileOf, setProfileOf] = useState<Client | null>(null);
  const [editClient, setEditClient] = useState<Client | null>(null);
  const [createFor, setCreateFor] = useState<Client | null>(null);
  const [view, setView] = useState<OrdersView>("grid");

  // A preferência é lida só no navegador para evitar divergir da pré-renderização.
  useEffect(() => {
    setView(readOrdersView());
  }, []);

  const changeView = (v: OrdersView) => {
    setView(v);
    writeOrdersView(v);
  };

  // Vindo do perfil na tela Clientes (/admin/pedidos?novo=<id>): abre o Novo pedido com a cliente escolhida.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = new URLSearchParams(window.location.search).get("novo");
    if (!id) return;
    const c = (clients as Client[]).find((x) => x.id === id);
    if (!c) return;
    setCreateFor(c);
    setCreating(true);
    void navigate({ to: "/admin/pedidos", replace: true });
  }, [clients, navigate]);

  const handleCreateSubmit = useCallback(
    async (input: OrderInput) => {
      try {
        const created = await create.mutateAsync(input);
        if (!created || !created.id) {
          throw new Error("Resposta do servidor não contém ID do pedido");
        }
        toast.success("Pedido criado");
        setCreating(false);

        // If it's a link order, show the link dialog
        if (input.origin === "link") {
          setLinkOrder(created);
        } else {
          // Trigger the message dialog for the newly created order
          setTimeout(() => {
            setMessagePix(isPixDirect(created) && !created.paymentReceived);
            setMessageFor(created);
          }, 500);
        }
      } catch (e: any) {
        console.error("Erro ao criar pedido:", e);
        toast.error(friendlyError(e, "Falha ao criar"));
        throw e;
      }
    },
    [create, setCreating, setLinkOrder, setMessageFor],
  );

  const filtered = useMemo(() => {
    return orders
      .filter((o) => matchesDelivery(o, delivery))
      .filter((o) => {
        if (group === "all") return true;
        if (sub) return matchesSub(o, sub);
        const g = STATUS_GROUPS.find((x) => x.key === group);
        return !!g && g.items.some((s) => matchesStatus(o.status, s));
      })
      .filter((o) => {
        if (!q.trim()) return true;
        const search = q.toLowerCase();
        const searchDigits = q.replace(/\D/g, "");
        // Código do pedido (ex.: "#AV4FFB2F"): ignora "#", espaços e maiúsculas.
        const codeSearch = q.replace(/[^a-z0-9]/gi, "").toLowerCase();
        const codeMatch =
          codeSearch.length > 0 &&
          orderCode(o)
            .replace(/[^a-z0-9]/gi, "")
            .toLowerCase()
            .includes(codeSearch);
        if (/^\s*#/.test(q) || /^\s*av[0-9a-f]*\d[0-9a-f]*\s*$/i.test(q)) return codeMatch;
        return (
          o.clientName.toLowerCase().includes(search) ||
          (searchDigits && o.clientPhone.replace(/\D/g, "").includes(searchDigits)) ||
          codeMatch
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, group, sub, q, delivery]);
  const monthKeyOf = (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const currentMonth = monthKeyOf(Date.now());
  const monthKeys = useMemo(
    () =>
      Array.from(new Set(orders.map((o) => monthKeyOf(o.createdAt)))).sort((a, b) =>
        b.localeCompare(a),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders],
  );
  // Sem escolha, o mês atual (ou o mais recente com pedidos). A busca procura em todos os meses.
  const baseMonth =
    month ?? (monthKeys.includes(currentMonth) ? currentMonth : (monthKeys[0] ?? null));
  const searching = !!q.trim();
  const shownMonth = searching || others ? null : baseMonth;
  const inMonth = (o: Order) => !baseMonth || monthKeyOf(o.createdAt) === baseMonth;
  // Não entregues de outros meses: em aberto e enviados, conforme o filtro.
  const groupOf = (o: Order) =>
    STATUS_GROUPS.find(
      (g) => g.key !== "delivered" && g.items.some((s) => matchesStatus(o.status, s)),
    )?.key;
  const otherOrders = searching ? [] : filtered.filter((o) => !inMonth(o) && !!groupOf(o));
  const nOpen = otherOrders.filter((o) => groupOf(o) === "open").length;
  const nSent = otherOrders.length - nOpen;
  const othersLabel = [
    nOpen && `${nOpen} em aberto`,
    nSent && `${nSent} ${nSent === 1 ? "enviado" : "enviados"}`,
  ]
    .filter(Boolean)
    .join(" e ");
  const visible = searching ? filtered : others ? otherOrders : filtered.filter(inMonth);
  const counted = searching ? orders : orders.filter(inMonth);
  const filterProps: FilterProps = {
    group,
    sub,
    count: (items) =>
      items ? counted.filter((o) => items.some((s) => matchesSub(o, s))).length : counted.length,
    onChange: (g, s) => {
      setGroup(g);
      setSub(s);
      setOthers(false);
    },
  };
  const monthLabel = (k: string) => {
    const [y, m] = k.split("-").map(Number);
    const s = new Date(y, m - 1, 1)
      .toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
      .replace(" de ", " ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const groupedOrders = useMemo(() => {
    const groups: Record<string, { label: string; orders: Order[]; open: boolean }> = {};
    const now = new Date();
    filtered.forEach((o) => {
      const date = new Date(o.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const isCurrentMonth =
        date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
      const isCurrentDelivered = isCurrentMonth && isOrderCompleted(o.status);
      const key = isCurrentDelivered ? `${monthKey}-delivered` : monthKey;
      if (!groups[key])
        groups[key] = {
          label: isCurrentDelivered
            ? `Entregues · ${monthYearLabel(date)}`
            : isCurrentMonth
              ? `Mês atual · ${monthYearLabel(date)}`
              : `Arquivo · ${monthYearLabel(date)}`,
          orders: [],
          open: isCurrentMonth && !isCurrentDelivered,
        };
      groups[key].orders.push(o);
    });
    return Object.entries(groups).sort(([a], [b]) => {
      const aMonth = a.replace("-delivered", "");
      const bMonth = b.replace("-delivered", "");
      if (aMonth !== bMonth) return bMonth.localeCompare(aMonth);
      return a.endsWith("-delivered") ? 1 : -1;
    });
  }, [filtered]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Pedido excluído");
    if (toDelete.id === (panelId ?? selectedId)) closePanel();
    setToDelete(null);
  };

  const monthOrders = orders.filter(inMonth);
  const stats = [
    { label: "Pedidos no mês", value: monthOrders.length, icon: ShoppingBag },
    {
      label: "Entregues",
      value: monthOrders.filter((o) => isOrderCompleted(o.status)).length,
      icon: CheckCircle2,
    },
    {
      label: "Em andamento",
      value: monthOrders.filter((o) => o.status === "confirmed" || o.status === "delivering")
        .length,
      icon: Truck,
    },
    {
      label: "Aguardando",
      value: monthOrders.filter((o) => o.status === "waiting_client" || o.status === "pending")
        .length,
      icon: MessageSquareText,
    },
  ];
  // Detalhe em painel lateral: clicar abre por cima da lista, sem trocar de página.
  // O endereço /admin/pedidos/<id> continua funcionando (abre a lista com o painel aberto).
  const openOrder = (o: Order) => setPanelId(o.id);
  const shownId = panelId ?? selectedId ?? null;
  const closePanel = () => {
    if (panelId) setPanelId(null);
    else if (selectedId) void navigate({ to: "/admin/pedidos" });
  };
  const copyLink = async (o: Order) => {
    if (!o.secureToken) return;
    try {
      await navigator.clipboard.writeText(buildOrderLink(o.secureToken, o.shortCode));
      toast.success("Link copiado!");
    } catch {
      toast.error("Falha ao copiar link");
    }
  };

  /** Perfil do cliente aberto a partir do pedido ("Ver perfil"). */
  const openClient = (o: Order) => {
    const wa = digitsOnly(o.clientPhone || "");
    const list = clients as Client[];
    const c =
      list.find((x) => x.id === o.clientId) ??
      (wa ? list.find((x) => digitsOnly(x.whatsapp) === wa) : undefined);
    if (!c) return toast.info("Este cliente ainda não tem cadastro");
    setProfileOf(c);
  };

  return (
    <div className="space-y-5 text-muted-foreground">
      {shownId && (
        <OrderDetailView
          order={orders.find((o) => o.id === shownId) ?? null}
          loading={!ordersFetched || orders.length === 0}
          settings={appSettings}
          onEdit={setEditing}
          onDelete={setToDelete}
          onClose={closePanel}
          onOpenClient={openClient}
          onOpenHistory={setHistoryFor}
        />
      )}
      <ClientHistoryDialog
        client={profileOf}
        onClose={() => setProfileOf(null)}
        onEdit={(c) => setEditClient(c)}
        onNewOrder={(c) => {
          setProfileOf(null);
          setCreateFor(c);
          setCreating(true);
        }}
        onOpenOrder={(o) => {
          setProfileOf(null);
          setPanelId(o.id);
        }}
      />
      <ClientEditDialog
        open={!!editClient}
        onOpenChange={(v) => {
          if (!v) setEditClient(null);
        }}
        client={editClient}
        onSaved={(c) => {
          if (c?.id && profileOf?.id === c.id) setProfileOf(c);
        }}
      />
      <div className="flex items-center gap-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
            Pedidos
          </h1>
          <span className="num rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
            {visible.length}
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              title="Escolher mês"
              aria-label="Escolher mês"
              className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-sm font-bold text-foreground transition hover:bg-accent sm:px-3.5"
            >
              <CalendarDays className="h-[18px] w-[18px] text-muted-foreground" />
              <span className="hidden sm:inline">
                {shownMonth
                  ? monthLabel(shownMonth)
                  : others && !searching
                    ? "Outros meses"
                    : "Todos os meses"}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-72 w-48 overflow-y-auto">
            {monthKeys.map((k) => (
              <DropdownMenuItem
                key={k}
                onClick={() => {
                  setQ("");
                  setMonth(k);
                  setOthers(false);
                }}
                className={cn("py-2", k === shownMonth && "font-bold text-primary")}
              >
                <span className="flex-1">{monthLabel(k)}</span>
                {k === shownMonth && <Check className="h-4 w-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          onClick={() => setCreating(true)}
          className="h-11 shrink-0 gap-2 rounded-[10px] px-4 font-extrabold"
        >
          <Plus className="h-4 w-4" /> Novo pedido
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="min-w-0 rounded-xl border border-border bg-card px-4 py-3.5 sm:px-5"
          >
            <p className="truncate text-[13px] text-muted-foreground">{s.label}</p>
            <p className="num mt-1 text-2xl font-extrabold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar cliente, telefone ou código"
          className="h-[46px] rounded-full border-border bg-card pl-11 pr-4 text-sm text-foreground shadow-none"
        />
      </div>
      <StatusFilterMain
        {...filterProps}
        delivery={delivery}
        onDelivery={(v) => {
          setDelivery(delivery === v ? "all" : v);
          setOthers(false);
        }}
        deliveryCount={(f) => counted.filter((o) => matchesDelivery(o, f)).length}
      />
      <StatusFilterSub {...filterProps} />
      {!searching && (others || otherOrders.length > 0) && (
        <p className="-mt-1 text-[13px] text-muted-foreground">
          {others ? "Não entregues de outros meses" : `${othersLabel} de outros meses`} ·{" "}
          <button
            type="button"
            onClick={() => setOthers(!others)}
            className="font-bold text-[#6db5f7] hover:underline"
          >
            {others ? "Voltar ao mês" : "Ver"}
          </button>
        </p>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Nenhum pedido encontrado.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {visible.map((o) => {
            const d = new Date(o.createdAt);
            const when =
              d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) +
              " " +
              d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
            const waHref = waLink(o.clientPhone);
            const iconBtn =
              "tap grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-30";
            return (
              <div
                key={o.id}
                role="button"
                aria-label={`Abrir pedido ${orderCode(o)}`}
                tabIndex={0}
                onClick={() => openOrder(o)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openOrder(o);
                  }
                }}
                className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-[#222931] px-4 py-3 transition first:border-t-0 hover:bg-white/[0.025] lg:grid-cols-[270px_minmax(0,1fr)_132px_132px] lg:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center self-start rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7] lg:self-auto">
                    {initials(orderDisplayName(o))}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-foreground">
                      {orderDisplayName(o)}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
                      <span className="inline-flex" onClick={(e) => e.stopPropagation()}>
                        <OrderStatusPicker
                          orderId={o.id}
                          status={o.status}
                          trackingCode={o.trackingCode}
                          orderLabel={`Pedido ${orderCode(o)} · ${orderDisplayName(o)}`}
                          plain
                        />
                      </span>
                      <span className="num whitespace-nowrap">· {when}</span>
                      {o.freightPending && (
                        <span className="font-semibold text-warning">Frete a combinar</span>
                      )}
                    </div>
                    <OrderMarks order={o} className="mt-2 lg:hidden" small />
                  </div>
                </div>
                <OrderMarks order={o} className="hidden lg:flex" />
                <div className="flex flex-col items-end gap-2 self-stretch lg:contents">
                  <span className="num whitespace-nowrap pt-0.5 text-right text-[15px] font-extrabold text-foreground lg:pt-0 lg:text-base">
                    {brl(o.total)}
                  </span>
                  <div
                    className="-mr-2 mt-auto flex items-center justify-end gap-0.5 lg:mr-0 lg:mt-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMessagePix(false);
                        setMessageFor(o);
                      }}
                      title="Mensagens prontas"
                      aria-label="Mensagens prontas do WhatsApp"
                      className={cn(iconBtn, "text-success hover:bg-success/15 hover:text-success")}
                    >
                      <MessageCircle className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      className={cn(iconBtn, "hidden sm:grid")}
                      title="Copiar link do pedido"
                      aria-label="Copiar link do pedido"
                      disabled={!o.secureToken}
                      onClick={() => void copyLink(o)}
                    >
                      <Link className="h-[18px] w-[18px]" />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button type="button" className={iconBtn} aria-label="Mais ações">
                          <MoreHorizontal className="h-[18px] w-[18px]" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        {waHref && (
                          <DropdownMenuItem asChild>
                            <a href={waHref} target="_blank" rel="noopener noreferrer">
                              <MessageCircle className="mr-2 h-4 w-4" /> Abrir conversa
                            </a>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          disabled={!o.secureToken}
                          onClick={() => void copyLink(o)}
                        >
                          <Link className="mr-2 h-4 w-4" /> Copiar link do pedido
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setViewing(o)}>
                          <Eye className="mr-2 h-4 w-4" /> Ver separação
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setEditing(o)}>
                          <Pencil className="mr-2 h-4 w-4" /> Editar pedido
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setHistoryFor(o)}>
                          <History className="mr-2 h-4 w-4" /> Histórico
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setToDelete(o)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" /> Excluir pedido
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {linkOrder && (
        <OrderLinkDialog order={linkOrder} open={!!linkOrder} onClose={() => setLinkOrder(null)} />
      )}

      <OrderFormDialog
        open={creating}
        onClose={() => {
          setCreating(false);
          setCreateFor(null);
        }}
        mode="create"
        initial={null}
        presetClient={createFor}
        products={products}
        clients={clients}
        onSubmit={handleCreateSubmit}
      />

      <OrderFormDialog
        open={!!editing}
        onClose={() => setEditing(null)}
        mode="edit"
        initial={editing}
        products={products}
        clients={clients}
        onSubmit={async (input) => {
          if (!editing) return;
          try {
            const ajuste = await update.mutateAsync({ id: editing.id, input });
            setEditing(null);
            if (ajuste.falta > 0) {
              // Ficou mais caro depois de pago: pago em parte; abre a mensagem com o Pix da diferença.
              toast.success(`Pedido atualizado · falta pagar ${brl(ajuste.falta)}`);
              const novo: Order = {
                ...editing,
                total: ajuste.paid + ajuste.falta,
                paymentReceived: false,
                paidAmount: ajuste.paid,
              };
              setTimeout(() => {
                setMessagePix(true);
                setMessageFor(novo);
              }, 400);
            } else if (ajuste.sobra > 0) {
              toast.success(
                `Pedido atualizado · sobra ${brl(ajuste.sobra)} para devolver ao cliente`,
              );
            } else {
              toast.success("Pedido atualizado");
            }
          } catch (e: any) {
            console.error("Erro ao editar pedido:", e);
            toast.error(friendlyError(e, "Falha ao salvar"));
            throw e;
          }
        }}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pedido?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação é permanente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <OrderMessageDialog
        open={!!messageFor}
        order={messageFor}
        pixLink={messagePix}
        onClose={() => setMessageFor(null)}
      />

      <OrderHistoryDialog
        open={!!historyFor}
        order={historyFor}
        onClose={() => setHistoryFor(null)}
      />

      <OrderSummaryDialog
        open={!!viewing}
        order={viewing}
        client={
          viewing ? ((clients as Client[]).find((c) => c.id === viewing.clientId) ?? null) : null
        }
        settings={appSettings}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}
