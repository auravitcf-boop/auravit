import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Order } from "@/types";
import { brl, formatDate } from "@/utils/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Resumo do mês numa linha (Pedidos A, escolhido em 22/11/2026). */
export function MonthHero({ label, orders, prevTotal }: { label: string; orders: Order[]; prevTotal: number }) {
  const total = orders.reduce((s, o) => s + o.total, 0);
  const clients = new Set(orders.map((o) => o.clientId || o.clientPhone)).size;
  const diff = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;
  const month = label.replace(/\s*(?:de\s+)?\d{4}$/i, "");
  return (
    <p className="border-b border-border/60 pb-4 text-sm text-muted-foreground">
      <span className="capitalize">{month}</span>: <span className="num font-bold text-foreground">{brl(total)}</span>
      {" · "}
      {plural(orders.length, "pedido", "pedidos")}
      {" · "}
      {plural(clients, "cliente", "clientes")}
      {diff !== null && (
        <>
          {" · "}
          <span className={cn("font-bold", diff < 0 ? "text-destructive" : "text-success")}>
            {diff > 0 ? "+" : ""}
            {diff}% vs. mês anterior
          </span>
        </>
      )}
    </p>
  );
}

export function MonthFolder({
  monthKey,
  label,
  orders,
  defaultOpen,
  renderCard,
  view = "grid",
}: {
  monthKey: string;
  label: string;
  orders: Order[];
  defaultOpen: boolean;
  renderCard: (o: Order, index: number, total: number) => React.ReactNode;
  /** "grid" = cartões em duas colunas; "list" = uma linha por pedido. */
  view?: "grid" | "list";
}) {
  const [open, setOpen] = useState(defaultOpen);
  const total = orders.reduce((s, o) => s + o.total, 0);

  return (
    <section aria-label={label} className="overflow-hidden rounded-3xl border border-border bg-card/40">
      <Button
        variant="ghost"
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="grid h-auto w-full grid-cols-[auto_minmax(0,1fr)] items-center justify-start gap-3 rounded-none px-5 py-4 text-left hover:bg-secondary/40 sm:flex"
      >
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")}
        />
        <h3 className="min-w-0 flex-1 whitespace-normal text-sm font-bold text-foreground">{label}</h3>
        <span className="col-span-2 ml-auto flex shrink-0 items-start gap-4 text-right">
          <span className="flex flex-col">
            <span className="num text-sm font-bold text-foreground">{orders.length}</span>
            <span className="text-[10px] font-normal text-muted-foreground">pedidos</span>
          </span>
          <span className="flex flex-col">
            <span className="num text-sm font-bold text-foreground">{brl(total)}</span>
            <span className="text-[10px] font-normal text-muted-foreground">total</span>
          </span>
        </span>
      </Button>
      {open && (
        <div
          data-order-grid={view === "list" ? undefined : ""}
          data-order-list={view === "list" ? "" : undefined}
          className={
            view === "list"
              ? "flex flex-col gap-1.5 border-t border-border/60 p-2"
              : "grid grid-cols-1 gap-3 border-t border-border/60 p-3 sm:grid-cols-2"
          }
        >
          {orders.map((o, i) => renderCard(o, i, orders.length))}
        </div>
      )}
    </section>
  );
}

export function itemsSummary(o: Order) {
  const items = o.items ?? [];
  const qty = items.reduce((a, i) => a + i.quantity, 0);
  return { qty, names: items.map((i) => i.name.replace(/ · (Caixa|Ampola)$/, "")).join(", ") };
}

export { formatDate };
