import { useState } from "react";
import { Package, Plus, Search } from "lucide-react";
import type { Product } from "@/types";
import { effectivePrice, hasAmpouleVariant } from "@/types";
import { brl } from "@/utils/format";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
        <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar produto por nome ou marca..."
          className="h-[46px] rounded-full border-border bg-[#12161b] pl-11 shadow-none"
        />
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-3 rounded-xl bg-[#12161b] p-3 sm:flex sm:gap-4 sm:overflow-x-auto sm:p-4 custom-scrollbar">
        {list.map((p) => {
          const count = counts[p.id] ?? 0;
          // Mesmo preço do checkout: promocional quando preenchido e menor que a venda.
          const opts: { id: Variant; label: string; price: number; listPrice: number }[] = [
            { id: "box", label: "Caixa", price: effectivePrice(p.price, p.promoPrice), listPrice: p.price },
          ];
          if (hasAmpouleVariant(p) && p.ampoulePrice != null)
            opts.push({
              id: "unit",
              label: "Ampola",
              price: effectivePrice(p.ampoulePrice, p.ampoulePromoPrice),
              listPrice: p.ampoulePrice,
            });
          return (
            <Popover key={p.id} open={openId === p.id} onOpenChange={(o) => setOpenId(o ? p.id : null)}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={p.name}
                  title={p.name}
                  className="group flex h-auto w-full min-w-0 shrink-0 flex-col gap-2 p-0 text-left shadow-none hover:bg-transparent sm:w-[150px]"
                >
                  <span
                    className={cn(
                      "relative block aspect-square w-full rounded-2xl border-2 bg-tile transition-all group-hover:border-primary/60",
                      openId === p.id || count > 0 ? "border-primary" : "border-transparent",
                    )}
                  >
                    <span className="grid h-full w-full place-items-center overflow-hidden rounded-[14px]">
                      {p.image ? (
                        <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-contain p-2" />
                      ) : (
                        <Package className="h-7 w-7 text-muted-foreground" />
                      )}
                    </span>
                    {count > 0 && (
                      <span className="num absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                        {count}
                      </span>
                    )}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 rounded-2xl p-2" align="center">
                <div className="px-2 pb-2 pt-1">
                  <div className="text-sm font-bold text-foreground">{p.name}</div>
                  {p.brand && <div className="text-[11px] text-muted-foreground">{p.brand}</div>}
                </div>
                <div className="space-y-1.5">
                  {opts.map((o) => (
                    <Button
                      key={o.id}
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        onPick(p.id, o.id);
                        setOpenId(null);
                      }}
                      className="flex h-auto min-h-11 w-full items-center justify-between rounded-xl border border-border bg-transparent px-3 py-2.5 text-left transition hover:border-primary hover:bg-[#12273b]"
                    >
                      <span>
                        <span className="block text-sm font-bold text-foreground">{o.label}</span>
                        <span className="num block text-xs text-muted-foreground">
                          {o.listPrice > o.price && (
                            <span className="mr-1 line-through opacity-70">{brl(o.listPrice)}</span>
                          )}
                          {brl(o.price)}
                        </span>
                      </span>
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground">
                        <Plus className="h-4 w-4" />
                      </span>
                    </Button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          );
        })}
        {list.length === 0 && (
          <div className="col-span-2 w-full py-10 text-center text-sm text-muted-foreground">
            Nenhum produto encontrado
          </div>
        )}
      </div>
    </div>
  );
}
