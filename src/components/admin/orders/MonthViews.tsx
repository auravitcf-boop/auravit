import { useState } from "react";
import { ChevronDown, ShoppingBag, Package, Users, TrendingUp, TrendingDown } from "lucide-react";
import type { Order } from "@/types";
import { brl, formatDate } from "@/utils/format";
import { cn } from "@/lib/utils";

export function MonthHero({ label, orders, prevTotal }: { label: string; orders: Order[]; prevTotal: number }) {
  const total = orders.reduce((s, o) => s + o.total, 0);
  const units = orders.reduce((s, o) => s + (o.items ?? []).reduce((a, i) => a + i.quantity, 0), 0);
  const clients = new Set(orders.map((o) => o.clientId || o.clientPhone)).size;
  const diff = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;
  const stats = [
    { icon: ShoppingBag, value: orders.length, label: "Pedidos" },
    { icon: Package, value: units, label: "Produtos" },
    { icon: Users, value: clients, label: "Clientes" },
  ];
  return (
    <div className="relative overflow-hidden rounded-[22px] brand-gradient shadow-none px-5 py-4 text-primary-foreground">
      <div className="promo-grain pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="text-xs font-semibold opacity-85">
            <span className="capitalize">{label.replace(/\s+de\s+/i, " ")}</span> · vendido até agora
          </span>
          <p className="num font-display text-3xl font-bold leading-tight">{brl(total)}</p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:gap-8">
          {stats.map((s) => (
            <div key={s.label} className="flex items-center gap-2.5">
              <s.icon className="h-5 w-5 opacity-80" />
              <div>
                <p className="num text-xl font-bold leading-none">{s.value}</p>
                <p className="text-[11px] opacity-75">{s.label}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2.5">
            {diff !== null && diff < 0 ? (
              <TrendingDown className="h-5 w-5 opacity-80" />
            ) : (
              <TrendingUp className="h-5 w-5 opacity-80" />
            )}
            <div>
              <p className="num text-xl font-bold leading-none">
                {diff === null ? "—" : `${diff > 0 ? "+" : ""}${diff}%`}
              </p>
              <p className="text-[11px] opacity-75">vs. mês anterior</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Colunas da lista de pedidos em linhas (desktop): pedido, cliente, produtos, etapa, valor, ações. */
export const ORDER_ROW_GRID =
  "lg:grid-cols-[110px_minmax(0,1.3fr)_minmax(0,1.2fr)_150px_110px_112px] lg:items-center lg:gap-4";

export function MonthFolder({
  monthKey,
  label,
  orders,
  defaultOpen,
  renderCard,
}: {
  monthKey: string;
  label: string;
  orders: Order[];
  defaultOpen: boolean;
  renderCard: (o: Order) => React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [y, m] = monthKey.split("-").map(Number);
  const total = orders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="glass-surface overflow-hidden rounded-[24px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-4 px-5 py-4 text-left"
      >
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")}
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold capitalize text-foreground">{label}</h3>
        </div>
        <div className="hidden w-20 text-right sm:block">
          <p className="num text-sm font-bold text-foreground">{orders.length}</p>
          <p className="text-[11px] text-muted-foreground">pedidos</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="num text-sm font-bold text-foreground">{brl(total)}</p>
          <p className="text-[11px] text-muted-foreground">total</p>
        </div>
      </button>
      {open && (
        <div className="border-t border-border/60">
          <div
            className={cn(
              ORDER_ROW_GRID,
              "hidden border-b border-border/60 px-5 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground lg:grid",
            )}
          >
            <span>Pedido</span>
            <span>Cliente</span>
            <span>Produtos</span>
            <span>Etapa</span>
            <span className="text-right">Valor</span>
            <span />
          </div>
          <div className="divide-y divide-border/50 [&>*]:min-w-0">{orders.map((o) => renderCard(o))}</div>
        </div>
      )}
    </div>
  );
}

export function itemsSummary(o: Order) {
  const items = o.items ?? [];
  const qty = items.reduce((a, i) => a + i.quantity, 0);
  return { qty, names: items.map((i) => i.name.replace(/ · (Caixa|Ampola)$/, "")).join(", ") };
}

export { formatDate };
