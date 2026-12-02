import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarDays, CheckCircle2, Clock, ArrowRight, Hourglass, Sparkles } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { brl } from "@/utils/format";
import { computeOrderProfit, hasAmpouleVariant, isOrderCompleted, type Order, type Product } from "@/types";
import { followUpStatus } from "@/utils/followup";
import { useProducts, useClients, useOrders } from "@/hooks/useDb";
import { cn } from "@/lib/utils";

const LOW_STOCK = 3;

function trendPct(cur: number, prev: number) {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 100);
}

/** Cor do ponto de cada situação do pedido (mesmas cores do restante do painel). */
const STATUS_DOT: Record<string, { label: string; color: string }> = {
  pending: { label: "Aguardando", color: "#fb923c" },
  waiting_client: { label: "Aguardando", color: "#fb923c" },
  confirmed: { label: "Confirmado", color: "#4c9aff" },
  delivering: { label: "Motoboy", color: "#a78bfa" },
  delivered: { label: "Entregue", color: "#36d98b" },
  dispatched: { label: "Despachado", color: "#2dd4bf" },
  cancelled: { label: "Cancelado", color: "#ff6464" },
};

function StatusDot({ status }: { status: string }) {
  const s = STATUS_DOT[status] ?? STATUS_DOT.pending;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold" style={{ color: s.color }}>
      <span className="h-[7px] w-[7px] rounded-full" style={{ backgroundColor: s.color }} />
      {s.label}
    </span>
  );
}

/** Um dos 4 números da faixa do mês. */
function MonthNumber({
  label,
  value,
  trend,
  prevName,
  note,
}: {
  label: string;
  value: string;
  trend?: number | null;
  prevName?: string;
  note?: string;
}) {
  return (
    <div className="min-w-0 px-4 py-4 sm:px-5">
      <p className="text-xs text-muted-foreground sm:text-[13px]">{label}</p>
      <p className="num mt-1 truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">{value}</p>
      <p className="mt-1 truncate text-xs">
        {note ? (
          <span className="text-muted-foreground">{note}</span>
        ) : trend == null ? (
          <span className="text-muted-foreground">Sem mês anterior</span>
        ) : (
          <>
            <span className={cn("font-semibold", trend >= 0 ? "text-success" : "text-destructive")}>
              {trend >= 0 ? "↑" : "↓"} {Math.abs(trend)}%
            </span>
            <span className="ml-1 text-muted-foreground">vs. {prevName}</span>
          </>
        )}
      </p>
    </div>
  );
}

/** Vendas por dia: calendário do mês, cor mais forte = mais vendas (como era antes). */
const HEAT_LEVELS = [
  "bg-muted/40 text-muted-foreground",
  "bg-primary/25 text-foreground",
  "bg-primary/45 text-foreground",
  "bg-primary/70 text-primary-foreground",
  "bg-primary text-primary-foreground",
];
function heatLevel(v: number, max: number) {
  if (v <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((v / max) * 4)));
}

function HeatCalendar({ values, firstWeekday }: { values: number[]; firstWeekday: number }) {
  const max = Math.max(0, ...values);
  const cells: (number | null)[] = [...Array.from({ length: firstWeekday }, () => null), ...values.map((_, i) => i)];
  while (cells.length % 7) cells.push(null);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <div key={d} className="pb-1 text-center text-[11px] font-semibold text-muted-foreground sm:text-xs">
            {d}
          </div>
        ))}
        {cells.map((i, k) =>
          i === null ? (
            <div key={k} className="h-9 rounded-lg bg-muted/15 sm:h-11" />
          ) : (
            <div
              key={k}
              title={`${String(i + 1).padStart(2, "0")}: ${brl(values[i])}`}
              className={cn(
                "num grid h-9 place-items-center rounded-lg text-xs font-semibold sm:h-11 sm:text-sm",
                HEAT_LEVELS[heatLevel(values[i], max)],
              )}
            >
              {i + 1}
            </div>
          ),
        )}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
        menos
        {HEAT_LEVELS.map((cl, i) => (
          <span key={i} className={cn("h-3 w-3 rounded", cl.split(" ")[0])} />
        ))}
        mais
      </div>
    </div>
  );
}

type Alert = { color: string; title: string; desc: string; to: string; action: string };

