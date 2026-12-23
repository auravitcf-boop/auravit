import { friendlyError } from "@/utils/validation";
import { useState, useEffect } from "react";
import { Check, Plus, PackagePlus, Minus, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  hasAmpouleVariant,
  hasStockControl,
  isSoldOut,
  stockLabel,
  stockWords,
  type Product,
} from "@/types";
import { useStockAdjust, useStockMoves } from "@/hooks/useDb";
import { toInt, plural } from "@/components/admin/products/product-model";

/** Campo numérico com − e +. */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  className,
}: {
  label?: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      {label && (
        <span className="block text-[11px] font-semibold text-muted-foreground">{label}</span>
      )}
      <div className="flex h-10 items-center rounded-xl border border-border bg-muted/30">
        <button
          type="button"
          aria-label="Menos"
          onClick={() => onChange(Math.max(min, value - 1))}
          className="tap grid h-10 w-9 place-items-center text-muted-foreground hover:text-foreground"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          value={String(value)}
          inputMode="numeric"
          onChange={(e) => onChange(Math.max(min, toInt(e.target.value)))}
          className="num h-full w-full min-w-0 bg-transparent text-center text-sm font-bold text-foreground outline-none"
        />
        <button
          type="button"
          aria-label="Mais"
          onClick={() => onChange(value + 1)}
          className="tap grid h-10 w-9 place-items-center text-muted-foreground hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Etiqueta "4 cx + 3 amp" com cor: vermelho esgotado, laranja pouco, cinza sem controle. */
export function StockPill({ p, className }: { p: Product; className?: string }) {
  const out = isSoldOut(p);
  const low = hasStockControl(p) && !out && (p.closedBoxes ?? 0) <= 1;
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-lg px-2 py-0.5 text-[11px] font-semibold tabular-nums",
        !hasStockControl(p)
          ? "border border-dashed border-border text-muted-foreground"
          : out
            ? "bg-destructive/15 text-destructive"
            : low
              ? "bg-warning/15 text-warning"
              : "bg-success/15 text-success",
        className,
      )}
    >
      {out ? "Esgotado" : stockLabel(p, true)}
    </span>
  );
}

export const REASON: Record<string, string> = {
  entrada: "Entrada",
  ajuste: "Correção",
  pedido: "Pedido",
  devolucao: "Devolução",
};

export const fmtDelta = (b: number, a: number, curto = "cx") =>
  [b ? `${b > 0 ? "+" : ""}${b} ${curto}` : "", a ? `${a > 0 ? "+" : ""}${a} amp` : ""]
    .filter(Boolean)
    .join(" ") || "0";

