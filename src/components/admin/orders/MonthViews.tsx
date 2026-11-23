import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Order } from "@/types";
import { brl } from "@/utils/format";
import { cn } from "@/lib/utils";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Um número curto, com o rótulo em cima. */
function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "up" | "down" }) {
  return (
    <div className="min-w-0 px-4 py-1 first:pl-0 last:pr-0">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="num truncate text-[17px] font-extrabold leading-tight text-foreground">{value}</p>
      {hint && (
        <p
          className={cn(
            "num text-[11px] font-semibold",
            tone === "up" ? "text-success" : tone === "down" ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * Visão curta do dia: poucos números numa linha só.
 * Hoje = pedidos abertos hoje; entrega e espera valem para a lista inteira.
 */
export function DaySummary({
  dayOrders,
  monthOrders,
  prevTotal,
  delivering,
  waiting,
}: {
  dayOrders: Order[];
  monthOrders: Order[];
  prevTotal: number;
  delivering: number;
  waiting: number;
}) {
  const dayTotal = dayOrders.reduce((s, o) => s + o.total, 0);
  const monthTotal = monthOrders.reduce((s, o) => s + o.total, 0);
  const diff = prevTotal > 0 ? Math.round(((monthTotal - prevTotal) / prevTotal) * 100) : null;
  const month = new Date().toLocaleDateString("pt-BR", { month: "long" }).replace(/\s+de\s+\d{4}$/i, "");

  return (
    <div className="glass-surface flex flex-wrap items-stretch divide-x divide-border/60 rounded-[20px] px-5 py-3">
      <Stat label="Hoje" value={brl(dayTotal)} hint={plural(dayOrders.length, "pedido", "pedidos")} />
      <Stat label="Em entrega" value={String(delivering)} hint="pedidos na rua" />
      <Stat label="Aguardando" value={String(waiting)} hint="sem confirmação" />
      <Stat
        label={`Mês · ${month}`}
        value={brl(monthTotal)}
        hint={diff === null ? plural(monthOrders.length, "pedido", "pedidos") : `${diff > 0 ? "+" : ""}${diff}% vs. mês anterior`}
        tone={diff === null ? undefined : diff < 0 ? "down" : "up"}
      />
    </div>
  );
}

/** Pasta de mês: cabeçalho fino com a soma, linhas embaixo. */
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
  const total = orders.reduce((s, o) => s + o.total, 0);
  // "novembro de 2026" -> "Novembro 2026": cabe no cabeçalho fino do celular.
  const short = label.replace(/\s+de\s+/i, " ");

  return (
    <div className="glass-surface overflow-hidden rounded-[22px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left sm:px-5"
      >
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")}
        />
        <h3 className="min-w-0 flex-1 truncate text-sm font-bold capitalize text-foreground">{short}</h3>
        <span className="num shrink-0 text-xs whitespace-nowrap text-muted-foreground">
          <span className="sm:hidden">{orders.length}</span>
          <span className="hidden sm:inline">{plural(orders.length, "pedido", "pedidos")}</span>
        </span>
        <span className="num ml-1 shrink-0 text-sm whitespace-nowrap font-bold text-foreground">{brl(total)}</span>
      </button>
      {open && (
        <div className="divide-y divide-border/50 border-t border-border/60">{orders.map((o) => renderCard(o))}</div>
      )}
    </div>
  );
}

export function itemsSummary(o: Order) {
  const items = o.items ?? [];
  const qty = items.reduce((a, i) => a + i.quantity, 0);
  return { qty, names: items.map((i) => i.name.replace(/ · (Caixa|Ampola)$/, "")).join(", ") };
}
