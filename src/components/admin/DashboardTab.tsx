import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  AlarmClock,
  Package,
  ShoppingCart,
  Users,
  Clock,
  CheckCircle2,
  TrendingUp,
  CalendarDays,
  Wallet,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Hourglass,
  Receipt,
  UserPlus,
  Sparkles,
  ChevronRight,
} from "lucide-react";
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

function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  const w = 100,
    h = 32;
  const pts = values
    .map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - (v / max) * (h - 4) - 2}`)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={cn("h-8 w-24 text-primary", className)}
      aria-hidden
    >
      <polyline
        points={pts}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function AreaChart({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 1000,
    h = 220;
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * w;
  const y = (v: number) => h - (v / max) * (h - 16) - 8;
  const line = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(v)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  return (
    <div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="h-56 w-full text-primary"
        aria-label="Receita diária"
      >
        <defs>
          <linearGradient id="dashArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1="0"
            x2={w}
            y1={h * f}
            y2={h * f}
            className="stroke-border"
            strokeDasharray="4 6"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={area} fill="url(#dashArea)" />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="num mt-2 flex justify-between text-[10px] text-muted-foreground">
        {values.map((_, i) =>
          i % 5 === 0 || i === values.length - 1 ? <span key={i}>{String(i + 1).padStart(2, "0")}</span> : null,
        )}
      </div>
    </div>
  );
}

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
      <div className="mb-2 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
        menos{" "}
        {HEAT_LEVELS.map((c, i) => (
          <span key={i} className={cn("h-3 w-3 rounded", c.split(" ")[0])} />
        ))}{" "}
        mais
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <div key={d} className="pb-1 text-center text-[10px] font-medium text-muted-foreground sm:text-xs">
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
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  trend,
  spark,
}: {
  icon: any;
  label: string;
  value: string;
  trend: number | null;
  spark: number[];
}) {
  return (
    <div className="glass rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/15 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
      <div className="num mt-4 text-2xl font-bold tracking-tight text-foreground">{value}</div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="text-xs">
          {trend === null ? (
            <span className="text-muted-foreground">Mês atual</span>
          ) : (
            <>
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-semibold",
                  trend >= 0 ? "text-success" : "text-destructive",
                )}
              >
                {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {trend >= 0 ? "+" : ""}
                {trend}%
              </span>
              <span className="ml-1 block text-muted-foreground">vs. mês anterior</span>
            </>
          )}
        </div>
        <Sparkline values={spark} />
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-secondary/30 p-4">
      <Icon className="h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="num truncate text-lg font-bold text-foreground">{value}</p>
      </div>
    </div>
  );
}

const ORDER_PILL: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pendente", cls: "bg-warning/15 text-warning" },
  waiting_client: { label: "Aguardando", cls: "bg-warning/15 text-warning" },
  confirmed: { label: "Confirmado", cls: "bg-primary/15 text-primary" },
  delivering: { label: "Motoboy", cls: "bg-primary/15 text-primary" },
  delivered: { label: "Entregue", cls: "bg-success/15 text-success" },
  dispatched: { label: "Transportadora", cls: "bg-success/15 text-success" },
  cancelled: { label: "Cancelado", cls: "bg-destructive/15 text-destructive" },
};

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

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

  const daily = (fn: (o: Order) => number, list: Order[]) => {
    const arr = Array.from({ length: days }, () => 0);
    for (const o of list) arr[new Date(o.createdAt).getDate() - 1] += fn(o);
    return arr;
  };
  const revDaily = daily((o) => o.total, valid(monthOrders));
  const profitDaily = daily(profitOf, delivered);
  const countDaily = daily(() => 1, monthOrders);

  const validMonth = valid(monthOrders);
  const ticket = validMonth.length ? revenue / validMonth.length : 0;
  const uniqueClients = new Set(validMonth.map((o) => o.clientPhone || o.clientName)).size;
  const unitsSold = validMonth.reduce((s, o) => s + o.items.reduce((a, it) => a + it.quantity, 0), 0);
  const newClients = clients.filter((c) => c.createdAt >= monthStart && c.createdAt < nextStart).length;

  const followUps = orders.filter((o) => {
    const s = followUpStatus(o as Order);
    return s === "due" || s === "overdue";
  }).length;
  const waiting = orders.filter((o) => o.status === "waiting_client").length;
  const lowStock = products.filter(
    (p) => p.available && typeof p.stockQuantity === "number" && p.stockQuantity <= LOW_STOCK,
  );

  const alerts = [
    followUps > 0 && {
      icon: AlarmClock,
      tone: "bg-primary text-primary-foreground",
      title: `${followUps} follow-up${followUps > 1 ? "s" : ""} pendente${followUps > 1 ? "s" : ""}`,
      desc: "Clientes para entrar em contato.",
      to: "/admin/follow-ups",
    },
    waiting > 0 && {
      icon: Hourglass,
      tone: "bg-warning text-primary-foreground",
      title: `${waiting} pedido${waiting > 1 ? "s" : ""} aguardando cliente`,
      desc: "Esperando confirmação do cliente.",
      to: "/admin/pedidos",
    },
    lowStock.length > 0 && {
      icon: Package,
      tone: "bg-destructive text-destructive-foreground",
      title: `${lowStock.length} produto${lowStock.length > 1 ? "s" : ""} com estoque baixo`,
      desc: lowStock
        .slice(0, 2)
        .map((p) => `${p.name} (${p.stockQuantity})`)
        .join(", "),
      to: "/admin/produtos",
    },
  ].filter(Boolean) as { icon: any; tone: string; title: string; desc: string; to: string }[];

  const recent = [...monthOrders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Select value={selKey} onValueChange={setSelKey}>
          <SelectTrigger className="h-11 w-auto min-w-[200px] gap-3 rounded-xl border-border bg-card px-4 text-sm font-medium text-foreground">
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
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-6">
          <section className="grid gap-4 md:grid-cols-3">
            <Kpi
              icon={TrendingUp}
              label="Receita bruta"
              value={brl(revenue)}
              trend={trendPct(revenue, prevRevenue)}
              spark={revDaily}
            />
            <Kpi
              icon={Wallet}
              label="Lucro entregue"
              value={brl(profit)}
              trend={trendPct(profit, prevProfit)}
              spark={profitDaily}
            />
            <Kpi
              icon={ShoppingCart}
              label="Pedidos do mês"
              value={String(monthOrders.length)}
              trend={trendPct(monthOrders.length, prevOrders.length)}
              spark={countDaily}
            />
          </section>

          <div className="xl:hidden">
            <AttentionCard alerts={alerts} />
          </div>

          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-bold text-foreground">Receita diária</h2>
            <p className="mb-4 text-sm text-muted-foreground">Evolução da receita ao longo do mês.</p>
            <HeatCalendar values={revDaily} firstWeekday={new Date(y, m, 1).getDay()} />
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat icon={Receipt} label="Ticket médio" value={brl(ticket)} />
              <Stat icon={Users} label="Clientes únicos" value={String(uniqueClients)} />
              <Stat icon={Package} label="Produtos vendidos" value={String(unitsSold)} />
              <Stat icon={UserPlus} label="Novos clientes" value={String(newClients)} />
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-6">
          <div className="hidden xl:block">
            <AttentionCard alerts={alerts} />
          </div>

          <MonthRanking
            orders={validMonth}
            products={products}
            monthName={new Date(y, m, 1).toLocaleDateString("pt-BR", { month: "long" })}
          />

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-bold text-foreground">Últimos pedidos</h3>
              <Link
                to="/admin/pedidos"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Ver todos <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhum pedido neste mês.</p>
            ) : (
              <>
                <ul className="space-y-2 sm:hidden">
                  {recent.map((o) => {
                    const pill = ORDER_PILL[o.status] ?? ORDER_PILL.pending;
                    const name = o.clientName.trim()
                      ? o.clientName.split(/\s+/).slice(0, 2).join(" ")
                      : "Aguardando cliente";
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          onClick={() => navigate({ to: "/admin/pedidos/$orderId", params: { orderId: o.id } })}
                          className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl bg-secondary/30 p-3 text-left"
                        >
                          <span className="min-w-0 truncate text-sm font-semibold text-foreground">{name}</span>
                          <span className="num shrink-0 text-sm font-bold text-foreground">{brl(o.total)}</span>
                          <span className="num min-w-0 truncate text-xs text-muted-foreground">
                            #{o.id.slice(0, 4).toUpperCase()} · {new Date(o.createdAt).toLocaleDateString("pt-BR")}
                          </span>
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium",
                              pill.cls,
                            )}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {pill.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="text-xs text-muted-foreground">
                        <th className="pb-3 font-medium">#Pedido</th>
                        <th className="pb-3 font-medium">Cliente</th>
                        <th className="pb-3 font-medium">Data</th>
                        <th className="pb-3 font-medium">Status</th>
                        <th className="pb-3 text-right font-medium">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((o) => {
                        const pill = ORDER_PILL[o.status] ?? ORDER_PILL.pending;
                        const go = () => navigate({ to: "/admin/pedidos/$orderId", params: { orderId: o.id } });
                        return (
                          <tr key={o.id} onClick={go} className="cursor-pointer transition hover:bg-secondary/40">
                            <td className="num py-2.5 pr-2 font-bold text-foreground">
                              #{o.id.slice(0, 4).toUpperCase()}
                            </td>
                            <td className="max-w-[110px] truncate py-2.5 pr-2 text-foreground">
                              {o.clientName.trim()
                                ? o.clientName.split(/\s+/).slice(0, 2).join(" ")
                                : `#${o.id.slice(0, 8).toUpperCase()}`}
                            </td>
                            <td className="num py-2.5 pr-2 text-muted-foreground">
                              {new Date(o.createdAt).toLocaleDateString("pt-BR")}
                            </td>
                            <td className="py-2.5 pr-2">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium",
                                  pill.cls,
                                )}
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                {pill.label}
                              </span>
                            </td>
                            <td className="num whitespace-nowrap py-2.5 text-right text-foreground">{brl(o.total)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function AttentionCard({ alerts }: { alerts: { icon: any; tone: string; title: string; desc: string; to: string }[] }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-3 px-1 text-base font-bold text-foreground">Precisa da sua atenção</h3>
      {alerts.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl bg-secondary/30 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-success/15 text-success">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold text-foreground">Tudo em dia</p>
            <p className="text-xs text-muted-foreground">Nenhuma pendência agora.</p>
          </div>
        </div>
      ) : (
        <ul className="space-y-2">
          {alerts.map((a) => (
            <li key={a.title}>
              <Link
                to={a.to as any}
                className="flex items-center gap-3 rounded-xl bg-secondary/30 p-3 transition hover:bg-secondary/60"
              >
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", a.tone)}>
                  <a.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">{a.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{a.desc}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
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
      label: "Transportadora",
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
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-foreground">Mais vendidos do mês</h3>
          <p className="text-sm text-muted-foreground">Unidades vendidas em {monthName}</p>
        </div>
        {rows.length > 5 && (
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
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
              className="grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-secondary/30"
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