/** Últimos movimentos do produto. */
export function StockHistory({ product }: { product: Product }) {
  const { data: moves = [] } = useStockMoves(product.id);
  const curto = stockWords(product).curto;
  if (!moves.length)
    return <p className="text-[11px] text-muted-foreground">Nenhum movimento ainda.</p>;
  return (
    <ul className="space-y-1">
      {moves.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-muted-foreground">
            {new Date(m.createdAt).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
            })}{" "}
            · {REASON[m.reason] ?? m.reason}
          </span>
          <span
            className={cn(
              "num font-semibold",
              m.boxes + m.ampoules >= 0 ? "text-success" : "text-destructive",
            )}
          >
            {fmtDelta(m.boxes, m.ampoules, curto)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Editor de estoque: "Correção" (define caixas e ampolas exatas) e "Entrada" (soma o que chegou).
 * Toda mudança vai pelo histórico de estoque.
 */
export function StockEditor({
  product,
  onDone,
  showHistory = true,
}: {
  product: Product;
  onDone?: () => void;
  showHistory?: boolean;
}) {
  const adjust = useStockAdjust();
  // Ampolas só para quem vende ampola (ou ainda tem ampolas soltas lançadas); perfumes e outros contam unidades.
  const amp = hasAmpouleVariant(product) || (product.looseAmpoules ?? 0) > 0;
  const words = stockWords(product);
  const ctl = hasStockControl(product);
  const [tab, setTab] = useState<"entrada" | "ajuste">("ajuste");
  const [inBoxes, setInBoxes] = useState(1);
  const [inAmp, setInAmp] = useState(0);
  const [fixBoxes, setFixBoxes] = useState(product.closedBoxes ?? 0);
  const [fixAmp, setFixAmp] = useState(product.looseAmpoules ?? 0);

  useEffect(() => {
    setFixBoxes(product.closedBoxes ?? 0);
    setFixAmp(product.looseAmpoules ?? 0);
  }, [product.closedBoxes, product.looseAmpoules]);

  const run = async (boxes: number, ampoules: number, reason: "entrada" | "ajuste") => {
    if (!boxes && !ampoules && ctl) return toast("Nada para mudar");
    try {
      await adjust.mutateAsync({ productId: product.id, boxes, ampoules, reason });
      toast.success(reason === "entrada" ? "Entrada lançada" : "Estoque corrigido");
      setInBoxes(1);
      setInAmp(0);
      onDone?.();
    } catch (e: any) {
      toast.error(friendlyError(e, "Falha ao salvar o estoque"));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Em estoque
          </p>
          <p className="text-base font-bold text-foreground">
            {ctl ? stockLabel(product) : "Sem controle de estoque"}
          </p>
        </div>
        <StockPill p={product} />
      </div>

      <div className="flex rounded-xl bg-muted/50 p-1 text-xs font-semibold">
        {(
          [
            ["ajuste", "Correção", SlidersHorizontal],
            ["entrada", "Entrada", PackagePlus],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 transition",
              tab === k
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === "entrada" ? (
        <div className="space-y-3">
          <div className={cn("grid gap-2", amp ? "grid-cols-2" : "grid-cols-1")}>
            <Stepper label={`+ ${words.campo}`} value={inBoxes} onChange={setInBoxes} />
            {amp && <Stepper label="+ Ampolas soltas" value={inAmp} onChange={setInAmp} />}
          </div>
          <button
            type="button"
            disabled={adjust.isPending}
            onClick={() => run(inBoxes, inAmp, "entrada")}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
          >
            <PackagePlus className="h-4 w-4" /> Lançar entrada
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className={cn("grid gap-2", amp ? "grid-cols-2" : "grid-cols-1")}>
            <Stepper label={words.campo} value={fixBoxes} onChange={setFixBoxes} />
            {amp && <Stepper label="Ampolas soltas" value={fixAmp} onChange={setFixAmp} />}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {amp
              ? "Coloque o que tem de verdade na prateleira: caixas ainda lacradas e ampolas soltas de caixas abertas."
              : `Coloque quantas ${words.varios} tem de verdade na prateleira.`}
          </p>
          <button
            type="button"
            disabled={adjust.isPending}
            onClick={() =>
              run(
                fixBoxes - (product.closedBoxes ?? 0),
                fixAmp - (product.looseAmpoules ?? 0),
                "ajuste",
              )
            }
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-foreground text-sm font-bold text-background transition hover:opacity-90 disabled:opacity-50"
          >
            <Check className="h-4 w-4" /> Salvar correção
          </button>
        </div>
      )}

      {showHistory && ctl && (
        <div className="border-t border-border/60 pt-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Últimos movimentos
          </p>
          <StockHistory product={product} />
        </div>
      )}
    </div>
  );
}

/** Cor do ponto do estoque: verde em estoque, amarelo pouco, vermelho esgotado, laranja encomenda, cinza sem controle. */
export function stockColor(p: Product) {
  if (isSoldOut(p)) return "#ff8585";
  if (p.stock === "preorder") return "#fb923c";
  if (!hasStockControl(p)) return "#6f7780";
  return (p.closedBoxes ?? 0) <= 1 ? "#f7bd5a" : "#4ade9c";
}

/** "12 caixas"; ao passar o mouse na linha (ou tocar, no celular) mostra o total em ampolas. */
export function StockText({ p, flipped }: { p: Product; flipped?: boolean }) {
  if (isSoldOut(p)) return <span>Esgotado</span>;
  if (p.stock === "preorder") return <span>Encomenda</span>;
  if (!hasStockControl(p)) return <span>Lançar</span>;
  const boxes = p.closedBoxes ?? 0;
  const loose = p.looseAmpoules ?? 0;
  const w = stockWords(p);
  const main =
    boxes > 0 || !loose ? plural(boxes, w.um, w.varios) : plural(loose, "ampola", "ampolas");
  const perBox = hasAmpouleVariant(p) ? (p.unitsPerBox ?? 0) : 0;
  if (boxes <= 0 || !perBox) return <span>{main}</span>;
  const total = plural(boxes * perBox + loose, "ampola", "ampolas");
  if (flipped != null) return <span>{flipped ? total : main}</span>;
  return (
    <span className="inline-grid text-right">
      <span className="transition-opacity [grid-area:1/1] group-hover/row:opacity-0">{main}</span>
      <span className="opacity-0 transition-opacity [grid-area:1/1] group-hover/row:opacity-100">
        {total}
      </span>
    </span>
  );
}

/** Celular: "12 caixas ●" na linha do preço; o toque alterna para ampolas. */
export function StockInline({ p }: { p: Product }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setFlipped((v) => !v);
      }}
      className="tap num inline-flex items-center gap-1.5 whitespace-nowrap"
    >
      <StockText p={p} flipped={flipped} />
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stockColor(p) }} />
    </button>
  );
}

