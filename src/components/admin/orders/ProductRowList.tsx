import { useState } from "react";
import { Package, Plus, Search } from "lucide-react";
import type { Product } from "@/types";
import { hasAmpouleVariant } from "@/types";
import { brl } from "@/utils/format";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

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
      <ul className="max-h-[360px] divide-y divide-border/60 overflow-y-auto rounded-2xl border border-border bg-card/40 custom-scrollbar">
        {list.map((p) => {
          const count = counts[p.id] ?? 0;
          const opts: { id: Variant; label: string; price: number }[] = [{ id: "box", label: "Caixa", price: p.price }];
          if (hasAmpouleVariant(p)) opts.push({ id: "unit", label: "Ampola", price: p.ampoulePrice! });
          return (
            <li key={p.id} className={cn("flex items-center gap-3 px-3 py-2.5", count > 0 && "bg-primary/5")}>
              <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary/60">
                {p.image ? <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-contain" /> : <Package className="h-5 w-5 text-muted-foreground" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{p.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {p.brand || "—"}
                  {p.stockQuantity != null && <> · <span className={p.stockQuantity > 0 ? "text-success" : "text-destructive"}>{p.stockQuantity > 0 ? `${p.stockQuantity} em estoque` : "Sem estoque"}</span></>}
                </span>
              </span>
              {count > 0 && <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{count}</span>}
              <span className="flex shrink-0 gap-1.5">
                {opts.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onPick(p.id, o.id)}
                    className="flex items-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-2.5 py-1.5 text-left transition hover:border-primary hover:bg-primary/10"
                  >
                    <span>
                      <span className="block text-[10px] font-semibold uppercase text-muted-foreground">{o.label}</span>
                      <span className="num block text-xs font-bold text-foreground">{brl(o.price)}</span>
                    </span>
                    <Plus className="h-3.5 w-3.5 text-primary" />
                  </button>
                ))}
              </span>
            </li>
          );
        })}
        {list.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">Nenhum produto encontrado</li>}
      </ul>
    </div>
  );
}
