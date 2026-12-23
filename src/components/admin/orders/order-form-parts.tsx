import { useEffect, useState, useRef } from "react";
import { ChevronDown, Search, X, Package, MapPin, ChevronRight, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { type OrderItem, type Product, hasAmpouleVariant } from "@/types";
import { brl } from "@/utils/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export type DraftItem = OrderItem & { _key: string };

/** Seção recolhível (endereço, mais opções): fechada por padrão, abre ao clicar. */
export function Fold({
  title,
  hint,
  icon: Icon = MapPin,
  solid,
  plain,
  children,
}: {
  title: string;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  solid?: boolean;
  /** Sem quadro: só a linha com título (usado em "Mais opções"). */
  plain?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={cn(
        plain ? "" : "rounded-xl border bg-card/40",
        !plain && (solid ? "border-border" : "border-dashed border-border"),
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn("flex w-full items-center gap-3 text-left", plain ? "py-1" : "px-4 py-3.5")}
      >
        <Icon className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-foreground">{title}</span>
          {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className={cn(plain ? "pt-4" : "border-t border-border px-4 py-5")}>{children}</div>
      )}
    </div>
  );
}

/** Etapa do pedido, igual ao checkout: aberta, concluída (linha com "Alterar") ou aguardando. */
export function StepBlock({
  n,
  title,
  state,
  summary,
  hint,
  action,
  onEdit,
  children,
}: {
  n: number;
  title: string;
  state: "open" | "done" | "wait";
  summary?: string;
  hint?: string;
  action?: React.ReactNode;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  if (state === "open")
    return (
      <section className="min-w-0 rounded-xl border border-primary bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
            {n}
          </span>
          <h3 className="min-w-0 flex-1 text-[17px] font-extrabold text-foreground">{title}</h3>
          {action}
        </div>
        <div className="space-y-4">{children}</div>
      </section>
    );
  const done = state === "done";
  return (
    <section
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 sm:px-5",
        !done && "opacity-55",
      )}
    >
      <span
        className={cn(
          "grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold",
          done ? "bg-[#059669] text-white" : "bg-secondary text-muted-foreground",
        )}
      >
        {done ? <Check className="h-3.5 w-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-extrabold text-foreground">{title}</h3>
        <p className="truncate text-[13px] text-muted-foreground">{done ? summary : hint}</p>
      </div>
      {done && (
        <Button
          type="button"
          variant="outline"
          onClick={onEdit}
          className="h-9 shrink-0 rounded-[10px] border-border bg-transparent px-3 text-[13px] font-bold"
        >
          Alterar
        </Button>
      )}
    </section>
  );
}

/** Linha de escolha única (entrega e pagamento). */
export function ChoiceRow({
  on,
  icon,
  title,
  text,
  price,
  onClick,
}: {
  on: boolean;
  icon: React.ReactNode;
  title: string;
  text: string;
  price?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-[10px] border px-3.5 py-3 text-left transition",
        on ? "border-primary bg-[#12273b]" : "border-border hover:bg-accent",
      )}
    >
      <span
        className={cn(
          "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2",
          on ? "border-primary" : "border-[#5d7690]",
        )}
      >
        {on && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
      </span>
      <span className={cn("shrink-0", on ? "text-[#6db5f7]" : "text-muted-foreground")}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-foreground">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
      {price && <span className="num shrink-0 text-sm font-bold text-foreground">{price}</span>}
    </button>
  );
}