/** Estoque na lista; clicando abre o editor num balão. */
export function StockPopover({ p }: { p: Product }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title="Ver e ajustar o estoque"
          className="group/stock num inline-flex max-w-full items-center justify-end gap-2 whitespace-nowrap rounded-md text-sm font-bold text-foreground"
        >
          <StockText p={p} />
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: stockColor(p) }}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 max-w-[calc(100vw-2rem)] rounded-xl border-border bg-popover p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="mb-3 truncate text-sm font-bold text-foreground">{p.name}</p>
        <StockEditor product={p} onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

/** Cores fortes da pílula de estoque (opção E4). */
export const STOCK_TONE = { ok: "#00e676", low: "#ffb300", out: "#ff3b3b", pre: "#b0bac5" };

export type StockBit = { n?: number; unit: string };

/**
 * Pílula de estoque: só as caixas ("8 caixas") e, com o mouse em cima, o total em ampolas ("32 ampolas").
 * Sem caixa fechada mostra as ampolas soltas.
 * Sem número (Esgotado, Encomenda, Lançar) mostra só o texto.
 */
export function stockBadge(p: Product): { color: string; box: StockBit; amp?: StockBit } {
  if (isSoldOut(p)) return { color: STOCK_TONE.out, box: { unit: "Esgotado" } };
  if (p.stock === "preorder") return { color: STOCK_TONE.pre, box: { unit: "Encomenda" } };
  if (!hasStockControl(p)) return { color: STOCK_TONE.pre, box: { unit: "Lançar" } };
  const boxes = p.closedBoxes ?? 0;
  const loose = p.looseAmpoules ?? 0;
  const w = stockWords(p);
  const color = boxes <= 1 ? STOCK_TONE.low : STOCK_TONE.ok;
  if (boxes <= 0) return { color, box: { n: loose, unit: loose === 1 ? "ampola" : "ampolas" } };
  const box = { n: boxes, unit: boxes === 1 ? w.um : w.varios };
  const perBox = hasAmpouleVariant(p) ? (p.unitsPerBox ?? 0) : 0;
  if (!perBox) return { color, box };
  const total = boxes * perBox + loose;
  return { color, box, amp: { n: total, unit: total === 1 ? "ampola" : "ampolas" } };
}

export function StockBitView({
  bit,
  color,
  small,
}: {
  bit: StockBit;
  color: string;
  small?: boolean;
}) {
  if (bit.n == null)
    return (
      <span className={cn("font-extrabold", small ? "text-[11px]" : "text-xs")} style={{ color }}>
        {bit.unit}
      </span>
    );
  return (
    <>
      <b
        className={cn("num font-extrabold leading-none", small ? "text-[14px]" : "text-[17px]")}
        style={{ color }}
      >
        {bit.n}
      </b>
      <span className={cn("font-bold text-[#cfd6dd]", small ? "text-[10.5px]" : "text-[11px]")}>
        {bit.unit}
      </span>
    </>
  );
}

export function StockDialog({
  p,
  open,
  onOpenChange,
}: {
  p: Product;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-xl border-border bg-popover p-5">
        <DialogHeader>
          <DialogTitle className="truncate pr-6 text-left text-base font-extrabold">
            {p.name}
          </DialogTitle>
        </DialogHeader>
        <StockEditor product={p} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
