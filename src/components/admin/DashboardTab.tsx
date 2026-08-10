import { Link } from "@tanstack/react-router";
import {
  AlarmClock, Package, ShoppingCart, Users, Clock, CheckCircle2, TrendingUp,
  Wallet, ArrowRight, Circle,
} from "lucide-react";
import { brl, formatDate } from "@/utils/format";
import { productProfit, type Product, type Order } from "@/types";
import { followUpStatus } from "@/utils/followup";
import { useProducts, useClients, useOrders, useExpenses } from "@/hooks/useDb";
import { HelpHint } from "@/components/admin/HelpHint";

function KpiCard({
  icon: Icon, label, value, hint, help, tone = "brand",
}: {
  icon: any; label: string; value: string | number; hint?: string; help?: string;
  tone?: "brand" | "success" | "warn" | "gold" | "danger";
}) {
  return (
    <div className="surface surface-hover relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="eyebrow flex items-center gap-1.5">
            {label}
            {help && <HelpHint text={help} />}
          </div>
          <div className="num mt-3 text-[28px] font-semibold leading-none tracking-tight text-foreground">
            {value}
          </div>
          {hint && <div className="mt-2 text-[12px] leading-snug text-muted-foreground">{hint}</div>}
        </div>
        <span className="icon-tile" data-tone={tone}>
          <Icon />
        </span>
      </div>
    </div>
  );
}

function MiniStat({ label, value, help }: { label: string; value: string; help?: string }) {
  return (
    <div className="min-w-0 flex-1 px-5 py-4">
      <div className="eyebrow flex items-center gap-1.5">
        {label}
        {help && <HelpHint text={help} />}
      </div>
      <div className="num mt-1.5 truncate text-[15px] font-semibold text-foreground">{value}</div>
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
  const profit = orders.filter((o) => o.status === "delivered").reduce((s, o) => {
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

  const steps = [
    { done: products.length > 0, label: "Cadastrar seus produtos", to: "products" as const, hint: "O preço principal é sempre o da caixa." },
    { done: clients.length > 0, label: "Registrar seus clientes", to: "clients" as const, hint: "Nome e WhatsApp já bastam para começar." },
    { done: orders.length > 0, label: "Criar o primeiro pedido", to: "orders" as const, hint: "O lucro é calculado automaticamente." },
    { done: expenses.length > 0, label: "Lançar as despesas do mês", to: "expenses" as const, hint: "Entra no resultado do mês." },
  ];
  const remaining = steps.filter((s) => !s.done);

  return (
    <div className="space-y-6">
      {/* Primary KPIs — o que importa todo dia */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={ShoppingCart} label="Pedidos" value={orders.length}
          hint={pending > 0 ? `${pending} aguardando confirmação` : "Nenhum pendente"}
          help="Total de pedidos registrados, incluindo os cancelados."
        />
        <KpiCard
          icon={TrendingUp} label="Receita bruta" value={brl(revenue)} tone="success"
          hint="Soma dos pedidos não cancelados"
          help="Valor total vendido, sem descontar custos nem despesas."
        />
        <KpiCard
          icon={CheckCircle2} label="Lucro entregue" value={brl(profit)} tone="gold"
          hint="Somente pedidos já entregues"
          help="Preço de venda menos custo do produto, apenas nos pedidos com status Entregue."
        />
        <KpiCard
          icon={AlarmClock} label="Follow-ups hoje" value={followUpsDue} tone="warn"
          hint={followUpsDue > 0 ? "Clientes esperando retorno" : "Tudo em dia"}
          help="Clientes cujo retorno programado já venceu ou vence hoje."
        />
      </section>

      {/* Secondary metrics — agrupadas numa faixa só, para reduzir poluição */}
      <section className="surface flex flex-wrap divide-x divide-border/50">
        <MiniStat label="Produtos ativos" value={`${active} de ${products.length}`} help="Produtos disponíveis e visíveis na loja." />
        <MiniStat label="Clientes" value={String(clients.length)} />
        <MiniStat label="Despesas do mês" value={brl(expensesMonth)} help="Compras lançadas a partir do dia 1º deste mês." />
        <MiniStat label="Resultado do mês" value={brl(netMonth)} help="Receita bruta menos as despesas do mês." />
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="surface self-start p-6 lg:col-span-2">
          <header className="panel-title">
            <div>
              <div className="eyebrow">Atividade</div>
              <h3 className="mt-1 font-display text-lg leading-tight tracking-tight">Últimos pedidos</h3>
            </div>
            <Link
              to="/admin" search={{ tab: "orders" }}
              className="chip transition hover:text-foreground"
            >
              Ver todos <ArrowRight className="h-3 w-3" />
            </Link>
          </header>
          {orders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground">Nenhum pedido registrado ainda.</p>
              <Link
                to="/admin" search={{ tab: "orders" }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-[12px] font-semibold text-primary-foreground"
              >
                Criar primeiro pedido <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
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
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="num text-sm font-semibold text-foreground">{brl(o.total)}</div>
                    <StatusBadge status={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5">
          <div className="surface p-6">
            <header className="panel-title">
              <div>
                <div className="eyebrow">Guia rápido</div>
                <h3 className="mt-1 font-display text-lg leading-tight tracking-tight">Próximos passos</h3>
              </div>
            </header>
            {remaining.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tudo configurado. Use <span className="text-foreground">Operação do Dia</span> para acompanhar as entregas.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {steps.map((s) => (
                  <li key={s.label}>
                    <Link
                      to="/admin" search={{ tab: s.to }}
                      className="surface-muted flex items-start gap-2.5 px-3 py-2.5 transition hover:border-primary/40"
                    >
                      {s.done
                        ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf" />
                        : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" />}
                      <span className="min-w-0">
                        <span className={`block text-[13px] font-medium ${s.done ? "text-muted-foreground line-through" : "text-foreground"}`}>
                          {s.label}
                        </span>
                        {!s.done && <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">{s.hint}</span>}
                      </span>
                    </Link>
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
              <span className="chip"><Package className="h-3 w-3" /> {products.length}</span>
            </header>
            <CategoryBars products={products} />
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
  const map: Record<string, { label: string; tone: string; icon?: any }> = {
    pending:    { label: "Pendente",          tone: "warn",    icon: Clock },
    confirmed:  { label: "Confirmado",        tone: "brand" },
    delivering: { label: "Saiu para entrega", tone: "violet" },
    delivered:  { label: "Entregue",          tone: "success", icon: CheckCircle2 },
    cancelled:  { label: "Cancelado",         tone: "danger" },
  };
  const it = map[status] ?? map.pending;
  const Icon = it.icon;
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full border border-white/10" style={{
      backgroundColor: it.tone === "success" ? "rgba(16, 185, 129, 0.15)" : it.tone === "warn" ? "rgba(245, 158, 11, 0.15)" : it.tone === "danger" ? "rgba(239, 68, 68, 0.15)" : it.tone === "violet" ? "rgba(139, 92, 246, 0.15)" : "rgba(59, 130, 246, 0.15)",
      color: it.tone === "success" ? "#6ee7b7" : it.tone === "warn" ? "#fcd34d" : it.tone === "danger" ? "#fca5a5" : it.tone === "violet" ? "#c4b5fd" : "#93c5fd"
    }}>
      {Icon && <Icon className="h-3 w-3" />} {it.label}
    </span>
  );
}
