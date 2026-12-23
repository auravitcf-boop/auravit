import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreHorizontal,
  GripVertical,
  Package,
  Pencil,
  PackagePlus,
  Trash2,
  EyeOff,
  Eye,
} from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/utils/format";
import {
  effectivePrice,
  hasAmpouleVariant,
  productAmpouleProfit,
  productProfit,
  type Product,
} from "@/types";
import { useDragOrder } from "@/components/admin/products/useDragOrder";
import { situationTag, situationOf, plural } from "@/components/admin/products/product-model";
import {
  stockBadge,
  StockBitView,
  StockDialog,
  StockInline,
  StockText,
  stockColor,
} from "@/components/admin/products/product-stock";

/**
 * Foto quadrada igual à de Pedidos: fundo branco e margem de 14% em volta.
 * A foto fica fora do fluxo (absolute), senão fotos recortadas rente (Thera,
 * perfumes) ficam no tamanho original e são cortadas pelo canto arredondado.
 */
export function ProductPhoto({ p, size = 56 }: { p: Product; size?: number }) {
  return (
    <span
      className="relative block shrink-0 rounded-2xl bg-tile"
      style={{ width: size, height: size }}
    >
      <span className="absolute inset-0 block overflow-hidden rounded-[14px] p-[14%]">
        {p.image ? (
          <img
            src={p.image}
            alt=""
            loading="lazy"
            decoding="async"
            className="block h-full w-full object-contain"
          />
        ) : (
          <span className="grid h-full w-full place-items-center">
            <Package className="h-5 w-5 text-slate-400" />
          </span>
        )}
      </span>
    </span>
  );
}

/** Valor da caixa; com o mouse em cima (ou um toque, no celular) troca para o da ampola. */
export function Swap({
  box,
  amp,
  flipped,
}: {
  box: React.ReactNode;
  amp?: React.ReactNode;
  flipped?: boolean;
}) {
  if (amp == null) return <>{box}</>;
  return (
    <span className="inline-grid">
      <span
        className={cn(
          "transition-opacity duration-150 [grid-area:1/1] group-hover/swap:opacity-0",
          flipped && "opacity-0",
        )}
      >
        {box}
      </span>
      <span
        className={cn(
          "opacity-0 transition-opacity duration-150 [grid-area:1/1] group-hover/swap:opacity-100",
          flipped && "opacity-100",
        )}
      >
        {amp}
      </span>
    </span>
  );
}

/** Troca `box` por `amp` com o mouse no cartão (grupo `row`) ou com um toque (`flipped`). */
export function CardSwap({
  box,
  amp,
  flipped,
  end,
}: {
  box: React.ReactNode;
  amp?: React.ReactNode;
  flipped: boolean;
  /** Alinha à direita (colunas de valores). */
  end?: boolean;
}) {
  if (amp == null) return <>{box}</>;
  const base =
    "inline-flex items-baseline gap-1 whitespace-nowrap transition duration-150 [grid-area:1/1]";
  return (
    <span className={cn("inline-grid", end && "justify-items-end")}>
      <span
        className={cn(
          base,
          flipped
            ? "-translate-y-1 opacity-0"
            : "group-hover/row:-translate-y-1 group-hover/row:opacity-0",
        )}
      >
        {box}
      </span>
      <span
        className={cn(
          base,
          flipped
            ? "opacity-100"
            : "translate-y-1 opacity-0 group-hover/row:translate-y-0 group-hover/row:opacity-100",
        )}
      >
        {amp}
      </span>
    </span>
  );
}

/**
 * Cartão da lista: foto quadrada com a pílula de estoque no canto de baixo, marca, nome e preço.
 * Com o mouse em cima (ou um toque no preço, no celular) o cartão entra no "modo ampola":
 * estoque em ampolas e preço da ampola.
 */