export function DashboardTab() {
  const navigate = useNavigate();
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: orders = [] } = useOrders();

  const now = new Date();
  const currentKey = `${now.getFullYear()}-${now.getMonth()}`;
  const [selKey, setSelKey] = useState(currentKey);
  const monthKeys = Array.from(
    new Set([
      currentKey,
      ...orders.map((o) => {
        const d = new Date(o.createdAt);
        return `${d.getFullYear()}-${d.getMonth()}`;
      }),
    ]),
  ).sort((a, b) => {
    const [ay, am] = a.split("-").map(Number);
    const [by, bm] = b.split("-").map(Number);
    return by * 12 + bm - (ay * 12 + am);
  });
  const labelOf = (k: string) => {
    const [ky, km] = k.split("-").map(Number);
    const s = new Date(ky, km, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }).replace(" de ", " ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const [y, m] = selKey.split("-").map(Number);
  const monthStart = new Date(y, m, 1).getTime();
  const nextStart = new Date(y, m + 1, 1).getTime();
  const prevStart = new Date(y, m - 1, 1).getTime();
  const days = new Date(y, m + 1, 0).getDate();
  const monthName = new Date(y, m, 1).toLocaleDateString("pt-BR", { month: "long" });
  const prevName = new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long" });

  const inRange = (o: Order, a: number, b: number) => o.createdAt >= a && o.createdAt < b;
  const monthOrders = orders.filter((o) => inRange(o, monthStart, nextStart));
  const prevOrders = orders.filter((o) => inRange(o, prevStart, monthStart));
  const valid = (list: Order[]) => list.filter((o) => o.status !== "cancelled");

  const profitOf = (o: Order) => computeOrderProfit(o, products).profit;

  const revenue = valid(monthOrders).reduce((s, o) => s + o.total, 0);
  const prevRevenue = valid(prevOrders).reduce((s, o) => s + o.total, 0);
  const delivered = monthOrders.filter((o) => isOrderCompleted(o.status));
  const profit = delivered.reduce((s, o) => s + profitOf(o), 0);
  const prevProfit = prevOrders.filter((o) => isOrderCompleted(o.status)).reduce((s, o) => s + profitOf(o), 0);

  const revDaily = Array.from({ length: days }, () => 0);
  for (const o of valid(monthOrders)) revDaily[new Date(o.createdAt).getDate() - 1] += o.total;

  const validMonth = valid(monthOrders);
  const ticket = validMonth.length ? revenue / validMonth.length : 0;
  const uniqueClients = new Set(validMonth.map((o) => o.clientPhone || o.clientName)).size;
  const newClients = clients.filter((c) => c.createdAt >= monthStart && c.createdAt < nextStart).length;

  const followUps = orders.filter((o) => {
    const s = followUpStatus(o as Order);
    return s === "due" || s === "overdue";
  }).length;
  const waitingList = orders.filter((o) => o.status === "waiting_client" || o.status === "pending");
  const waiting = waitingList.length;
  const onRoute = orders.filter((o) => o.status === "delivering").length;
  const lowStock = products.filter(
    (p) => p.available && typeof p.stockQuantity === "number" && p.stockQuantity <= LOW_STOCK,
  );
  const plural = (n: number, s: string, p: string) => (n === 1 ? s : p);

  const alerts = [
    waiting > 0 && {
      color: "#fb923c",
      title: `${waiting} ${plural(waiting, "pedido em aberto", "pedidos em aberto")}`,
      desc:
        waiting === 1 && waitingList[0].clientName.trim()
          ? `${waitingList[0].clientName.split(/\s+/).slice(0, 2).join(" ")} · ${brl(waitingList[0].total)}`
          : "Esperando confirmação do cliente",
      to: "/admin/pedidos",
      action: "Abrir",
    },
    onRoute > 0 && {
      color: "#a78bfa",
      title: `${onRoute} ${plural(onRoute, "entrega no motoboy", "entregas no motoboy")}`,
      desc: "Acompanhe na rota do dia",
      to: "/admin/rotas",
      action: "Ver rota",
    },
    followUps > 0 && {
      color: "#4c9aff",
      title: `${followUps} ${plural(followUps, "follow-up para hoje", "follow-ups para hoje")}`,
      desc: "Clientes para entrar em contato",
      to: "/admin/follow-ups",
      action: "Chamar",
    },
    lowStock.length > 0 && {
      color: "#ff6464",
      title: `${lowStock.length} ${plural(lowStock.length, "produto com estoque baixo", "produtos com estoque baixo")}`,
      desc: lowStock
        .slice(0, 2)
        .map((p) => `${p.name} (${p.stockQuantity})`)
        .join(", "),
      to: "/admin/produtos",
      action: "Ver",
    },
  ].filter(Boolean) as Alert[];

  const recent = [...monthOrders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
  const box = "min-w-0 rounded-xl border border-border bg-card";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Início
        </h1>
        <Select value={selKey} onValueChange={setSelKey}>
          <SelectTrigger className="h-[38px] w-auto gap-2 rounded-[10px] border-border bg-card px-3 text-sm font-medium text-foreground">
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            <SelectValue>{labelOf(selKey)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {monthKeys.map((k) => (
              <SelectItem key={k} value={k}>
                {labelOf(k)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <section
        className={cn(
          box,
          "grid grid-cols-2 lg:grid-cols-4 [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t lg:[&>*:nth-child(n+2)]:border-l lg:[&>*:nth-child(n+3)]:border-t-0 [&>*]:border-border",
        )}
      >
        <MonthNumber
          label="Receita do mês"
          value={brl(revenue)}
          trend={trendPct(revenue, prevRevenue)}
          prevName={prevName}
        />
        <MonthNumber
          label="Lucro entregue"
          value={brl(profit)}
          trend={trendPct(profit, prevProfit)}
          prevName={prevName}
        />
        <MonthNumber
          label="Pedidos"
          value={String(monthOrders.length)}
          trend={trendPct(monthOrders.length, prevOrders.length)}
          prevName={prevName}
        />
        <MonthNumber
          label="Ticket médio"
          value={brl(ticket)}
          note={`${uniqueClients} ${plural(uniqueClients, "cliente", "clientes")} · ${newClients} ${plural(newClients, "novo", "novos")}`}
        />
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className={cn(box, "p-4 sm:p-5")}>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="text-[15px] font-bold text-foreground">Vendas por dia</h2>
              <span className="text-xs text-muted-foreground">{monthName}</span>
            </div>
            <HeatCalendar values={revDaily} firstWeekday={new Date(y, m, 1).getDay()} />
          </section>

          <section className={box}>
            <div className="flex items-center justify-between px-4 pb-2 pt-4 sm:px-5">
              <h2 className="text-[15px] font-bold text-foreground">Últimos pedidos</h2>
              <Link to="/admin/pedidos" className="text-[13px] font-bold text-primary hover:underline">
                Ver todos
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="px-4 pb-6 pt-2 text-sm text-muted-foreground sm:px-5">Nenhum pedido neste mês.</p>
            ) : (
              <ul className="pb-1">
                {recent.map((o) => (
                  <li key={o.id} className="border-t border-border/60 first:border-t-0">
                    <button
                      type="button"
                      onClick={() => navigate({ to: "/admin/pedidos/$orderId", params: { orderId: o.id } })}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-accent/40 sm:px-5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-foreground">
                          {o.clientName.trim()
                            ? o.clientName.split(/\s+/).slice(0, 3).join(" ")
                            : `#${o.id.slice(0, 8).toUpperCase()}`}
                        </span>
                        <span className="num flex items-center gap-1.5 text-xs text-muted-foreground">
                          {new Date(o.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}{" "}
                          {new Date(o.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} ·
                          <StatusDot status={o.status} />
                        </span>
                      </span>
                      <span className="num shrink-0 text-sm font-bold text-foreground">{brl(o.total)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <section className={box}>
            <h2 className="px-4 pb-2 pt-4 text-[15px] font-bold text-foreground sm:px-5">Precisa da sua atenção</h2>
            {alerts.length === 0 ? (
              <div className="flex items-center gap-3 px-4 pb-5 pt-2 sm:px-5">
                <Sparkles className="h-5 w-5 shrink-0 text-success" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Tudo em dia</p>
                  <p className="text-xs text-muted-foreground">Nenhuma pendência agora.</p>
                </div>
              </div>
            ) : (
              <ul className="pb-1">
                {alerts.map((a) => (
                  <li key={a.title} className="border-t border-border/60 first:border-t-0">
                    <Link
                      to={a.to as any}
                      className="flex items-center gap-3 px-4 py-3 transition hover:bg-accent/40 sm:px-5"
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: a.color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-foreground">{a.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{a.desc}</span>
                      </span>
                      <span className="shrink-0 text-[13px] font-bold text-primary">{a.action}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <MonthRanking orders={validMonth} products={products} monthName={monthName} />
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const map: Record<string, { label: string; tone: string; icon?: any; color: string; bg: string; border: string }> = {
    pending: {
      label: "Pendente",
      tone: "warn",
      icon: Hourglass,
      color: "#f5b800",
      bg: "#f5b800/10",
      border: "#f5b800/20",
    },
    waiting_client: {
      label: "Aguardando",
      tone: "warn",
      icon: Clock,
      color: "#fb923c",
      bg: "#fb923c/10",
      border: "#fb923c/20",
    },
    confirmed: { label: "Confirmado", tone: "brand", color: "#4c9aff", bg: "#4c9aff/10", border: "#4c9aff/20" },
    delivering: { label: "Motoboy", tone: "violet", color: "#a78bfa", bg: "#a78bfa/10", border: "#a78bfa/20" },
    delivered: {
      label: "Entregue",
      tone: "success",
      icon: CheckCircle2,
      color: "#36d98b",
      bg: "#36d98b/10",
      border: "#36d98b/20",
    },
    dispatched: {
      label: "Despachado",
      tone: "success",
      icon: CheckCircle2,
      color: "#2dd4bf",
      bg: "#2dd4bf/10",
      border: "#2dd4bf/20",
    },
    cancelled: { label: "Cancelado", tone: "danger", color: "#ff6464", bg: "#ff6464/10", border: "#ff6464/20" },
  };
  const it = map[status] ?? map.pending;
  const Icon = it.icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-widest",
        className,
      )}
      style={{
        color: it.color,
        backgroundColor: it.bg.replace("/10", "1a"), // Convert hex alpha
        borderColor: it.border.replace("/20", "33"),
      }}
    >
      {Icon && <Icon className="h-3 w-3" />} {it.label}
    </span>
  );
}

type RankRow = { key: string; name: string; qty: number; boxes: number; ampoules: number };

/** Unidades vendidas por produto nos pedidos do mês (sem os cancelados). */
function rankProducts(orders: Order[], products: Product[]): RankRow[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = new Map<string, RankRow>();
  for (const o of orders) {
    for (const it of o.items) {
      const qty = Number(it.quantity) || 0;
      if (qty <= 0) continue;
      const p = it.productId ? byId.get(it.productId) : undefined;
      const key = it.productId || it.name;
      const row = rows.get(key) ?? {
        key,
        name: p?.name ?? it.name.replace(/\s*·\s*(Caixa|Ampola)$/i, ""),
        qty: 0,
        boxes: 0,
        ampoules: 0,
      };
      row.qty += qty;
      if (it.variant === "unit" && p && hasAmpouleVariant(p)) row.ampoules += qty;
      else row.boxes += qty;
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
}

const RANK_COLORS = ["text-[#f2c14e]", "text-[#c3ccd6]", "text-[#d08a52]"];

function MonthRanking({ orders, products, monthName }: { orders: Order[]; products: Product[]; monthName: string }) {
  const [all, setAll] = useState(false);
  const rows = rankProducts(orders, products);
  const shown = all ? rows : rows.slice(0, 5);
  const max = Math.max(1, ...rows.map((r) => r.qty));
  const split = (r: RankRow) =>
    [r.boxes ? `${r.boxes} cx` : "", r.ampoules ? `${r.ampoules} amp` : ""].filter(Boolean).join(" + ");
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-foreground">Mais vendidos</h2>
          <p className="text-xs text-muted-foreground">Unidades em {monthName}</p>
        </div>
        {rows.length > 5 && (
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 text-[13px] font-bold text-primary hover:underline"
          >
            {all ? "Ver menos" : "Ver todos"} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma venda neste mês.</p>
      ) : (
        <ol className="space-y-1">
          {shown.map((r, i) => (
            <li
              key={r.key}
              className="grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] px-2 py-2 transition hover:bg-secondary/30"
            >
              <span className={cn("num text-center text-sm font-bold text-muted-foreground", RANK_COLORS[i])}>
                {i + 1}º
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">{r.name}</span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-secondary/60">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(r.qty / max) * 100}%` }} />
                </span>
              </span>
              <span className="num text-right">
                <span className="block whitespace-nowrap text-sm font-bold text-foreground">
                  {r.qty} {r.qty === 1 ? "venda" : "vendas"}
                </span>
                <span className="block whitespace-nowrap text-[11px] text-muted-foreground">{split(r)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
