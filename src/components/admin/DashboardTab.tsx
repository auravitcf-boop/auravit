import { AlarmClock, Package, ShoppingCart, Users, Clock, CheckCircle2 } from "lucide-react";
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
      ? "bg-amber-100 text-amber-700"
      : accent === "gold"
      ? "bg-gold-soft text-gold"
      : "bg-secondary text-primary";
  return (
    <div className="glass rounded-2xl p-5 transition hover:-translate-y-0.5 hover:shadow-xl">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </span>
        <span className={`grid h-9 w-9 place-items-center rounded-full ${bg}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 font-mono text-3xl font-semibold text-foreground">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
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
        <StatCard icon={ShoppingCart} label="Pedidos" value={orders.length} hint={brl(revenue) + " em receita"} />
        <StatCard icon={AlarmClock} label="Follow-ups" value={followUpsDue} accent="warn" hint="Contatos pendentes" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="glass rounded-2xl p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-xl">Últimos pedidos</h3>
            <div className="text-right text-xs">
              <div className="text-muted-foreground">Receita</div>
              <div className="font-mono text-sm text-foreground">{brl(revenue)}</div>
              <div className="mt-1 text-muted-foreground">Lucro concluído</div>
              <div className="font-mono text-sm text-leaf">{brl(profit)}</div>
            </div>
          </div>
          {orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nenhum pedido registrado ainda.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-sm font-medium">{o.clientName}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatDate(o.createdAt)} · {o.items.length} itens
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm">{brl(o.total)}</div>
                    <StatusBadge status={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="glass rounded-2xl p-6">
          <h3 className="mb-4 font-display text-xl">Categorias</h3>
          <CategoryBars products={products} />
          <div className="mt-6 rounded-xl bg-secondary/60 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Pedidos pendentes</span>
              <span className="font-mono flex items-center gap-1"><Clock className="h-3 w-3" /> {pending}</span>
            </div>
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
    <ul className="space-y-3">
      {rows.map(([cat, n]) => (
        <li key={cat}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-foreground">{cat}</span>
            <span className="font-mono text-muted-foreground">{n}</span>
          </div>
          <div className="h-2 rounded-full bg-secondary">
            <div
              className="h-2 rounded-full gradient-brand transition-all"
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
    pending: { label: "Pendente", cls: "bg-amber-100 text-amber-700", icon: Clock },
    confirmed: { label: "Confirmado", cls: "bg-secondary text-primary" },
    completed: {
      label: "Concluído",
      cls: "bg-leaf-soft text-leaf",
      icon: CheckCircle2,
    },
    cancelled: { label: "Cancelado", cls: "bg-red-100 text-red-700" },
  };
  const it = map[status] ?? map.pending;
  const Icon = it.icon;
  return (
    <span
      className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${it.cls}`}
    >
      {Icon && <Icon className="h-3 w-3" />} {it.label}
    </span>
  );
}