export function ProductPicker({
  products,
  onPick,
}: {
  products: Product[];
  onPick: (id: string, v: "unit" | "box") => void;
}) {
  const [term, setTerm] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const scrollRef = useRef<HTMLUListElement>(null);

  const filtered = products
    .filter(
      (p) =>
        p.available &&
        (p.name.toLowerCase().includes(term.toLowerCase()) ||
          (p.brand && p.brand.toLowerCase().includes(term.toLowerCase()))),
    )
    .slice(0, 10);

  useEffect(() => {
    setActiveIndex(-1);
  }, [term]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (selectedProduct) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      const p = filtered[activeIndex];
      if (p) onSelect(p);
    }
  };

  const onSelect = (p: Product) => {
    const variants = [];
    variants.push({ id: "box", label: "Caixa", price: p.price });
    if (hasAmpouleVariant(p)) {
      variants.push({ id: "unit", label: "Ampola", price: p.ampoulePrice! });
    }

    if (variants.length === 1) {
      onPick(p.id, variants[0].id as "box" | "unit");
      setTerm("");
      setSelectedProduct(null);
    } else {
      setSelectedProduct(p);
    }
  };

  return (
    <div className="w-full">
      {!selectedProduct ? (
        <div className="relative w-full max-w-xl mx-auto group">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
            <Input
              placeholder="Buscar produto por nome ou código..."
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-14 w-full border-border bg-muted/20 pl-12 pr-10 text-base text-foreground placeholder:text-muted-foreground focus:bg-muted/30 focus:ring-0 rounded-lg transition-all"

              autoFocus
            />
            {term && (
              <button
                onClick={() => setTerm("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {term && (
            <div className="absolute left-0 top-full z-[100] mt-2 w-full overflow-hidden rounded-lg border border-border bg-popover shadow-2xl animate-in fade-in slide-in-from-top-2">
              <ul ref={scrollRef} className="max-h-[300px] overflow-y-auto py-2">
                {filtered.map((p, i) => (
                  <li
                    key={p.id}
                    onClick={() => onSelect(p)}
                    className={cn(
                      "flex items-center justify-between px-4 py-3 cursor-pointer transition-colors rounded-lg mx-1",
                      i === activeIndex
                        ? "bg-primary/10 text-foreground"
                        : "hover:bg-accent/50 text-foreground",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted/20 text-muted-foreground border border-border/50">
                        <Package className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold">{p.name}</div>
                        <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                          {p.brand}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </li>
                ))}
                {filtered.length === 0 && (
                  <li className="px-4 py-8 text-center">
                    <div className="text-sm text-muted-foreground mb-4">
                      Nenhum produto encontrado
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-border/50 text-xs font-bold uppercase tracking-wider hover:bg-accent/50"
                      onClick={() => {
                        toast.info("Use o botão 'Novo Produto' na aba de Cadastro");
                      }}
                    >
                      Cadastrar novo produto
                    </Button>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 sm:p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-display text-xl text-foreground">{selectedProduct.name}</h3>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">
                  {selectedProduct.brand}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedProduct(null)}
                className="rounded-lg hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">
              Selecione a apresentação
            </p>

            <div className="space-y-3 mb-8">
              <label className="relative flex cursor-pointer items-center justify-between rounded-lg border border-border bg-muted/10 p-4 transition-all hover:bg-muted/20 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/20 border border-border/50 text-muted-foreground">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-foreground">Caixa</div>
                    <div className="text-[10px] text-muted-foreground">1 unidade</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-primary">
                    {brl(selectedProduct.price)}
                  </span>
                  <input
                    type="radio"
                    name="presentation"
                    value="box"
                    defaultChecked
                    className="h-4 w-4 accent-primary"
                  />
                </div>
              </label>

              {hasAmpouleVariant(selectedProduct) && (
                <label className="relative flex cursor-pointer items-center justify-between rounded-lg border border-border bg-muted/10 p-4 transition-all hover:bg-muted/20 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/20 border border-border/50 text-muted-foreground">
                      <div className="h-5 w-5 rotate-45 border-2 border-current rounded-lg flex items-center justify-center">
                        <div className="h-2 w-2 bg-current rounded-lg" />
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">Ampola</div>
                      <div className="text-[10px] text-muted-foreground">1 unidade</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold text-primary">
                      {brl(selectedProduct.ampoulePrice!)}
                    </span>
                    <input
                      type="radio"
                      name="presentation"
                      value="unit"
                      className="h-4 w-4 accent-primary"
                    />
                  </div>
                </label>
              )}
            </div>

            <Button
              className="w-full h-12 rounded-lg bg-primary font-bold text-primary-foreground shadow-lg shadow-primary/10 border border-primary/20 hover:bg-primary/90 transition-all"
              onClick={() => {
                const checked = document.querySelector(
                  'input[name="presentation"]:checked',
                ) as HTMLInputElement;
                onPick(selectedProduct.id, checked.value as "box" | "unit");
                setTerm("");
                setSelectedProduct(null);
              }}
            >
              Confirmar seleção
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
