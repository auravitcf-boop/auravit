import { Link } from "@tanstack/react-router";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { OrderStatusPicker } from "./OrderStatusPicker";
import { OrderMessageDropdown } from "./OrderMessageDropdown";
import {
  AlarmClock, Package, ShoppingCart, Users, Clock, CheckCircle2, TrendingUp,
  Wallet, ArrowRight, Circle,
} from "lucide-react";
import { brl, formatDate } from "@/utils/format";
import { productProfit, type Product, type Order } from "@/types";
import { followUpStatus } from "@/utils/followup";
import { useProducts, useClients, useOrders, useExpenses } from "@/hooks/useDb";
import { HelpHint } from "@/components/admin/HelpHint";
import { cn } from "@/lib/utils";


function KpiCard({
  icon: Icon, label, value, hint, tone = "brand", trend
}: {
  icon: any; label: string; value: string | number; hint?: string; 
  tone?: "brand" | "success" | "warn" | "gold" | "danger";
  trend?: { val: string; pos: boolean };
}) {
  const iconTones = {
    brand: "text-[#4c9aff] bg-[#4c9aff]/10 border-[#4c9aff]/20",
    success: "text-[#36d98b] bg-[#36d98b]/10 border-[#36d98b]/20",
    warn: "text-[#f5b800] bg-[#f5b800]/10 border-[#f5b800]/20",
    gold: "text-[#f5b800] bg-[#f5b800]/10 border-[#f5b800]/20",
    danger: "text-[#ff6464] bg-[#ff6464]/10 border-[#ff6464]/20",
  };

  return (
    <div className="group relative overflow-hidden rounded-xl border border-[#292e33] bg-[#171a1d] p-6 transition-all duration-300 hover:border-[#292e33]/60">
      <div className="flex items-start justify-between">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center gap-3">
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg border shadow-sm", iconTones[tone])}>
              <Icon className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-[#8d99a6]">{label}</p>
          </div>
          <div className="num text-2xl font-bold tracking-tight text-[#f5f7f8]">
            {value}
          </div>
          {(trend || hint) && (
            <div className="flex items-center gap-2">
              {trend && (
                <span className={cn("text-[10px] font-bold", trend.pos ? 'text-[#36d98b]' : 'text-[#ff6464]')}>
                  {trend.pos ? '↑' : '↓'} {trend.val}
                </span>
              )}
              {hint && <span className="text-[11px] font-medium text-[#8d99a6]/40">{hint}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="group min-w-0 flex-1 px-8 py-6 transition-colors hover:bg-[#202428]/30">
      <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#8d99a6]/50">{label}</p>
      <div className="num mt-2 truncate text-lg font-bold text-[#f5f7f8]">{value}</div>
    </div>
  );
}

export function DashboardTab() {
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: orders = [] } = useOrders();
  const { data: expenses = [] } = useExpenses();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const monthOrders = orders.filter((o) => o.createdAt >= monthStart && o.createdAt < nextMonthStart);
  const monthClients = clients.filter((c) => c.createdAt >= monthStart && c.createdAt < nextMonthStart);
  const pending = monthOrders.filter((o) => o.status === "pending").length;
  const active = products.filter((p) => p.available && p.publicVisible).length;
  const revenue = monthOrders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
  const profit = monthOrders.filter((o) => o.status === "delivered").reduce((s, o) => {
    return s + o.items.reduce((acc, it) => {
      const p = products.find((x) => x.id === it.productId);
      const unit = p ? productProfit(p) : 0;
      return acc + unit * it.quantity;
    }, 0);
  }, 0);
  const followUpsDue = monthOrders.filter((o) => {
    const s = followUpStatus(o as Order);
    return s === "due" || s === "overdue";
  }).length;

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
          icon={ShoppingCart} label="Pedidos do mês" value={monthOrders.length}
          hint={pending > 0 ? `${pending} pendentes` : "Tudo em dia"}
        />
        <KpiCard
          icon={TrendingUp} label="Receita bruta" value={brl(revenue)} tone="success"
          hint="Mês atual"
        />
        <KpiCard
          icon={CheckCircle2} label="Lucro entregue" value={brl(profit)} tone="gold"
          hint="Mês atual"
        />
        <KpiCard
          icon={AlarmClock} label="Follow-ups" value={followUpsDue} tone="warn"
          hint={followUpsDue > 0 ? "Retornos hoje" : "Limpo"}
        />
      </section>

      {/* Secondary metrics — agrupadas numa faixa só, para reduzir poluição */}
      <section className="grid grid-cols-2 divide-[#292e33] rounded-xl border border-[#292e33] bg-[#171a1d] overflow-hidden shadow-sm sm:flex sm:flex-wrap sm:divide-x">
        <MiniStat label="Produtos ativos" value={`${active} de ${products.length}`} />
        <MiniStat label="Novos clientes" value={String(monthClients.length)} />
        <MiniStat label="Despesas" value={brl(expensesMonth)} />
        <MiniStat label="Resultado" value={brl(netMonth)} />
      </section>

      <section className="grid gap-5">
        <div className="rounded-xl border border-[#292e33] bg-[#171a1d] p-5 sm:p-8 shadow-sm transition-all hover:shadow-md">
          <header className="mb-6 flex flex-col gap-3 border-b border-[#292e33] pb-5 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:pb-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#8d99a6]/40">Recentes</p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-[#f5f7f8] sm:text-2xl">Últimos pedidos</h3>
            </div>
            <Link
              to="/admin/pedidos"
              className="group inline-flex items-center gap-2 rounded-lg border border-[#292e33] bg-[#202428]/40 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#8d99a6] transition-all hover:bg-[#202428]/60 hover:text-[#f5f7f8]"
            >
              Ver todos <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
            </Link>
          </header>
          {monthOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="mb-4 rounded-md bg-input border border-border p-4 text-muted-foreground">
                <ShoppingCart size={40} />
              </div>
              <p className="text-base font-medium text-foreground">Nenhum pedido registrado ainda</p>
              <p className="mt-1 text-sm text-muted-foreground">Comece criando seu primeiro pedido para acompanhar a operação.</p>
              <Link
                to="/admin/pedidos"
                className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-xs font-bold text-primary-foreground shadow-lg transition-all hover:scale-[1.02] hover:bg-primary/90 border-none"
              >
                Criar primeiro pedido <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border/20">
              {monthOrders.slice(0, 10).map((o) => (
                <li key={o.id} className="group flex flex-col gap-2 rounded-lg px-2 py-4 transition-all hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 border border-primary/20 text-xs font-bold text-primary shadow-sm group-hover:scale-110 transition-transform">
                      {o.clientName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-foreground group-hover:text-primary transition-colors">{o.clientName}</div>
                      <div className="num mt-1 text-[11px] font-medium text-muted-foreground/60">
                        {formatDate(o.createdAt)} · {o.items.length} {o.items.length === 1 ? "item" : "itens"}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <div className="num text-sm font-bold text-foreground">{brl(o.total)}</div>
                    <div className="flex items-center gap-3">
                      <WhatsAppButton
                        phone={o.clientPhone}
                        className="h-8 w-8 shrink-0 rounded-lg shadow-sm border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
                      />
                      <OrderMessageDropdown order={o} />
                      <OrderStatusPicker orderId={o.id} status={o.status} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-6 shadow-sm transition-all hover:shadow-md">
            <header className="mb-6 flex items-end justify-between border-b border-border pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Catálogo</p>
                <h3 className="mt-1 font-display text-lg font-bold tracking-tight text-foreground">Categorias</h3>
              </div>
              <span className="rounded-md bg-muted/20 border border-border/50 px-2 py-0.5 text-[10px] font-bold text-muted-foreground">{products.length} itens</span>
            </header>
            <CategoryBars products={products} />
          </div>

          <div className="flex flex-col justify-center items-center text-center space-y-4 rounded-lg border border-border bg-card p-6 shadow-sm transition-all hover:shadow-md">
             <div className="num text-4xl font-bold text-foreground">{clients.length}</div>
             <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Total de Clientes</p>
                <p className="mt-1 text-sm text-muted-foreground">Base de clientes cadastrados</p>
             </div>
             <Link to="/admin/clientes" className="chip">Gerenciar Clientes</Link>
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
    <ul className="space-y-4">
      {rows.map(([cat, n]) => (
        <li key={cat}>
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className="text-muted-foreground">{cat}</span>
            <span className="num text-muted-foreground/60">{n}</span>
          </div>
          <div className="h-1 rounded-md bg-muted/20">
            <div className="h-full rounded-md bg-primary/40 transition-all duration-700" style={{ width: `${(n / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const map: Record<string, { label: string; tone: string; icon?: any; color: string; bg: string; border: string }> = {
    pending:    { label: "Pendente",          tone: "warn",    icon: Clock, color: "#f5b800", bg: "#f5b800/10", border: "#f5b800/20" },
    confirmed:  { label: "Confirmado",        tone: "brand",   color: "#4c9aff", bg: "#4c9aff/10", border: "#4c9aff/20" },
    delivering: { label: "Saiu para entrega", tone: "violet",  color: "#a78bfa", bg: "#a78bfa/10", border: "#a78bfa/20" },
    delivered:  { label: "Entregue",          tone: "success", icon: CheckCircle2, color: "#36d98b", bg: "#36d98b/10", border: "#36d98b/20" },
    cancelled:  { label: "Cancelado",         tone: "danger",  color: "#ff6464", bg: "#ff6464/10", border: "#ff6464/20" },
  };
  const it = map[status] ?? map.pending;
  const Icon = it.icon;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-widest", className)} 
      style={{
        color: it.color,
        backgroundColor: it.bg.replace('/10', '1a'), // Convert hex alpha
        borderColor: it.border.replace('/20', '33')
      }}>
      {Icon && <Icon className="h-3 w-3" />} {it.label}
    </span>
  );
}