export function ProductCard({
  p,
  onEdit,
  onDelete,
  onView,
  grip,
  rowRef,
  dragging,
}: {
  p: Product;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
  /** Alça de arrastar, quando o cartão pode mudar de ordem. */
  grip?: React.ReactNode;
  rowRef?: (el: HTMLElement | null) => void;
  dragging?: boolean;
}) {
  const sale = effectivePrice(p.price, p.promoPrice);
  const noPrice = !(sale > 0);
  const amp = hasAmpouleVariant(p) ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice) : null;
  const perBox = p.unitsPerBox ?? 0;
  const tag = situationTag(p);
  const stock = stockBadge(p);
  const [stockOpen, setStockOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  return (
    <div
      ref={rowRef}
      className={cn(
        "group/row relative flex min-w-0 flex-col gap-2 rounded-2xl border bg-card p-2.5 transition",
        dragging
          ? "z-10 border-primary ring-1 ring-primary/40"
          : "border-border hover:border-[#3a434e]",
      )}
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => onEdit(p)}
          aria-label={`Editar ${p.name}`}
          className="relative block aspect-square w-full rounded-xl bg-tile"
        >
          <span className="absolute inset-0 block overflow-hidden rounded-xl p-[14%]">
            {p.image ? (
              <img
                src={p.image}
                alt=""
                loading="lazy"
                decoding="async"
                className="block h-full w-full object-contain"
              />
            ) : (
              <span className="grid h-full w-full place-items-center">
                <Package className="h-7 w-7 text-slate-400" />
              </span>
            )}
          </span>
        </button>
        {grip && (
          <span
            className={cn(
              "absolute left-1.5 top-1.5 rounded-lg bg-[#0d1013d9] transition-opacity",
              !dragging &&
                "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-within:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100",
            )}
          >
            {grip}
          </span>
        )}
        <button
          type="button"
          onClick={() => setStockOpen(true)}
          title="Ajustar estoque"
          className="absolute bottom-2 left-2 inline-flex max-w-[calc(100%-1rem)] items-baseline gap-1 rounded-xl border-[1.5px] bg-[#0d1013e6] px-2.5 py-[5px]"
          style={{ borderColor: stock.color }}
        >
          <CardSwap
            box={<StockBitView bit={stock.box} color={stock.color} />}
            amp={stock.amp && <StockBitView bit={stock.amp} color={stock.color} />}
            flipped={flipped}
          />
        </button>
      </div>
      <div className="min-w-0 px-0.5">
        {p.brand && (
          <span className="block truncate text-[11px] font-bold uppercase tracking-[0.04em] text-muted-foreground">
            {p.brand}
          </span>
        )}
        <button
          type="button"
          onClick={() => onEdit(p)}
          className="line-clamp-2 max-w-full text-left text-[14px] font-extrabold leading-snug text-foreground"
        >
          {p.name}
        </button>
        {situationOf(p) !== "sale" && (
          <span
            className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold"
            style={{ color: tag.color }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tag.color }} />
            {tag.label}
          </span>
        )}
      </div>
      <div className="mt-auto flex items-end gap-1 px-0.5">
        <button
          type="button"
          onClick={() => amp != null && setFlipped((v) => !v)}
          className={cn("min-w-0 flex-1 text-left", amp == null && "cursor-default")}
          title={amp != null ? "Passe o mouse para ver a ampola" : undefined}
        >
          {noPrice ? (
            <span className="text-sm font-bold text-warning">sem preço</span>
          ) : (
            <>
              <span className="num block whitespace-nowrap text-[15px] font-extrabold text-foreground">
                <CardSwap
                  box={brl(sale)}
                  amp={amp != null ? brl(amp) : undefined}
                  flipped={flipped}
                />
              </span>
              <span className="block truncate text-[11px] font-semibold text-muted-foreground">
                {amp != null ? (
                  <CardSwap
                    box={
                      perBox > 0 ? `a caixa (${plural(perBox, "ampola", "ampolas")})` : "a caixa"
                    }
                    amp="a ampola"
                    flipped={flipped}
                  />
                ) : (
                  "unidade"
                )}
              </span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => onView(p)}
          aria-label={`Ver resumo de ${p.name}`}
          title="Ver resumo"
          className="tap grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        >
          <Eye className="h-4 w-4" />
        </button>
        <ProductMoreMenu
          p={p}
          onEdit={onEdit}
          onDelete={onDelete}
          onStock={() => setStockOpen(true)}
        />
      </div>
      <StockDialog p={p} open={stockOpen} onOpenChange={setStockOpen} />
    </div>
  );
}

