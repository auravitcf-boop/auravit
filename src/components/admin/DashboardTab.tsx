import { AlarmClock, Package, ShoppingCart, Users, Clock, CheckCircle2, TrendingUp } from "lucide-react";
import { storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";
import { brl, formatDate } from "@/utils/format";
import { productProfit } from "@/types";
import { followUpStatus } from "@/utils/followup";

function StatCard({
  icon: Icon,
  label,
  value,
  accent = "brand",
  hint,
}: {
  icon: any;
  label: string;
  value: string | number;
  accent?: "brand" | "leaf" | "warn" | "gold";
  hint?: string;
}) {
  const bg =
    accent === "leaf"
      ? "bg-leaf-soft text-leaf"
      : accent === "warn"
      ? "bg-amber-50 text-amber-700"
      : accent === "gold"
      ? "bg-gold-soft text-gold"
      : "bg-primary/10 text-primary";
  return (
    <div className="surface p-5">
      <div className="flex items-start justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {label}
        </span>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${bg}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-4 num text-3xl font-semibold leading-none text-foreground">{value}</div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function DashboardTab() {
  const products = useLocalValue("auravit:products", storage.getProducts);
  const clients = useLocalValue("auravit:clients", storage.getClients);
  const orders = useLocalValue("auravit:orders", storage.getOrders);

  const pending = orders.filter((o) => o.status === "pending").length;
  const active = products.filter((p) => p.available && p.publicVisible).length;
  const revenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((s, o) => s + o.total, 0);
  const profit = orders
    .filter((o) => o.status === "completed")
    .reduce((s, o) => {
      return s + o.items.reduce((acc, it) => {
        const p = products.find((x) => x.id === it.productId);
        const unit = p ? productProfit(p) : 0;
        return acc + unit * it.quantity;
      }, 0);
    }, 0);
  const followUpsDue = orders.filter((o) => {
    const s = followUpStatus(o);
    return s === "due" || s === "overdue";
  }).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Clientes" value={clients.length} />
        <StatCard icon={Package} label="Produtos ativos" value={active} accent="leaf" />
        <StatCard icon={ShoppingCart} label="Pedidos" value={orders.length} hint={`${brl(revenue)} em receita`} />
        <StatCard icon={AlarmClock} label="Follow-ups" value={followUpsDue} accent="warn" hint="Contatos pendentes" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="surface p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between border-b border-border/50 pb-4">
            <div>
              <h3 className="font-display text-lg leading-tight">Últimos pedidos</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Atividade recente da loja</p>
            </div>
            <div className="flex items-center gap-6 text-right text-xs">
              <div>
                <div className="text-muted-foreground">Receita</div>
                <div className="num text-sm font-semibold text-foreground">{brl(revenue)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Lucro concluído</div>
                <div className="num flex items-center justify-end gap-1 text-sm font-semibold text-leaf">
                  <TrendingUp className="h-3 w-3" /> {brl(profit)}
                </div>
              </div>
            </div>
          </div>
          {orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nenhum pedido registrado ainda.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {o.clientName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{o.clientName}</div>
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
          <div className="mb-5 border-b border-border/50 pb-4">
            <h3 className="font-display text-lg leading-tight">Categorias</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Distribuição do catálogo</p>
          </div>
          <CategoryBars products={products} />
          <div className="mt-6 surface-muted flex items-center justify-between px-3 py-2.5 text-xs">
            <span className="text-muted-foreground">Pedidos pendentes</span>
            <span className="num flex items-center gap-1 font-semibold text-foreground">
              <Clock className="h-3 w-3" /> {pending}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function CategoryBars({ products }: { products: ReturnType<typeof storage.getProducts> }) {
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
            <div
              className="h-full rounded-full gradient-brand transition-all"
              style={{ width: `${(n / total) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon?: any }> = {
    pending: { label: "Pendente", cls: "bg-amber-50 text-amber-700 ring-amber-200", icon: Clock },
    confirmed: { label: "Confirmado", cls: "bg-primary/10 text-primary ring-primary/20" },
    completed: {
      label: "Concluído",
      cls: "bg-leaf-soft text-leaf ring-leaf/20",
      icon: CheckCircle2,
    },
    cancelled: { label: "Cancelado", cls: "bg-red-50 text-red-700 ring-red-200" },
  };
  const it = map[status] ?? map.pending;
  const Icon = it.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${it.cls}`}
    >
      {Icon && <Icon className="h-3 w-3" />} {it.label}
    </span>
  );
}
