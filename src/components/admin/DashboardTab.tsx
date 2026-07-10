import { AlarmClock, Package, ShoppingCart, Users, Clock, CheckCircle2, TrendingUp, ArrowUpRight, Wallet } from "lucide-react";
import { brl, formatDate } from "@/utils/format";
import { productProfit, type Product, type Order } from "@/types";
import { followUpStatus } from "@/utils/followup";
import { useProducts, useClients, useOrders, useExpenses } from "@/hooks/useDb";

function StatCard({
  icon: Icon, label, value, accent = "brand", hint,
}: {
  icon: any; label: string; value: string | number;
  accent?: "brand" | "leaf" | "warn" | "gold" | "alert"; hint?: string;
}) {
  const tint =
    accent === "leaf" ? "bg-leaf-soft text-leaf ring-leaf/25"
    : accent === "warn" ? "bg-amber-50 text-amber-700 ring-amber-200"
    : accent === "gold" ? "bg-gold-soft text-gold ring-gold/25"
    : accent === "alert" ? "bg-red-50 text-red-700 ring-red-200"
    : "bg-primary/10 text-primary ring-primary/20";
  const bar =
    accent === "leaf" ? "bg-leaf"
    : accent === "warn" ? "bg-amber-500"
    : accent === "gold" ? "bg-gold"
    : accent === "alert" ? "bg-destructive"
    : "bg-primary";
  return (
    <div className="surface surface-hover relative overflow-hidden p-5">
      <span className={`absolute inset-y-0 left-0 w-[3px] ${bar} opacity-80`} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="eyebrow">{label}</div>
          <div className="num mt-3 text-[30px] font-semibold leading-none tracking-tight text-foreground">{value}</div>
          {hint && <div className="mt-2.5 text-[12px] leading-snug text-muted-foreground">{hint}</div>}
        </div>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${tint}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

export function DashboardTab() {
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: orders = [] } = useOrders();
  const { data: expenses = [] } = useExpenses();

  const pending = orders.filter((o) => o.status === "pending").length;
  const active = products.filter((p) => p.available && p.publicVisible).length;
  const revenue = orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
  const profit = orders.filter((o) => o.status === "completed").reduce((s, o) => {
    return s + o.items.reduce((acc, it) => {
      const p = products.find((x) => x.id === it.productId);
      const unit = p ? productProfit(p) : 0;
      return acc + unit * it.quantity;
    }, 0);
  }, 0);
  const followUpsDue = orders.filter((o) => {
    const s = followUpStatus(o as Order);
    return s === "due" || s === "overdue";
  }).length;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const expensesMonth = expenses
    .filter((e) => new Date(e.purchasedAt).getTime() >= monthStart)
    .reduce((s, e) => s + e.totalValue, 0);
  const netMonth = revenue - expensesMonth;

  return (
    <div className="space-y-8">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Clientes" value={clients.length} hint={clients.length === 0 ? "Cadastre o primeiro cliente" : "Base ativa registrada"} />
        <StatCard icon={Package} label="Produtos ativos" value={active} accent="leaf" hint={`${products.length} no catálogo`} />
        <StatCard icon={ShoppingCart} label="Pedidos" value={orders.length} hint={`${brl(revenue)} em receita bruta`} />
        <StatCard icon={AlarmClock} label="Follow-ups" value={followUpsDue} accent="warn" hint="Contatos pendentes hoje" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard icon={Wallet} label="Despesas do mês" value={brl(expensesMonth)} accent="alert" hint={`${expenses.length} lançamentos totais`} />
        <StatCard icon={TrendingUp} label="Resultado bruto do mês" value={brl(netMonth)} accent={netMonth >= 0 ? "leaf" : "alert"} hint="Receita − despesas" />
        <StatCard icon={CheckCircle2} label="Lucro em pedidos concluídos" value={brl(profit)} accent="gold" hint="Considerando custo + frete" />
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="surface p-6 lg:col-span-2">
          <header className="panel-title">
            <div>
              <div className="eyebrow">Atividade</div>
              <h3 className="mt-1 font-display text-lg leading-tight tracking-tight">Últimos pedidos</h3>
            </div>
            <div className="flex items-stretch gap-5 text-right">
              <div>
                <div className="eyebrow">Receita</div>
                <div className="num mt-1 text-sm font-semibold text-foreground">{brl(revenue)}</div>
              </div>
              <div className="meta-divider" />
              <div>
                <div className="eyebrow">Lucro concluído</div>
                <div className="num mt-1 flex items-center justify-end gap-1 text-sm font-semibold text-leaf">
                  <TrendingUp className="h-3 w-3" /> {brl(profit)}
                </div>
              </div>
            </div>
          </header>
          {orders.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Nenhum pedido registrado ainda.</p>
          ) : (
            <ul className="divide-y divide-border/50">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {o.clientName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{o.clientName}</div>
                      <div className="num mt-0.5 text-[11px] text-muted-foreground">
                        {formatDate(o.createdAt)} · {o.items.length} {o.items.length === 1 ? "item" : "itens"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="num text-sm font-semibold text-foreground">{brl(o.total)}</div>
                    <StatusBadge status={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="surface p-6">
          <header className="panel-title">
            <div>
              <div className="eyebrow">Catálogo</div>
              <h3 className="mt-1 font-display text-lg leading-tight tracking-tight">Categorias</h3>
            </div>
            <span className="chip"><ArrowUpRight className="h-3 w-3" /> {products.length}</span>
          </header>
          <CategoryBars products={products} />
          <div className="surface-muted mt-6 flex items-center justify-between px-3 py-2.5 text-xs">
            <span className="text-muted-foreground">Pedidos pendentes</span>
            <span className="num flex items-center gap-1 font-semibold text-foreground">
              <Clock className="h-3 w-3" /> {pending}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

function CategoryBars({ products }: { products: Product[] }) {
  const map = new Map<string, number>();
  for (const p of products) map.set(p.category, (map.get(p.category) ?? 0) + 1);
  const total = products.length || 1;
  const rows = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (rows.length === 0)
    return <p className="text-sm text-muted-foreground">Cadastre produtos para ver dados.</p>;
  return (
    <ul className="space-y-3.5">
      {rows.map(([cat, n]) => (
        <li key={cat}>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">{cat}</span>
            <span className="num font-semibold text-muted-foreground">{n}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full gradient-brand transition-all" style={{ width: `${(n / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon?: any }> = {
    pending:    { label: "Pendente",        cls: "bg-amber-50 text-amber-700 ring-amber-200", icon: Clock },
    received:   { label: "Recebido",        cls: "bg-amber-50 text-amber-700 ring-amber-200", icon: Clock },
    confirmed:  { label: "Confirmado",      cls: "bg-primary/10 text-primary ring-primary/20" },
    separating: { label: "Em separação",    cls: "bg-sky-50 text-sky-700 ring-sky-200" },
    delivering: { label: "Saiu para entrega", cls: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
    delivered:  { label: "Entregue",        cls: "bg-leaf-soft text-leaf ring-leaf/20", icon: CheckCircle2 },
    completed:  { label: "Concluído",       cls: "bg-leaf-soft text-leaf ring-leaf/20", icon: CheckCircle2 },
    cancelled:  { label: "Cancelado",       cls: "bg-red-50 text-red-700 ring-red-200" },
  };
  const it = map[status] ?? map.pending;
  const Icon = it.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${it.cls}`}>
      {Icon && <Icon className="h-3 w-3" />} {it.label}
    </span>
  );
}