/** ⋯ do produto: editar, ajustar estoque e excluir. */
export function ProductMoreMenu({
  p,
  onEdit,
  onDelete,
  onStock,
  onView,
}: {
  p: Product;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onStock: () => void;
  /** Mostra "Ver resumo" no menu (na lista, que não tem o botão do olho). */
  onView?: (p: Product) => void;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Mais ações"
          className="tap grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-[10px] p-1.5">
        {onView && (
          <DropdownMenuItem onClick={() => onView(p)} className="gap-2.5 py-2 font-semibold">
            <Eye className="h-4 w-4" /> Ver resumo
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => onEdit(p)} className="gap-2.5 py-2 font-semibold">
          <Pencil className="h-4 w-4" /> Editar produto
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onStock} className="gap-2.5 py-2 font-semibold">
          <PackagePlus className="h-4 w-4" /> Ajustar estoque
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => onDelete(p)}
          className="gap-2.5 py-2 font-semibold text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          <Trash2 className="h-4 w-4" /> Excluir produto
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Linha da lista, no formato de antes (16/12): foto, nome com marca e preço da ampola, e as colunas
 * Lucro · Preço · Estoque. O estoque mostra as caixas e, com o mouse na linha, o total em ampolas;
 * clicando nele abre o ajuste. No celular, preço e estoque vão para baixo do nome.
 */
export function ProductListRow({
  p,
  onEdit,
  onDelete,
  onView,
  grip,
  rowRef,
  dragging,
}: {
  p: Product;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
  grip?: React.ReactNode;
  rowRef?: (el: HTMLElement | null) => void;
  dragging?: boolean;
}) {
  const sale = effectivePrice(p.price, p.promoPrice);
  const noPrice = !(sale > 0);
  const hasAmp = hasAmpouleVariant(p);
  const ampSale = hasAmp ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice) : 0;
  const hasCost = (p.costPrice ?? 0) > 0;
  const profit = productProfit({ ...p, price: sale });
  const pct = sale > 0 ? Math.round((profit / sale) * 100) : 0;
  const tag = situationTag(p);
  const sub = [p.brand, hasAmp && ampSale > 0 ? `ampola ${brl(ampSale)}` : ""]
    .filter(Boolean)
    .join(" · ");
  const [stockOpen, setStockOpen] = useState(false);
  return (
    <div
      ref={rowRef}
      className={cn(
        "group/row relative flex items-center gap-3 border-t border-[#222931] py-3 pr-3 transition first:border-t-0 sm:gap-4 sm:pr-4",
        // Com mouse, a alça fica por cima da margem esquerda (não ocupa espaço); no celular, ao lado da foto.
        grip ? "pl-1 [@media(hover:hover)]:pl-4" : "pl-3 sm:pl-4",
        dragging
          ? "z-10 bg-primary/10 ring-1 ring-inset ring-primary/40"
          : "hover:bg-white/[0.025]",
      )}
    >
      {grip && (
        <span className="flex shrink-0 items-center [@media(hover:hover)]:absolute [@media(hover:hover)]:inset-y-0 [@media(hover:hover)]:left-0 [@media(hover:hover)]:[&>button]:w-4">
          {grip}
        </span>
      )}
      <button
        type="button"
        onClick={() => onEdit(p)}
        className="shrink-0"
        aria-label={`Editar ${p.name}`}
      >
        <ProductPhoto p={p} size={48} />
      </button>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onEdit(p)}
          className="tap block max-w-full text-left text-[15px] font-bold text-foreground"
        >
          <span className="block truncate">{p.name}</span>
        </button>
        <p className="truncate text-[13px] text-muted-foreground">
          {situationOf(p) !== "sale" && (
            <span className="font-semibold" style={{ color: tag.color }}>
              {tag.label}
              {sub ? " · " : ""}
            </span>
          )}
          {sub}
        </p>
        <div className="num mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] font-bold text-foreground md:hidden">
          {noPrice ? <span className="text-warning">sem preço</span> : brl(sale)}
          <span className="text-muted-foreground">·</span>
          <StockInline p={p} />
        </div>
      </div>
      <div className="hidden w-[130px] shrink-0 text-right md:block">
        <div className="text-xs text-muted-foreground">Lucro</div>
        <div className="num whitespace-nowrap text-sm font-bold text-foreground">
          {hasCost && !noPrice ? (
            <>
              {brl(profit)}{" "}
              <span
                className={cn(
                  "text-xs font-semibold",
                  profit >= 0 ? "text-muted-foreground" : "text-destructive",
                )}
              >
                {pct}%
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      </div>
      <div className="hidden w-[150px] shrink-0 text-right md:block">
        <div className="text-xs text-muted-foreground">Preço</div>
        {noPrice ? (
          <div className="text-sm font-bold text-warning">sem preço</div>
        ) : (
          <div className="num whitespace-nowrap text-sm font-bold text-foreground">
            {sale < p.price && (
              <span className="mr-1.5 text-xs font-medium text-muted-foreground line-through">
                {brl(p.price)}
              </span>
            )}
            {brl(sale)}
          </div>
        )}
      </div>
      <div className="hidden w-[116px] shrink-0 text-right md:block">
        <div className="text-xs text-muted-foreground">Estoque</div>
        <button
          type="button"
          onClick={() => setStockOpen(true)}
          title="Ver e ajustar o estoque"
          className="num inline-flex items-center justify-end gap-2 whitespace-nowrap text-sm font-bold text-foreground"
        >
          <StockText p={p} />
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: stockColor(p) }}
          />
        </button>
      </div>
      <ProductMoreMenu
        p={p}
        onEdit={onEdit}
        onDelete={onDelete}
        onStock={() => setStockOpen(true)}
        onView={onView}
      />
      <StockDialog p={p} open={stockOpen} onOpenChange={setStockOpen} />
    </div>
  );
}

