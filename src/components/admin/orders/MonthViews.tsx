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
    <div className="relative overflow-hidden rounded-[26px] brand-gradient p-6 text-primary-foreground shadow-xl shadow-primary/20">
      <div className="promo-grain pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold capitalize">{label}</span>
            <span className="rounded-full bg-primary-foreground/20 px-2 py-0.5 text-[10px] font-bold">Mês atual</span>
          </div>
          <p className="num mt-1 font-display text-4xl font-bold leading-tight">{brl(total)}</p>
          <p className="text-xs opacity-80">em {orders.length} pedidos</p>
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
            {diff !== null && diff < 0 ? <TrendingDown className="h-5 w-5 opacity-80" /> : <TrendingUp className="h-5 w-5 opacity-80" />}
            <div>
              <p className="num text-xl font-bold leading-none">{diff === null ? "—" : `${diff > 0 ? "+" : ""}${diff}%`}</p>
              <p className="text-[11px] opacity-75">vs. mês anterior</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DayBars({ orders, year, month }: { orders: Order[]; year: number; month: number }) {
  const days = new Date(year, month + 1, 0).getDate();
  const counts = Array.from({ length: days }, () => 0);
  orders.forEach((o) => { counts[new Date(o.createdAt).getDate() - 1]++; });
  const max = Math.max(1, ...counts);
  return (
    <svg viewBox={`0 0 ${days * 5} 28`} className="h-7 w-40" preserveAspectRatio="none" aria-hidden>
      {counts.map((c, i) => {
        const h = c ? Math.max(4, (c / max) * 28) : 2;
        return <rect key={i} x={i * 5} y={28 - h} width={3} height={h} rx={1} className={c ? "fill-primary" : "fill-muted-foreground/25"} />;
      })}
    </svg>
  );
}

function Ring({ pct }: { pct: number }) {
  const r = 16, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90">
      <circle cx="20" cy="20" r={r} strokeWidth="4" fill="none" className="stroke-secondary" />
      <circle cx="20" cy="20" r={r} strokeWidth="4" fill="none" strokeLinecap="round" className="stroke-primary"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      <text x="20" y="20" textAnchor="middle" dominantBaseline="central" transform="rotate(90 20 20)" className="fill-foreground text-[10px] font-bold">{pct}%</text>
    </svg>
  );
}

export function MonthFolder({
  monthKey, label, orders, defaultOpen, renderCard,
}: { monthKey: string; label: string; orders: Order[]; defaultOpen: boolean; renderCard: (o: Order) => React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const [y, m] = monthKey.split("-").map(Number);
  const total = orders.reduce((s, o) => s + o.total, 0);
  const delivered = orders.filter((o) => o.status === "delivered").length;
  const pct = orders.length ? Math.round((delivered / orders.length) * 100) : 0;
  return (
    <div className="glass-surface overflow-hidden rounded-[24px]">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-4 px-5 py-4 text-left">
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold capitalize text-foreground">{label}</h3>
        </div>
        <div className="hidden md:block"><DayBars orders={orders} year={y} month={m - 1} /></div>
        <div className="hidden w-20 text-right sm:block">
          <p className="num text-sm font-bold text-foreground">{orders.length}</p>
          <p className="text-[11px] text-muted-foreground">pedidos</p>
        </div>
        <div className="w-28 text-right">
          <p className="num text-sm font-bold text-foreground">{brl(total)}</p>
          <p className="text-[11px] text-muted-foreground">total</p>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <Ring pct={pct} />
          <div className="w-16">
            <p className="text-xs font-semibold text-foreground">Entregues</p>
            <p className="text-[11px] text-muted-foreground">{delivered} de {orders.length}</p>
          </div>
        </div>
      </button>
      {open && (
        <div className="grid gap-3 border-t border-border/60 p-4 md:grid-cols-2 xl:grid-cols-3">
          {orders.map((o) => renderCard(o))}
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
