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
  icon: Icon, label, value, hint, tone = "brand", trend
}: {
  icon: any; label: string; value: string | number; hint?: string; 
  tone?: "brand" | "success" | "warn" | "gold" | "danger";
  trend?: { val: string; pos: boolean };
}) {
  return (
    <div className="surface surface-hover group relative overflow-hidden p-6 transition-all duration-300">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/30">{label}</p>
          <div className="num mt-2 text-3xl font-bold tracking-tight text-white">
            {value}
          </div>
          <div className="mt-2 flex items-center gap-2">
            {trend && (
              <span className={`text-[10px] font-bold ${trend.pos ? 'text-emerald-400' : 'text-rose-400'}`}>
                {trend.pos ? '↑' : '↓'} {trend.val}
              </span>
            )}
            {hint && <span className="text-[11px] text-white/30">{hint}</span>}
          </div>
        </div>
        <div className="icon-tile !h-10 !w-10 !rounded-xl bg-white/[0.03] text-primary transition-colors group-hover:bg-white/[0.05]" data-tone={tone}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {/* Subtle top edge highlight */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="group min-w-0 flex-1 px-6 py-5 transition-colors hover:bg-white/[0.02]">
      <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/20">{label}</p>
      <div className="num mt-1 truncate text-base font-bold text-white/90">{value}</div>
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
    { done: products.length > 0, label: "Cadastrar seus produtos", to: "products" as const, hint: "A venda padrão é sempre por caixa." },
    { done: clients.length > 0, label: "Registrar seus clientes", to: "clients" as const, hint: "Nome e WhatsApp são o essencial." },
    { done: orders.length > 0, label: "Criar o primeiro pedido", to: "orders" as const, hint: "Use o formulário simplificado." },
    { done: expenses.length > 0, label: "Lançar as despesas", to: "expenses" as const, hint: "Para ver o lucro real do mês." },
  ];
  const remaining = steps.filter((s) => !s.done);

  return (
    <div className="space-y-6">
      {/* Primary KPIs — o que importa todo dia */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={ShoppingCart} label="Pedidos" value={orders.length}
          hint={pending > 0 ? `${pending} pendentes` : "Tudo em dia"}
          trend={{ val: "12%", pos: true }}
        />
        <KpiCard
          icon={TrendingUp} label="Receita bruta" value={brl(revenue)} tone="success"
          hint="Mês atual"
          trend={{ val: "8.4%", pos: true }}
        />
        <KpiCard
          icon={CheckCircle2} label="Lucro entregue" value={brl(profit)} tone="gold"
          hint="Total processado"
        />
        <KpiCard
          icon={AlarmClock} label="Follow-ups" value={followUpsDue} tone="warn"
          hint={followUpsDue > 0 ? "Retornos hoje" : "Limpo"}
        />
      </section>

      {/* Secondary metrics — agrupadas numa faixa só, para reduzir poluição */}
      <section className="surface flex flex-wrap divide-x divide-white/[0.03]">
        <MiniStat label="Produtos ativos" value={`${active} de ${products.length}`} help="Produtos disponíveis e visíveis na loja." />
        <MiniStat label="Clientes" value={String(clients.length)} />
        <MiniStat label="Despesas do mês" value={brl(expensesMonth)} help="Compras lançadas a partir do dia 1º deste mês." />
        <MiniStat label="Resultado do mês" value={brl(netMonth)} help="Receita bruta menos as despesas do mês." />
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="surface self-start p-8 lg:col-span-2">
          <header className="mb-6 flex items-end justify-between border-b border-white/[0.05] pb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/30">Atividade</p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-white">Últimos pedidos</h3>
            </div>
            <Link
              to="/admin" search={{ tab: "orders" }}
              className="chip transition hover:text-foreground"
            >
              <span className="text-[11px] font-bold uppercase tracking-widest">Ver todos</span> <ArrowRight className="h-3 w-3" />
            </Link>
          </header>
          {orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="mb-4 rounded-2xl bg-white/[0.02] p-4 text-white/10">
                <ShoppingCart size={40} />
              </div>
              <p className="text-base font-medium text-white/80">Nenhum pedido registrado ainda</p>
              <p className="mt-1 text-sm text-white/30">Comece criando seu primeiro pedido para acompanhar a operação.</p>
              <Link
                to="/admin" search={{ tab: "orders" }}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_-8px_rgba(59,130,246,0.6)] transition-all hover:scale-[1.02] hover:bg-primary/90"
              >
                Criar primeiro pedido <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.03]">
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

        <div className="space-y-6">
          <div className="surface p-8">
            <header className="mb-6 border-b border-white/[0.05] pb-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/30">Guia rápido</p>
              <h3 className="mt-1 font-display text-lg font-bold tracking-tight text-white">Próximos passos</h3>
            </header>
            {remaining.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tudo configurado. Use <span className="text-foreground">Operação do Dia</span> para acompanhar as entregas.
              </p>
            ) : (
              <ul className="space-y-3">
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
