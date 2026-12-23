import { useState } from "react";
import { Plus, Minus } from "lucide-react";
import {
  type DiscountType,
  type Order,
  type OrderItem,
  type Product,
  computeLineTotal,
  computeOrderProfit,
  computeOrderTotals,
} from "@/types";
import { brl } from "@/utils/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// ---------- Expanded order (edit discounts) ----------
export function OrderExpanded({
  order,
  products,
  onSaveDiscount,
}: {
  order: Order;
  products: Product[];
  onSaveDiscount: (items: OrderItem[], dt: DiscountType, dv: number) => void;
}) {
  const [items, setItems] = useState<OrderItem[]>(order.items);
  const [dt, setDt] = useState<DiscountType>(order.discountType);
  const [dv, setDv] = useState<number>(order.discountValue);
  const totals = computeOrderTotals(items, dt, dv, order.deliveryFee ?? 0);
  const { cost, profit, margin } = computeOrderProfit(
    { items, total: totals.total, deliveryFee: totals.deliveryFee },
    products,
  );
  const changed =
    JSON.stringify(items) !== JSON.stringify(order.items) ||
    dt !== order.discountType ||
    dv !== order.discountValue;

  const patchItem = (id: string, patch: Partial<OrderItem>) =>
    setItems((cur) =>
      cur.map((it) =>
        it.id === id ? { ...it, ...patch, lineTotal: computeLineTotal({ ...it, ...patch }) } : it,
      ),
    );

  return (
    <div className="border-t border-border bg-card p-4 animate-in fade-in slide-in-from-top-2">
      <div className="space-y-4">
        <ul className="space-y-2">
          {items.map((it) => (
            <li
              key={it.id}
              className="flex items-center justify-between rounded-lg bg-input p-3 border border-border"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">{it.name}</div>
                <div className="num text-[10px] text-muted-foreground">
                  {it.quantity} × {brl(it.price)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-lg bg-accent p-1">
                  <button
                    onClick={() => patchItem(it.id!, { quantity: Math.max(1, it.quantity - 1) })}
                    className="grid h-6 w-6 place-items-center rounded-lg hover:bg-input text-muted-foreground hover:text-foreground"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="num w-5 text-center text-[11px] font-bold text-foreground">
                    {it.quantity}
                  </span>

                  <button
                    onClick={() => patchItem(it.id!, { quantity: it.quantity + 1 })}
                    className="grid h-6 w-6 place-items-center rounded-lg hover:bg-input text-muted-foreground hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <div className="num text-xs font-bold text-foreground">
                  {brl(it.lineTotal || 0)}
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border mt-2">
          <div className="flex items-center gap-2">
            <Select value={dt} onValueChange={(v) => setDt(v as DiscountType)}>
              <SelectTrigger className="h-8 w-24 border-border bg-[bg-muted/20] text-[10px] uppercase font-bold tracking-wider text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover rounded-md p-1 shadow-2xl">
                <SelectItem
                  value="none"
                  className="text-xs focus:bg-accent focus:text-foreground rounded-md"
                >
                  Sem desc.
                </SelectItem>
                <SelectItem
                  value="amount"
                  className="text-xs focus:bg-accent focus:text-foreground rounded-md"
                >
                  Valor (R$)
                </SelectItem>
                <SelectItem
                  value="percent"
                  className="text-xs focus:bg-accent focus:text-foreground rounded-md"
                >
                  Perc. (%)
                </SelectItem>
              </SelectContent>
            </Select>
            {dt !== "none" && (
              <Input
                type="number"
                min={0}
                value={dv}
                onChange={(e) => setDv(Number(e.target.value))}
                className="h-8 w-20 border-border bg-[bg-muted/20] text-xs text-foreground"
              />
            )}
          </div>
          <div className="text-right">
            <div className="num text-xs font-bold text-foreground">{brl(totals.total)}</div>
            <div className="num text-[10px] font-medium text-muted-foreground">
              Lucro {brl(profit)} ({Math.round(margin * 100)}%)
            </div>
          </div>
        </div>

        {changed && (
          <Button
            size="sm"
            onClick={() => onSaveDiscount(items, dt, dv)}
            className="w-full h-9 rounded-md bg-primary hover:bg-primary/90 text-white font-bold transition-all border-none"
          >
            Salvar alterações
          </Button>
        )}
      </div>
    </div>
  );
}