/**
 * Alça ⋮⋮ de arrastar. Com mouse, aparece ao passar sobre a linha (grupo `row`);
 * no celular (sem hover) fica sempre visível. Com o foco nela, ↑ ↓ também movem.
 */
export function DragGrip({
  label,
  active,
  small,
  ...handlers
}: {
  label: string;
  active?: boolean;
  small?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type" | "aria-label">) {
  return (
    <button
      type="button"
      aria-label={label}
      title="Arraste para mudar a ordem (ou use ↑ ↓)"
      {...handlers}
      className={cn(
        "tap tap-y grid shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground transition hover:bg-white/[0.05] hover:text-foreground active:cursor-grabbing",
        small ? "h-8 w-6" : "h-10 w-7",
        active
          ? "text-primary"
          : "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100",
      )}
    >
      <GripVertical className={small ? "h-3.5 w-3.5" : "h-4 w-4"} />
    </button>
  );
}

/** Lista de produtos que se reordena arrastando; `onReorder` recebe a ordem antiga e a nova. */
export function SortableProducts({
  items,
  onReorder,
  onEdit,
  onDelete,
  onView,
  list,
}: {
  items: Product[];
  onReorder: (before: string[], after: string[]) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
  /** Linhas (lista de "Todos") em vez de cartões. */
  list?: boolean;
}) {
  const ids = items.map((p) => p.id);
  const { order, dragId, rowRef, gripProps } = useDragOrder(
    ids,
    (next) => onReorder(ids, next),
    !list,
  );
  const byId = new Map(items.map((p) => [p.id, p]));
  if (!items.length) return null;
  const Item = list ? ProductListRow : ProductCard;
  return (
    <div
      className={
        list
          ? undefined
          : "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]"
      }
    >
      {order.map((id) => {
        const p = byId.get(id);
        if (!p) return null;
        return (
          <Item
            key={id}
            p={p}
            onEdit={onEdit}
            onDelete={onDelete}
            onView={onView}
            rowRef={rowRef(id)}
            dragging={dragId === id}
            grip={
              items.length > 1 ? (
                <DragGrip
                  label={
                    list
                      ? `Mover ${p.name} (setas para cima e para baixo)`
                      : `Mover ${p.name} (setas para os lados)`
                  }
                  active={dragId === id}
                  small
                  {...gripProps(id)}
                />
              ) : undefined
            }
          />
        );
      })}
    </div>
  );
}

/** Janela "Resumo do produto": preço, lucro, custo e estoque; nos que têm ampola, o mouse troca os números. */
export function ProductSummaryDialog({
  product: p,
  onOpenChange,
  onEdit,
  onToggleVisible,
  busy,
}: {
  product: Product | null;
  onOpenChange: (open: boolean) => void;
  onEdit: (p: Product) => void;
  onToggleVisible: (p: Product) => void;
  busy?: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  useEffect(() => setFlipped(false), [p?.id]);
  if (!p) return <Dialog open={false} onOpenChange={onOpenChange} />;
  const sale = effectivePrice(p.price, p.promoPrice);
  const profit = productProfit({ ...p, price: sale });
  const pct = sale > 0 ? Math.round((profit / sale) * 100) : 0;
  const cost = (p.costPrice ?? 0) + (p.shippingCost ?? 0);
  const hasAmp = hasAmpouleVariant(p);
  const ampSale = hasAmp ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice) : 0;
  const ampProfit = hasAmp ? productAmpouleProfit({ ...p, ampoulePrice: ampSale }) : 0;
  const ampPct = ampSale > 0 ? Math.round((ampProfit / ampSale) * 100) : 0;
  const ampCost = (p.ampouleCostPrice ?? 0) + (p.ampouleShippingCost ?? 0);
  const off = sale < p.price && p.price > 0 ? Math.round((1 - sale / p.price) * 100) : 0;
  const tag = situationTag(p);
  const sit = situationOf(p);
  const amp = <T,>(v: T) => (hasAmp ? v : undefined);
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100svh-2rem)] w-[calc(100vw-2rem)] max-w-[560px] overflow-y-auto rounded-[22px] border-border bg-[#1b2027] p-5 sm:p-6">
        <DialogHeader className="space-y-0 text-left">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground/70">
            Resumo do produto
          </p>
          <div className="flex items-center gap-4 pt-4">
            <ProductPhoto p={p} size={88} />
            <div className="min-w-0">
              <DialogTitle className="text-lg font-extrabold leading-tight tracking-tight text-foreground sm:text-xl">
                {p.name}
              </DialogTitle>
              <p className="mt-1 truncate text-[13px] font-semibold text-muted-foreground">
                {[p.category, p.subcategory].filter(Boolean).join(" › ") || "Sem categoria"}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span
                  className="inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-extrabold"
                  style={{
                    color: sit === "sale" ? "#4ade9c" : tag.color,
                    backgroundColor: `${sit === "sale" ? "#4ade9c" : tag.color}1f`,
                  }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {sit === "sale" ? "À venda" : tag.label}
                </span>
                {off > 0 && (
                  <span className="inline-flex h-6 items-center rounded-full bg-primary/15 px-2.5 text-[11.5px] font-extrabold text-primary">
                    -{off}%
                  </span>
                )}
              </div>
            </div>
          </div>
        </DialogHeader>

        <button
          type="button"
          onClick={() => hasAmp && setFlipped((v) => !v)}
          className={cn(
            "group/swap mt-5 grid w-full grid-cols-2 gap-2.5 text-left sm:grid-cols-4",
            !hasAmp && "cursor-default",
          )}
        >
          <SummaryBox label="Preço">
            <Swap box={brl(sale)} amp={amp(brl(ampSale))} flipped={flipped} />
            <small className="mt-0.5 block text-xs font-medium text-muted-foreground [&_span]:line-through">
              <Swap
                box={sale < p.price ? brl(p.price) : " "}
                amp={amp(ampSale < (p.ampoulePrice ?? 0) ? brl(p.ampoulePrice ?? 0) : " ")}
                flipped={flipped}
              />
            </small>
          </SummaryBox>
          <SummaryBox label="Lucro" valueClass="text-[#4ade9c]">
            <Swap box={brl(profit)} amp={amp(brl(ampProfit))} flipped={flipped} />
            <small className="mt-0.5 block text-xs font-semibold text-muted-foreground">
              <Swap box={`${pct}% de margem`} amp={amp(`${ampPct}% de margem`)} flipped={flipped} />
            </small>
          </SummaryBox>
          <SummaryBox label="Custo">
            <Swap box={brl(cost)} amp={amp(brl(ampCost))} flipped={flipped} />
            <small className="mt-0.5 block text-xs font-semibold text-muted-foreground">
              com frete
            </small>
          </SummaryBox>
          <SummaryBox label="Estoque">
            <span className="flex items-center gap-1.5">
              <Swap
                box={<StockText p={p} flipped={false} />}
                amp={amp(<StockText p={p} flipped />)}
                flipped={flipped}
              />
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: stockColor(p) }}
              />
            </span>
          </SummaryBox>
        </button>

        <div className="mt-3 overflow-hidden rounded-[13px] border border-border">
          {[
            ["Marca", p.brand || "—"],
            ["Categoria", p.category || "—"],
            ["Subcategoria", p.subcategory || "—"],
          ].map(([k, v]) => (
            <div
              key={k}
              className="flex justify-between gap-3 border-t border-border px-3.5 py-2.5 text-[13.5px] first:border-t-0"
            >
              <span className="font-semibold text-muted-foreground">{k}</span>
              <span className="truncate text-right font-extrabold text-foreground">{v}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex gap-2.5">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onToggleVisible(p)}
            className="h-11 flex-1 rounded-xl font-bold"
          >
            {p.publicVisible ? (
              <>
                <EyeOff className="mr-1.5 h-4 w-4" /> Ocultar
              </>
            ) : (
              <>
                <Eye className="mr-1.5 h-4 w-4" /> Mostrar na loja
              </>
            )}
          </Button>
          <Button onClick={() => onEdit(p)} className="h-11 flex-1 rounded-xl font-bold">
            <Pencil className="mr-1.5 h-4 w-4" /> Editar produto
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SummaryBox({
  label,
  valueClass,
  children,
}: {
  label: string;
  valueClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-[13px] border border-border bg-[#141a20] px-3.5 py-3">
      <span className="block text-[11px] font-extrabold uppercase tracking-[0.07em] text-muted-foreground/70">
        {label}
      </span>
      <div
        className={cn(
          "num mt-1 whitespace-nowrap text-[17px] font-extrabold text-foreground",
          valueClass,
        )}
      >
        {children}
      </div>
    </div>
  );
}
