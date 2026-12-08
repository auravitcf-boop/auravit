import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { useMemo, useState, useEffect, useCallback } from "react";
import {
  Check,
  ChevronDown,
  ImagePlus,
  Package,
  Pencil,
  Plus,
  PackagePlus,
  Search,
  Trash2,
  X,
  AlertCircle,
  LayoutList,
  FileText,
  Info,
  Calculator,
  ArrowRight,
  CheckCircle2,
  ShoppingBag,
  Truck,
  DollarSign,
  Tag,
  Globe,
  Star,
  EyeOff,
  Minus,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="border-b border-border/40 pb-4">
        <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted-foreground/60">{description}</p>}
      </div>
      <div className="grid gap-5">{children}</div>
    </div>
  );
}
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { brl } from "@/utils/format";
import {
  effectivePrice,
  hasStockControl,
  isSoldOut,
  productAmpouleProfit,
  productProfit,
  stockLabel,
  type Product,
} from "@/types";
import {
  useCategories,
  useProducts,
  useProductMutations,
  useSubcategories,
  useBrands,
  useStockAdjust,
  useStockMoves,
  useAppSettings,
  useSettingsMutations,
} from "@/hooks/useDb";
import { uploadProductImage } from "@/services/db";
import { CostAssistant, type CostBreakdown } from "@/components/admin/products/CostAssistant";

const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto").max(80),
  description: z
    .string()
    .trim()
    .max(5000, "Descrição muito longa (máximo de 5.000 caracteres)")
    .optional()
    .transform((v) => v ?? ""),
  category: z.string().trim().min(1, "Selecione uma categoria").max(40),
  subcategory: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => v ?? ""),
  brand: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => v ?? ""),
  price: z.number({ invalid_type_error: "Preço" }).nonnegative(),
  costPrice: z.number({ invalid_type_error: "Custo" }).nonnegative(),
  shippingCost: z.number({ invalid_type_error: "Frete" }).nonnegative(),
  dosesPerUnit: z.number({ invalid_type_error: "Doses/ampola" }).nonnegative(),
  weeksPerDose: z.number({ invalid_type_error: "Semanas/dose" }).nonnegative(),
  image: z.string().trim().min(1, "Envie uma imagem do produto"),
});

type Form = {
  name: string;
  description: string;
  category: string;
  subcategory: string;
  brand: string;
  price: string;
  listPrice: string;
  promoPrice: string;
  costPrice: string;
  shippingCost: string;
  dosesPerUnit: string;
  weeksPerDose: string;
  image: string;
  available: boolean;
  featured: boolean;
  publicVisible: boolean;
  stock: "ready" | "preorder";
  hasAmpoule: boolean;
  ampoulePrice: string;
  ampouleListPrice: string;
  ampoulePromoPrice: string;
  ampouleCostPrice: string;
  ampouleShippingCost: string;
  unitsPerBox: string;
};

const empty: Form = {
  name: "",
  description: "",
  category: "",
  subcategory: "",
  brand: "",
  price: "",
  listPrice: "",
  promoPrice: "",
  costPrice: "",
  shippingCost: "",
  dosesPerUnit: "",
  weeksPerDose: "",
  image: "",
  available: true,
  featured: false,
  publicVisible: true,
  stock: "ready",
  hasAmpoule: false,
  ampoulePrice: "",
  ampouleListPrice: "",
  ampoulePromoPrice: "",
  ampouleCostPrice: "",
  ampouleShippingCost: "",
  unitsPerBox: "6",
};

const num = (v: string) => {
  const t = v.trim();
  if (!t) return 0;
  return Number(t.replace(",", "."));
};

/** Está na vitrine do site e pode ser comprado. */
const isOnSale = (p: Product) => p.available && p.publicVisible;
/** Por que não está à venda (etiqueta na lista). */
const offReason = (p: Product) =>
  !p.publicVisible ? "Oculto" : isSoldOut(p) ? "Esgotado" : !p.available ? "Indisponível" : "";

/** Situação do produto na lista (ponto colorido + nome). */
type ProductSituation = "sale" | "soldout" | "hidden";
const situationOf = (p: Product): ProductSituation =>
  !p.publicVisible ? "hidden" : isOnSale(p) && !isSoldOut(p) ? "sale" : "soldout";
function situationTag(p: Product): { label: string; color: string } {
  const s = situationOf(p);
  if (s === "hidden") return { label: p.stock === "preorder" ? "Oculto · encomenda" : "Oculto", color: "#6f7780" };
  if (s === "soldout") return { label: isSoldOut(p) ? "Esgotado" : "Indisponível", color: "#f7bd5a" };
  if (p.stock === "preorder") return { label: "Encomenda", color: "#6db5f7" };
  return { label: hasStockControl(p) ? `À venda · ${stockLabel(p, true)}` : "À venda", color: "#4ade9c" };
}

