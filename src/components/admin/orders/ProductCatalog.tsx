import { useState } from "react";
import { Package, Plus, Search } from "lucide-react";
import type { Product } from "@/types";
import { hasAmpouleVariant } from "@/types";
import { brl } from "@/utils/format";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Variant = "box" | "unit";

/** Grade de produtos: o bloco mostra só o produto; Caixa/Ampola aparece ao tocar. */
export function ProductCatalog({
  products,
  counts,
  onPick,
}: {
  products: Product[];
  counts: Record<string, number>;
  onPick: (id: string, v: Variant) => void;
}) {
  const [term, setTerm] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const t = term.trim().toLowerCase();
  const list = products.filter(
    (p) => p.available && (!t || p.name.toLowerCase().includes(t) || (p.brand ?? "").toLowerCase().includes(t)),
  );

  return (
    <div className="space-y-4">
      <div className="relative sm:ml-auto sm:w-72">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar produto..."
          className="h-10 rounded-xl border-border bg-secondary/60 pl-10"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:flex sm:snap-x sm:overflow-x-auto sm:pb-2 custom-scrollbar">
        {list.map((p) => {
          const options: { id: Variant; label: string; price: number; hint: string }[] = [
            {
              id: "box",
              label: "Caixa",
              price: p.price,
              hint: p.stockQuantity != null ? `${p.stockQuantity} em estoque` : "Caixa fechada",
            },
          ];
          if (hasAmpouleVariant(p))
            options.push({
              id: "unit",
              label: "Ampola",
              price: p.ampoulePrice!,
              hint: p.unitsPerBox ? `${p.unitsPerBox} por caixa` : "Unidade",
            });
          const count = counts[p.id] ?? 0;
          return (
            <Popover key={p.id} open={openId === p.id} onOpenChange={(o) => setOpenId(o ? p.id : null)}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "group relative flex flex-col overflow-hidden rounded-2xl border bg-card/60 sm:w-[190px] sm:shrink-0 sm:snap-start text-left transition-all hover:-translate-y-0.5 hover:border-primary/60",
                    count > 0 ? "border-primary ring-1 ring-primary/40" : "border-border",
                  )}
                >
                  {count > 0 && (
                    <span className="num absolute right-2 top-2 z-10 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                      {count}
                    </span>
                  )}
                  <span className="absolute left-2 top-2 z-10 rounded-md bg-background/80 px-2 py-0.5 text-[10px] font-semibold text-foreground backdrop-blur">
                    {hasAmpouleVariant(p) ? "Caixa · Ampola" : "Caixa"}
                  </span>
                  <div className="grid aspect-[4/3] place-items-center bg-secondary/40 p-3">
                    {p.image ? (
                      <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-contain" />
                    ) : (
                      <Package className="h-10 w-10 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex items-end justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-foreground">{p.name}</div>
                      {p.brand && <div className="truncate text-[11px] text-muted-foreground">{p.brand}</div>}
                      <div className="num mt-1 text-sm font-bold text-foreground">{brl(p.price)}</div>
                    </div>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-110">
                      <Plus className="h-4 w-4" />
                    </span>
                  </div>
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-64 rounded-2xl p-2" align="center">
                <div className="px-2 pb-2 pt-1 text-xs font-bold text-muted-foreground">{p.name}</div>
                <div className="space-y-1.5">
                  {options.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        onPick(p.id, o.id);
                        setOpenId(null);
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-border bg-secondary/50 px-3 py-2.5 text-left transition-colors hover:border-primary hover:bg-primary/10"
                    >
                      <div>
                        <div className="text-sm font-bold text-foreground">{o.label}</div>
                        <div className="text-[11px] text-muted-foreground">{o.hint}</div>
                      </div>
                      <span className="num text-sm font-bold text-primary">{brl(o.price)}</span>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          );
        })}
        {list.length === 0 && (
          <div className="col-span-full py-10 text-center text-sm text-muted-foreground">Nenhum produto encontrado</div>
        )}
      </div>
    </div>
  );
}
