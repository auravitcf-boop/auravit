import { useState } from "react";
import { Package, Plus, Search } from "lucide-react";
import type { Product } from "@/types";
import { hasAmpouleVariant } from "@/types";
import { brl } from "@/utils/format";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Variant = "box" | "unit";

/** Lista de produtos em linhas: foto, nome, marca e botões Caixa/Ampola para adicionar. */
export function ProductRowList({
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
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar produto por nome ou marca..."
          className="h-11 rounded-xl border-border bg-secondary/60 pl-10"
        />
      </div>
      <div className="flex gap-4 overflow-x-auto rounded-2xl border border-border bg-card/40 p-4 custom-scrollbar">
        {list.map((p) => {
          const count = counts[p.id] ?? 0;
          const opts: { id: Variant; label: string; price: number }[] = [{ id: "box", label: "Caixa", price: p.price }];
          if (hasAmpouleVariant(p)) opts.push({ id: "unit", label: "Ampola", price: p.ampoulePrice! });
          return (
            <Popover key={p.id} open={openId === p.id} onOpenChange={(o) => setOpenId(o ? p.id : null)}>
              <PopoverTrigger asChild>
                <button type="button" className="group flex w-[150px] shrink-0 flex-col gap-2 text-left">
                  <span
                    className={cn(
                      "relative block aspect-square w-full rounded-2xl border-2 bg-secondary/60 transition-all group-hover:border-primary/60",
                      openId === p.id || count > 0 ? "border-primary" : "border-border",
                    )}
                  >
                    <span className="grid h-full w-full place-items-center overflow-hidden rounded-[14px]">
                      {p.image ? <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-contain p-3" /> : <Package className="h-7 w-7 text-muted-foreground" />}
                    </span>
                    {count > 0 && (
                      <span className="num absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{count}</span>
                    )}
                  </span>
                  <span className="line-clamp-2 h-8 text-xs font-semibold leading-4 text-foreground">{p.name}</span>
                  <span className="truncate text-[11px] text-muted-foreground">{p.brand ?? "\u00a0"}</span>
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-56 rounded-2xl p-2" align="center">
                <div className="px-2 pb-2 pt-1 text-xs font-bold text-muted-foreground">{p.name}</div>
                <div className="space-y-1.5">
                  {opts.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => { onPick(p.id, o.id); setOpenId(null); }}
                      className="flex w-full items-center justify-between rounded-xl border border-border bg-secondary/50 px-3 py-2.5 text-left transition hover:border-primary hover:bg-primary/10"
                    >
                      <span>
                        <span className="block text-sm font-bold text-foreground">{o.label}</span>
                        <span className="num block text-xs text-muted-foreground">{brl(o.price)}</span>
                      </span>
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground"><Plus className="h-4 w-4" /></span>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          );
        })}
        {list.length === 0 && <div className="w-full py-10 text-center text-sm text-muted-foreground">Nenhum produto encontrado</div>}
      </div>
    </div>
  );
}