/* ---------- Estoque: caixas fechadas + ampolas soltas ---------- */
const toInt = (v: string) => {
  const n = parseInt(v.replace(/[^0-9-]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
};

/** Campo numérico com − e +. */
function Stepper({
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
      {label && <span className="block text-[11px] font-semibold text-muted-foreground">{label}</span>}
      <div className="flex h-10 items-center rounded-xl border border-border bg-muted/30">
        <button
          type="button"
          aria-label="Menos"
          onClick={() => onChange(Math.max(min, value - 1))}
          className="grid h-10 w-9 place-items-center text-muted-foreground hover:text-foreground"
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
          className="grid h-10 w-9 place-items-center text-muted-foreground hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Etiqueta "4 cx + 3 amp" com cor: vermelho esgotado, laranja pouco, cinza sem controle. */
function StockPill({ p, className }: { p: Product; className?: string }) {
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

const REASON: Record<string, string> = {
  entrada: "Entrada",
  ajuste: "Correção",
  pedido: "Pedido",
  devolucao: "Devolução",
};
const fmtDelta = (b: number, a: number) =>
  [b ? `${b > 0 ? "+" : ""}${b} cx` : "", a ? `${a > 0 ? "+" : ""}${a} amp` : ""].filter(Boolean).join(" ") || "0";

/** Últimos movimentos do produto. */
function StockHistory({ productId }: { productId: string }) {
  const { data: moves = [] } = useStockMoves(productId);
  if (!moves.length) return <p className="text-[11px] text-muted-foreground">Nenhum movimento ainda.</p>;
  return (
    <ul className="space-y-1">
      {moves.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-muted-foreground">
            {new Date(m.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ·{" "}
            {REASON[m.reason] ?? m.reason}
          </span>
          <span className={cn("num font-semibold", m.boxes + m.ampoules >= 0 ? "text-success" : "text-destructive")}>
            {fmtDelta(m.boxes, m.ampoules)}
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
function StockEditor({
  product,
  onDone,
  showHistory = true,
}: {
  product: Product;
  onDone?: () => void;
  showHistory?: boolean;
}) {
  const adjust = useStockAdjust();
  const amp = true; // caixas e ampolas sempre corrigíveis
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
      toast.error(e?.message ?? "Falha ao salvar o estoque");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Em estoque</p>
          <p className="text-base font-bold text-foreground">{ctl ? stockLabel(product) : "Sem controle de estoque"}</p>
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
              tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === "entrada" ? (
        <div className="space-y-3">
          <div className={cn("grid gap-2", amp ? "grid-cols-2" : "grid-cols-1")}>
            <Stepper label="+ Caixas fechadas" value={inBoxes} onChange={setInBoxes} />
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
            <Stepper label="Caixas fechadas" value={fixBoxes} onChange={setFixBoxes} />
            {amp && <Stepper label="Ampolas soltas" value={fixAmp} onChange={setFixAmp} />}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Coloque o que tem de verdade na prateleira: caixas ainda lacradas e ampolas soltas de caixas abertas.
          </p>
          <button
            type="button"
            disabled={adjust.isPending}
            onClick={() => run(fixBoxes - (product.closedBoxes ?? 0), fixAmp - (product.looseAmpoules ?? 0), "ajuste")}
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
          <StockHistory productId={product.id} />
        </div>
      )}
    </div>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Cor do ponto do estoque: verde em estoque, amarelo pouco, vermelho esgotado, azul encomenda, cinza sem controle. */
function stockColor(p: Product) {
  if (isSoldOut(p)) return "#ff8585";
  if (p.stock === "preorder") return "#6db5f7";
  if (!hasStockControl(p)) return "#6f7780";
  return (p.closedBoxes ?? 0) <= 1 ? "#f7bd5a" : "#4ade9c";
}

/** "12 caixas"; ao passar o mouse na linha (ou tocar, no celular) mostra o total em ampolas. */
function StockText({ p, flipped }: { p: Product; flipped?: boolean }) {
  if (isSoldOut(p)) return <span>Esgotado</span>;
  if (p.stock === "preorder") return <span>Encomenda</span>;
  if (!hasStockControl(p)) return <span>Lançar</span>;
  const boxes = p.closedBoxes ?? 0;
  const loose = p.looseAmpoules ?? 0;
  const main = boxes > 0 ? plural(boxes, "caixa", "caixas") : plural(loose, "ampola", "ampolas");
  const perBox = p.unitsPerBox ?? 0;
  if (boxes <= 0 || !perBox) return <span>{main}</span>;
  const total = plural(boxes * perBox + loose, "ampola", "ampolas");
  if (flipped != null) return <span>{flipped ? total : main}</span>;
  return (
    <span className="inline-grid text-right">
      <span className="transition-opacity [grid-area:1/1] group-hover/row:opacity-0">{main}</span>
      <span className="opacity-0 transition-opacity [grid-area:1/1] group-hover/row:opacity-100">{total}</span>
    </span>
  );
}

/** Celular: "12 caixas ●" na linha do preço; o toque alterna para ampolas. */
function StockInline({ p }: { p: Product }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setFlipped((v) => !v);
      }}
      className="num inline-flex items-center gap-1.5 whitespace-nowrap"
    >
      <StockText p={p} flipped={flipped} />
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stockColor(p) }} />
    </button>
  );
}

/** Estoque na lista; clicando abre o editor num balão. */
function StockPopover({ p }: { p: Product }) {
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
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stockColor(p) }} />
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

/** Uma linha do bloco: foto, nome, situação · marca, lucro, preço e ⋯. */
function ProductRow({
  p,
  onEdit,
  onDelete,
}: {
  p: Product;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
}) {
  const sale = effectivePrice(p.price, p.promoPrice);
  const profit = productProfit({ ...p, price: sale });
  const pct = sale > 0 ? Math.round((profit / sale) * 100) : 0;
  const noPrice = !(sale > 0);
  const tag = situationTag(p);
  const [stockOpen, setStockOpen] = useState(false);
  const extra = [p.brand, p.ampoulePrice ? `ampola ${brl(effectivePrice(p.ampoulePrice, p.ampoulePromoPrice))}` : ""]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="group/row flex items-center gap-3 border-t border-[#222931] px-4 py-3 transition first:border-t-0 hover:bg-white/[0.025] sm:gap-4">
      <button type="button" onClick={() => onEdit(p)} className="shrink-0" aria-label={`Editar ${p.name}`}>
        {p.image ? (
          <img
            src={p.image}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-12 w-12 rounded-[10px] bg-white object-contain p-0.5"
          />
        ) : (
          <span className="grid h-12 w-12 place-items-center rounded-[10px] bg-secondary text-muted-foreground">
            <Package className="h-4 w-4" />
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onEdit(p)}
          className="block max-w-full truncate text-left text-[15px] font-bold text-foreground"
        >
          {p.name}
        </button>
        <p className="truncate text-[13px] text-muted-foreground">
          {situationOf(p) !== "sale" && !(isSoldOut(p) && p.publicVisible) && (
            <span className="font-semibold" style={{ color: tag.color }}>
              {tag.label}
              {extra && " · "}
            </span>
          )}
          {extra}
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
          {noPrice ? "—" : brl(profit)}{" "}
          {!noPrice && (
            <span className={cn("text-xs font-semibold", profit >= 0 ? "text-muted-foreground" : "text-destructive")}>
              {pct}%
            </span>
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
              <span className="mr-1.5 text-xs font-medium text-muted-foreground line-through">{brl(p.price)}</span>
            )}
            {brl(sale)}
          </div>
        )}
      </div>
      <div className="hidden w-[116px] shrink-0 text-right md:block">
        <div className="text-xs text-muted-foreground">Estoque</div>
        <StockPopover p={p} />
      </div>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Mais ações"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 rounded-[10px] p-1.5">
          <DropdownMenuItem onClick={() => onEdit(p)} className="gap-2.5 py-2 font-semibold">
            <Pencil className="h-4 w-4" /> Editar produto
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setStockOpen(true)} className="gap-2.5 py-2 font-semibold">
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
      <Dialog open={stockOpen} onOpenChange={setStockOpen}>
        <DialogContent className="max-w-sm rounded-xl border-border bg-popover p-5">
          <DialogHeader>
            <DialogTitle className="truncate pr-6 text-left text-base font-extrabold">{p.name}</DialogTitle>
          </DialogHeader>
          <StockEditor product={p} onDone={() => setStockOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

const SITUATION_ORDER: Record<ProductSituation, number> = { sale: 0, soldout: 1, hidden: 2 };

/** Um bloco por categoria; dentro dele, à venda primeiro, depois esgotados e ocultos. */
function ProductGroups({
  products,
  onEdit,
  onDelete,
}: {
  products: Product[];
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
}) {
  const groups = new Map<string, Product[]>();
  for (const p of products) {
    const k = p.category || "Sem categoria";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const names = [...groups.keys()].sort((a, b) =>
    a === "Sem categoria" ? 1 : b === "Sem categoria" ? -1 : a.localeCompare(b, "pt-BR"),
  );
  return (
    <div className="space-y-5">
      {names.map((name) => {
        const list = [...groups.get(name)!].sort(
          (a, b) =>
            SITUATION_ORDER[situationOf(a)] - SITUATION_ORDER[situationOf(b)] || a.name.localeCompare(b.name, "pt-BR"),
        );
        return (
          <section key={name}>
            <h2 className="mb-2.5 flex items-baseline gap-2 px-0.5 text-base font-extrabold text-foreground">
              {name}
              <span className="num text-xs font-bold text-muted-foreground">{list.length}</span>
            </h2>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {list.map((p) => (
                <ProductRow key={p.id} p={p} onEdit={onEdit} onDelete={onDelete} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function ProductsTab() {
  const { data: products = [] } = useProducts();
  const { data: storedCats = [] } = useCategories();
  const { data: storedSubs = [] } = useSubcategories();
  const { data: storedBrands = [] } = useBrands();
  const { create, update, remove } = useProductMutations();
  const { data: appSettings } = useAppSettings();
  const { update: updateSettings } = useSettingsMutations();

  const toggleLowStock = (on: boolean) =>
    updateSettings.mutate(
      { showLowStock: on },
      {
        onSuccess: () => toast.success(on ? "Aviso ligado no catálogo" : "Aviso desligado no catálogo"),
        onError: () => toast.error("Não foi possível salvar. Tente de novo."),
      },
    );

  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterSubcategory, setFilterSubcategory] = useState<string>("");
  const [filterBrand, setFilterBrand] = useState<string>("");
  const [filterSituation, setFilterSituation] = useState<"" | ProductSituation>("");
  // o produto aberto no cadastro acompanha a lista (estoque atualizado após lançar)
  const editingLive = editing ? (products.find((p) => p.id === editing.id) ?? editing) : null;

  const categoryOptions = useMemo(
    () =>
      Array.from(new Set([...storedCats, ...products.map((p) => p.category)].filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      ),
    [products, storedCats],
  );

  const subcategoryOptionsFor = (cat: string) => {
    const fromStored = storedSubs.filter((s) => s.categoryName === cat).map((s) => s.name);
    const fromProducts = products.filter((p) => p.category === cat && p.subcategory).map((p) => p.subcategory);
    return Array.from(new Set([...fromStored, ...fromProducts])).sort((a, b) => a.localeCompare(b, "pt-BR"));
  };

  const brandOptions = useMemo(
    () =>
      Array.from(new Set([...storedBrands, ...products.map((p) => p.brand).filter(Boolean)])).sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      ),
    [products, storedBrands],
  );

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchQ = !q.trim()
        ? true
        : `${p.name} ${p.category} ${p.subcategory} ${p.brand} ${p.description}`
            .toLowerCase()
            .includes(q.toLowerCase());
      const matchCat = !filterCategory || p.category === filterCategory;
      const matchSub = !filterSubcategory || p.subcategory === filterSubcategory;
      const matchBrand = !filterBrand || p.brand === filterBrand;
      return matchQ && matchCat && matchSub && matchBrand;
    });
  }, [products, q, filterCategory, filterSubcategory, filterBrand]);
  const shown = filterSituation ? filtered.filter((p) => situationOf(p) === filterSituation) : filtered;
  const situationChips = [
    { id: "" as const, label: "Todos", n: filtered.length },
    { id: "sale" as const, label: "À venda", n: filtered.filter((p) => situationOf(p) === "sale").length },
    { id: "soldout" as const, label: "Esgotados", n: filtered.filter((p) => situationOf(p) === "soldout").length },
    { id: "hidden" as const, label: "Ocultos", n: filtered.filter((p) => situationOf(p) === "hidden").length },
  ];

  const openNew = () => {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description,
      category: p.category,
      subcategory: p.subcategory ?? "",
      brand: p.brand ?? "",
      price: String(p.price),
      listPrice: p.listPrice != null ? String(p.listPrice) : "",
      promoPrice: p.promoPrice != null ? String(p.promoPrice) : "",
      costPrice: String(p.costPrice ?? 0),
      shippingCost: String(p.shippingCost ?? 0),
      dosesPerUnit: p.dosesPerUnit > 0 ? String(p.dosesPerUnit) : "",
      weeksPerDose: p.weeksPerDose > 0 ? String(p.weeksPerDose) : "",
      image: p.image,
      available: p.available,
      featured: p.featured,
      publicVisible: p.publicVisible,
      stock: p.stock === "preorder" ? "preorder" : "ready",
      hasAmpoule: !!p.ampoulePrice,
      ampoulePrice: p.ampoulePrice != null ? String(p.ampoulePrice) : "",
      ampouleListPrice: p.ampouleListPrice != null ? String(p.ampouleListPrice) : "",
      ampoulePromoPrice: p.ampoulePromoPrice != null ? String(p.ampoulePromoPrice) : "",
      ampouleCostPrice: p.ampouleCostPrice != null ? String(p.ampouleCostPrice) : "",
      ampouleShippingCost: p.ampouleShippingCost != null ? String(p.ampouleShippingCost) : "",
      unitsPerBox: p.unitsPerBox != null ? String(p.unitsPerBox) : "6",
    });
    setOpen(true);
  };

  const setCategory = (v: string) => {
    const isTirz = v.trim().toLowerCase() === "tirzepatida";
    setForm((f) => ({
      ...f,
      category: v,
      // reset subcategory when category changes
      subcategory: f.category === v ? f.subcategory : "",
      hasAmpoule: f.hasAmpoule || isTirz,
      ...(isTirz
        ? {
            dosesPerUnit: "6",
            weeksPerDose: "1",
            unitsPerBox: f.unitsPerBox && num(f.unitsPerBox) > 0 ? f.unitsPerBox : "4",
          }
        : {}),
    }));
  };

  const perUnit = (total: string, units: string) => {
    const t = num(total);
    const u = num(units);
    if (!isFinite(t) || !isFinite(u) || u <= 0 || t <= 0) return "";
    return (t / u).toFixed(2).replace(".", ",");
  };

  /** Ao mudar custo/frete da CAIXA ou ampolas por caixa, sugere o custo rateado da ampola. */
  const updateBoxCost = (patch: Partial<Pick<Form, "costPrice" | "shippingCost" | "unitsPerBox">>) => {
    setForm((f) => {
      const next = { ...f, ...patch };
      if (!next.hasAmpoule) return next;
      const cost = perUnit(next.costPrice, next.unitsPerBox);
      const ship = perUnit(next.shippingCost, next.unitsPerBox);
      return { ...next, ...(cost ? { ampouleCostPrice: cost } : {}), ...(ship ? { ampouleShippingCost: ship } : {}) };
    });
  };

  const save = async () => {
    const parsed = schema.safeParse({
      ...form,
      price: num(form.price),
      costPrice: num(form.costPrice),
      shippingCost: num(form.shippingCost),
      dosesPerUnit: num(form.dosesPerUnit),
      weeksPerDose: num(form.weeksPerDose),
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos obrigatórios");

    const ampouleFields: Partial<Product> = form.hasAmpoule
      ? {
          ampoulePrice: num(form.ampoulePrice) || 0,
          ampouleListPrice: num(form.ampouleListPrice) || undefined,
          ampoulePromoPrice: num(form.ampoulePromoPrice) || undefined,
          ampouleCostPrice: num(form.ampouleCostPrice) || 0,
          ampouleShippingCost: num(form.ampouleShippingCost) || 0,
          unitsPerBox: num(form.unitsPerBox) || 1,
        }
      : {
          ampoulePrice: undefined,
          ampouleListPrice: undefined,
          ampoulePromoPrice: undefined,
          ampouleCostPrice: undefined,
          ampouleShippingCost: undefined,
          unitsPerBox: num(form.unitsPerBox) || undefined,
        };

    const base: Partial<Product> = {
      ...parsed.data,
      ...ampouleFields,
      listPrice: num(form.listPrice) || undefined,
      promoPrice: num(form.promoPrice) || undefined,
      available: form.available,
      featured: form.featured,
      publicVisible: form.publicVisible,
      stock: form.stock,
    };

    try {
      if (editing) await update.mutateAsync({ id: editing.id, patch: base });
      else await create.mutateAsync(base);
      toast.success(editing ? "Produto atualizado" : "Produto cadastrado");
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao salvar");
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Produto excluído");
    setToDelete(null);
  };

  const previewProfit = productProfit({
    price: effectivePrice(num(form.price) || 0, num(form.promoPrice) || undefined),
    costPrice: num(form.costPrice) || 0,
    shippingCost: num(form.shippingCost) || 0,
  });
  const boxSale = effectivePrice(num(form.price) || 0, num(form.promoPrice) || undefined);
  const margin = boxSale > 0 ? (previewProfit / boxSale) * 100 : 0;
  const ampSale = effectivePrice(num(form.ampoulePrice) || 0, num(form.ampoulePromoPrice) || undefined);
  const previewAmpouleProfit = form.hasAmpoule
    ? ampSale - (num(form.ampouleCostPrice) || 0) - (num(form.ampouleShippingCost) || 0)
    : 0;
  const ampouleMargin = form.hasAmpoule && ampSale > 0 ? (previewAmpouleProfit / ampSale) * 100 : 0;

  return (
    <div className="space-y-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="min-w-0 truncate font-display text-2xl font-extrabold tracking-tight text-foreground">
          Produtos
        </h1>
        <span className="num rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
          {products.length}
        </span>
        {/* Aviso de poucas unidades: discreto, ao lado do "Novo produto". A explicação fica no title. */}
        <label
          title="Mostra “Só restam 2 caixas” no catálogo e na página do produto"
          className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-muted-foreground"
        >
          <span className="hidden sm:inline">Aviso de poucas unidades</span>
          <span className="sm:hidden">Aviso</span>
          <Switch
            checked={
              updateSettings.isPending ? !!updateSettings.variables?.showLowStock : (appSettings?.showLowStock ?? true)
            }
            disabled={!appSettings || updateSettings.isPending}
            onCheckedChange={toggleLowStock}
            aria-label="Aviso de poucas unidades no catálogo"
            className="scale-[0.85]"
          />
        </label>
        <Button onClick={openNew} className="h-11 shrink-0 rounded-[10px] px-3.5 font-bold sm:px-4">
          <Plus className="mr-1.5 h-4 w-4" /> <span className="sm:hidden">Novo</span>
          <span className="hidden sm:inline">Novo produto</span>
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar produto ou marca"
          className="h-[46px] rounded-full border-border bg-card pl-11 pr-4 text-sm text-foreground shadow-none"
        />
      </div>
      <div>
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          {situationChips.map((s) => (
            <button
              key={s.id || "all"}
              type="button"
              onClick={() => setFilterSituation(s.id)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-bold transition",
                filterSituation === s.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label} <span className="num text-[11px] opacity-70">{s.n}</span>
            </button>
          ))}
          <Select
            value={filterCategory || "__all"}
            onValueChange={(v) => {
              setFilterCategory(v === "__all" ? "" : v);
              setFilterSubcategory("");
              setFilterBrand("");
            }}
          >
            <SelectTrigger className="h-9 w-auto shrink-0 gap-1.5 rounded-full border-border bg-card px-3.5 text-[13px] font-bold text-muted-foreground">
              <span className="whitespace-nowrap">Categoria: {filterCategory || "todas"}</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">Todas</SelectItem>
              {categoryOptions.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground sm:p-10">
          Nenhum produto encontrado.
        </div>
      ) : (
        <ProductGroups products={shown} onEdit={openEdit} onDelete={setToDelete} />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-shell-content grid max-h-[94svh] w-[calc(100vw-1rem)] max-w-5xl grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-border bg-background p-0 shadow-none">
          {/* Cabeçalho com foto e nome */}
          <DialogHeader className="relative space-y-0 border-b border-border bg-card p-5 text-left text-foreground sm:p-6">
            <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              {editing ? "Editar produto" : "Novo produto"}
            </DialogTitle>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Cadastre as informações do produto para adicioná-lo ao seu catálogo.
            </p>
            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
              <PhotoCircle value={form.image} onChange={(v) => setForm({ ...form, image: v })} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground">Nome do produto</Label>
                <Input
                  value={form.name}
                  maxLength={80}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex.: Tirzepatida 15mg"
                  className="h-12 rounded-[10px] border-border bg-[#12161b] text-base font-semibold text-foreground"
                />
                <Input
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="ou cole a URL da imagem"
                  className="h-9 rounded-[10px] border-border bg-[#12161b] text-xs text-foreground"
                />
              </div>
            </div>
          </DialogHeader>

          <div className="min-h-0 overflow-y-auto p-4 sm:p-6">
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-4">
                <Card icon={<DollarSign className="h-5 w-5" />} title="Preços" subtitle="Informe os valores da caixa.">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <MoneyField
                      label="Custo (R$)"
                      value={form.costPrice}
                      onChange={(v) => updateBoxCost({ costPrice: v })}
                    />
                    <MoneyField
                      label="Venda (R$)"
                      value={form.price}
                      onChange={(v) => setForm({ ...form, price: v })}
                    />
                    <MoneyField
                      label="Promocional (R$)"
                      value={form.promoPrice}
                      onChange={(v) => setForm({ ...form, promoPrice: v })}
                    />
                  </div>
                  <PriceSummary
                    price={num(form.price)}
                    promo={num(form.promoPrice)}
                    profit={previewProfit}
                    margin={margin}
                  />
                  <CostAssistant
                    productId={editing?.id}
                    hasBox={form.hasAmpoule}
                    unitsPerBox={form.unitsPerBox}
                    onApply={(b: CostBreakdown) =>
                      setForm((f) => ({
                        ...f,
                        costPrice: b.costPerBox > 0 ? String(b.costPerBox).replace(".", ",") : f.costPrice,
                        shippingCost: b.shipPerBox > 0 ? String(b.shipPerBox).replace(".", ",") : f.shippingCost,
                        ampouleCostPrice:
                          f.hasAmpoule && b.costPerAmpoule > 0
                            ? String(b.costPerAmpoule).replace(".", ",")
                            : f.ampouleCostPrice,
                        ampouleShippingCost:
                          f.hasAmpoule && b.shipPerAmpoule > 0
                            ? String(b.shipPerAmpoule).replace(".", ",")
                            : f.ampouleShippingCost,
                      }))
                    }
                  />
                </Card>
                <Card icon={<Package className="h-5 w-5" />} title="Estoque" subtitle="Disponibilidade na loja.">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-muted-foreground">Disponibilidade</Label>
                      <Select
                        value={form.stock}
                        onValueChange={(v) => setForm({ ...form, stock: v as "ready" | "preorder" })}
                      >
                        <SelectTrigger className="h-11 rounded-xl border-border bg-muted/30">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-border bg-popover">
                          <SelectItem value="ready">Pronta entrega</SelectItem>
                          <SelectItem value="preorder">Sob encomenda</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-muted-foreground">Ampolas por caixa</Label>
                      <Input
                        value={form.unitsPerBox}
                        inputMode="numeric"
                        placeholder="4"
                        onChange={(e) => updateBoxCost({ unitsPerBox: e.target.value.replace(/[^0-9]/g, "") })}
                        className="h-11 rounded-xl border-border bg-muted/30"
                      />
                    </div>
                  </div>
                  {!editingLive ? (
                    <div className="flex gap-2 rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">
                      <Info className="mt-0.5 h-4 w-4 shrink-0" /> Depois de salvar o produto, lance as caixas e ampolas
                      que chegaram.
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">
                      <span>Ajuste clicando no estoque da lista.</span>
                      <StockPill p={editingLive} />
                    </div>
                  )}
                </Card>
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <Card icon={<Tag className="h-5 w-5" />} title="Ampola" subtitle="Venda fracionada do produto.">
                  <label className="flex cursor-pointer items-center gap-3">
                    <Switch checked={form.hasAmpoule} onCheckedChange={(v) => setForm({ ...form, hasAmpoule: v })} />
                    <span className="text-sm font-medium text-foreground">Vender por ampola</span>
                  </label>
                  {form.hasAmpoule ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                        <MoneyField
                          label="Custo (R$)"
                          value={form.ampouleCostPrice}
                          onChange={(v) => setForm({ ...form, ampouleCostPrice: v })}
                        />
                        <MoneyField
                          label="Venda (R$)"
                          value={form.ampoulePrice}
                          onChange={(v) => setForm({ ...form, ampoulePrice: v })}
                        />
                        <MoneyField
                          label="Promocional (R$)"
                          value={form.ampoulePromoPrice}
                          onChange={(v) => setForm({ ...form, ampoulePromoPrice: v })}
                        />
                      </div>
                      <PriceSummary
                        price={num(form.ampoulePrice)}
                        promo={num(form.ampoulePromoPrice)}
                        profit={previewAmpouleProfit}
                        margin={ampouleMargin}
                      />
                    </>
                  ) : (
                    <div className="flex gap-2 rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">
                      <Info className="mt-0.5 h-4 w-4 shrink-0" /> Ative para vender ampolas avulsas na loja.
                    </div>
                  )}
                </Card>
                <Card
                  icon={<LayoutList className="h-5 w-5" />}
                  title="Categoria e marca"
                  subtitle="Organização no catálogo."
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-muted-foreground">Categoria</Label>
                      <CategoryPicker
                        value={form.category}
                        options={categoryOptions}
                        onChange={setCategory}
                        placeholder="Selecione"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-muted-foreground">Marca</Label>
                      <CategoryPicker
                        value={form.brand}
                        options={brandOptions}
                        onChange={(v) => setForm((f) => ({ ...f, brand: v }))}
                        placeholder="Selecione"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2 lg:col-span-1 xl:col-span-2">
                      <Label className="text-xs font-semibold text-muted-foreground">Dosagem / apresentação</Label>
                      <CategoryPicker
                        value={form.subcategory}
                        options={subcategoryOptionsFor(form.category)}
                        onChange={(v) => setForm({ ...form, subcategory: v })}
                        placeholder="Ex.: 5 mg"
                      />
                    </div>
                  </div>
                </Card>
                <Card
                  icon={<FileText className="h-5 w-5" />}
                  title="Descrição"
                  subtitle="Aparece na página do produto."
                >
                  <Textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Descreva as características principais..."
                    maxLength={5000}
                    className="min-h-[160px] resize-y rounded-xl border-border bg-muted/30 text-sm leading-relaxed"
                  />
                  <p
                    className={`mt-1.5 text-right text-xs tabular-nums ${
                      form.description.length > 4800 ? "text-amber-600" : "text-muted-foreground"
                    }`}
                  >
                    {form.description.length.toLocaleString("pt-BR")} / 5.000
                  </p>
                </Card>
              </div>

              <Card
                icon={<Star className="h-5 w-5" />}
                title="Configurações"
                subtitle="Como o produto aparece na loja."
                className="lg:col-span-2"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <ToggleRow
                    label="Visível na loja"
                    hint="Exibe para os clientes"
                    checked={form.publicVisible}
                    onChange={(v) => setForm({ ...form, publicVisible: v })}
                  />
                  <ToggleRow
                    label="Destaque"
                    hint="Selo premium no catálogo"
                    checked={form.featured}
                    onChange={(v) => setForm({ ...form, featured: v })}
                  />
                  <ToggleRow
                    label="Ativo"
                    hint="Disponível para venda"
                    checked={form.available}
                    onChange={(v) => setForm({ ...form, available: v })}
                  />
                </div>
              </Card>
            </div>
          </div>

          <DialogFooter className="flex shrink-0 flex-row items-center justify-end gap-3 border-t border-border bg-card p-4 sm:p-5">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              className="h-11 flex-1 rounded-xl px-6 sm:flex-none"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => void save()}
              disabled={create.isPending || update.isPending}
              className="h-11 flex-1 rounded-xl px-6 font-bold sm:flex-none"
            >
              {create.isPending || update.isPending ? (
                <span
                  className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  aria-hidden="true"
                />
              ) : (
                <Check className="mr-2 h-4 w-4" />
              )}
              {create.isPending || update.isPending ? "Salvando..." : "Salvar produto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita e removerá o produto do catálogo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-md bg-accent border-border text-muted-foreground hover:bg-accent/80 hover:text-foreground">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive hover:bg-destructive/90 rounded-md text-white font-bold border-none"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CategoryPicker({
  value,
  options,
  onChange,
  placeholder = "Escolha ou digite...",
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const filtered = options.filter((o) => o.toLowerCase().includes(term.toLowerCase()));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-11 w-full items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2 text-sm transition-all hover:bg-accent focus:border-primary focus:outline-none shadow-sm"
        >
          <span className={value ? "text-foreground font-medium" : "text-muted-foreground"}>
            {value || placeholder}
          </span>
          <ChevronDown className="h-4 w-4 text-[var(--muted-foreground)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-64 border-border bg-popover p-2 rounded-xl shadow-2xl animate-in fade-in zoom-in-95 duration-100"
      >
        <Input
          placeholder="Buscar ou criar..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="h-10 border-border bg-muted/20 text-sm text-foreground focus:border-primary rounded-xl"
        />

        <ul className="mt-2 max-h-56 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
          {filtered.map((o) => (
            <li key={o}>
              <button
                type="button"
                onClick={() => {
                  onChange(o);
                  setOpen(false);
                }}
                className={`w-full rounded-lg px-3 py-2.5 text-left text-sm transition-all hover:bg-accent ${value === o ? "bg-primary font-bold text-white shadow-md shadow-primary/20" : "text-muted-foreground"}`}
              >
                {o}
              </button>
            </li>
          ))}
          {term.trim() && !filtered.some((o) => o.toLowerCase() === term.toLowerCase()) && (
            <li>
              <button
                type="button"
                onClick={() => {
                  onChange(term.trim());
                  setOpen(false);
                }}
                className="w-full rounded-lg bg-primary px-3 py-2.5 text-left text-sm font-bold text-white hover:bg-primary/90 shadow-lg shadow-primary/20 border-none"
              >
                Criar "{term.trim()}"
              </button>
            </li>
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function FormSection({ index, title, children }: { index: string; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-muted/20 p-5">
      <header className="mb-4 flex items-center gap-2">
        <span className="grid h-6 w-6 place-items-center rounded-sm bg-card text-[10px] font-bold text-foreground border border-border">
          {index}
        </span>
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{title}</h3>
      </header>
      {children}
    </section>
  );
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</Label>
      <div className="relative">
        <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9,.]/g, ""))}
          inputMode="decimal"
          placeholder="0,00"
          className="h-11 pl-10 bg-muted/30 border-border text-foreground focus:border-primary rounded-xl transition-all"
        />
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3 transition-colors hover:bg-accent">
      <Switch checked={checked} onCheckedChange={onChange} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

function Card({
  icon,
  title,
  subtitle,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5", className)}>
      <header className="flex items-start gap-3">
        <span className="mt-0.5 text-muted-foreground">{icon}</span>
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function PriceSummary({
  price,
  promo,
  profit,
  margin,
}: {
  price: number;
  promo: number;
  profit: number;
  margin: number;
}) {
  const hasPromo = promo > 0 && promo < price;
  const off = hasPromo ? Math.round((1 - promo / price) * 100) : 0;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm">
      {hasPromo && (
        <span className="text-muted-foreground">
          De <s>{brl(price)}</s> por <b className="text-foreground">{brl(promo)}</b>
          <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">-{off}%</span>
        </span>
      )}
      <span className="text-muted-foreground">
        Margem <b className="text-primary">{Math.round(margin)}%</b>
      </span>
      <span className="text-muted-foreground">
        Lucro <b className="text-primary">{brl(profit)}</b>
      </span>
    </div>
  );
}

function PhotoCircle({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return toast.error("Imagem até 4MB");
    setUploading(true);
    try {
      onChange(await uploadProductImage(f));
    } catch {
      toast.error("Não foi possível enviar a foto. Tente novamente.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };
  return (
    <label className="group relative grid h-24 w-24 shrink-0 cursor-pointer place-items-center self-center overflow-hidden rounded-full border-2 border-border bg-[#12161b] text-foreground transition-colors hover:border-primary sm:self-auto">
      {value ? (
        <img src={value} alt="Foto do produto" className="h-full w-full object-cover" />
      ) : (
        <span className="flex flex-col items-center gap-1 text-center text-xs font-medium text-muted-foreground">
          <ImagePlus className="h-5 w-5" />
          Adicionar
          <br />
          foto
        </span>
      )}
      {uploading && (
        <span className="absolute inset-0 grid place-items-center bg-background/80 text-xs font-medium text-foreground">
          Enviando...
        </span>
      )}
      <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={onFile} />
    </label>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full appearance-none rounded-lg border border-border bg-muted/20 pl-3 pr-8 text-sm text-foreground focus:bg-muted/30 focus:outline-none focus:ring-1 focus:ring-primary/20"
      >
        <option value="" className="bg-popover">
          Todas as {label.toLowerCase()}
        </option>
        {options.map((o) => (
          <option key={o} value={o} className="bg-popover">
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
    </div>
  );
}
