import { friendlyError } from "@/utils/validation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader2, MoreHorizontal } from "lucide-react";
import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  GripVertical,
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
  LayoutGrid,
  List as ListIcon,
  CircleHelp,
  FileText,
  Info,
  Calculator,
  ArrowRight,
  CheckCircle2,
  ShoppingBag,
  Truck,
  Clock,
  TestTube,
  DollarSign,
  Tag,
  Globe,
  Star,
  EyeOff,
  Minus,
  SlidersHorizontal,
  PillBottle,
  SprayCan,
  ChevronUp,
  Eye,
  PackageCheck,
  ArrowLeft,
  Bell,
  Funnel,
  Percent,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  hasAmpouleVariant,
  hasStockControl,
  isSoldOut,
  productAmpouleProfit,
  productProfit,
  stockLabel,
  stockWords,
  type Product,
  type ProductType,
} from "@/types";
import { CategoryIcon } from "@/components/catalog/category-icons";
import { buildCategoryTree, categoryPathNames, flattenTree } from "@/utils/category-tree";
import type { CatalogCategory } from "@/services/db";
import {
  useCatalogCategories,
  useCatalogCategoryMutations,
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
import { setProductOrder, uploadProductImage } from "@/services/db";
import { RichTextEditor } from "@/components/admin/products/RichTextEditor";
import { plainText } from "@/lib/rich-text";
import { CatalogCategoriesDialog } from "@/components/admin/products/CatalogCategoriesDialog";
import { HeroBannerCard } from "@/components/admin/products/HeroBannerCard";
import { useDragOrder } from "@/components/admin/products/useDragOrder";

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
  /** Nó da árvore de categorias ("" = nenhum). */
  categoryId: string;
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
  /** Fotos extras (details.gallery). */
  gallery: string[];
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
  productType: ProductType;
  concentration: string;
  gender: string;
  family: string;
  relatedProductIds: string[];
};

const empty: Form = {
  name: "",
  description: "",
  category: "",
  categoryId: "",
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
  gallery: [],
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
  productType: "medicine",
  concentration: "",
  gender: "",
  family: "",
  relatedProductIds: [],
};

const PRODUCT_TYPES: { id: ProductType; label: string; Icon: typeof Package }[] = [
  { id: "medicine", label: "Medicamentos", Icon: PillBottle },
  { id: "perfume", label: "Perfumes", Icon: SprayCan },
  { id: "other", label: "Outros", Icon: Package },
];

/** Ampola custa a caixa dividida pelas ampolas que vêm nela. */
function perAmpoule(total: string, units: string) {
  const t = num(total);
  const u = num(units);
  if (!isFinite(t) || !isFinite(u) || u <= 0 || t <= 0) return "";
  return (Math.round((t / u) * 100) / 100).toFixed(2).replace(".", ",");
}

const num = (v: string) => {
  const t = v.trim();
  if (!t) return 0;
  return Number(t.replace(",", "."));
};

const money2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");

/** Está na vitrine do site e pode ser comprado. */
const isOnSale = (p: Product) => p.available && p.publicVisible;
/** Por que não está à venda (etiqueta na lista). */
const offReason = (p: Product) =>
  !p.publicVisible ? "Oculto" : isSoldOut(p) ? "Esgotado" : !p.available ? "Indisponível" : "";

/** Situação do produto na lista (ponto colorido + nome). */
type ProductSituation = "sale" | "soldout" | "hidden";
const situationOf = (p: Product): ProductSituation =>
  !p.publicVisible ? "hidden" : isOnSale(p) && !isSoldOut(p) ? "sale" : "soldout";
/** Na loja, com controle de estoque e 1 caixa ou menos (mesma regra da cor laranja do estoque). */
const isLowStock = (p: Product) =>
  p.publicVisible && hasStockControl(p) && !isSoldOut(p) && p.stock !== "preorder" && (p.closedBoxes ?? 0) <= 1;
type SituationFilter = ProductSituation | "low";
const SITUATION_FILTERS: { id: "" | SituationFilter; label: string; color: string }[] = [
  { id: "", label: "Todos", color: "#4aa3ff" },
  { id: "sale", label: "À venda", color: "#4ade9c" },
  { id: "low", label: "Pouco estoque", color: "#f7bd5a" },
  { id: "soldout", label: "Esgotados", color: "#ff8585" },
  { id: "hidden", label: "Ocultos", color: "#6f7780" },
];
function situationTag(p: Product): { label: string; color: string } {
  const s = situationOf(p);
  if (s === "hidden") return { label: p.stock === "preorder" ? "Oculto · encomenda" : "Oculto", color: "#6f7780" };
  if (s === "soldout") return { label: isSoldOut(p) ? "Esgotado" : "Indisponível", color: "#f7bd5a" };
  if (p.stock === "preorder") return { label: "Encomenda", color: "#fb923c" };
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
const fmtDelta = (b: number, a: number, curto = "cx") =>
  [b ? `${b > 0 ? "+" : ""}${b} ${curto}` : "", a ? `${a > 0 ? "+" : ""}${a} amp` : ""].filter(Boolean).join(" ") ||
  "0";

/** Últimos movimentos do produto. */
function StockHistory({ product }: { product: Product }) {
  const { data: moves = [] } = useStockMoves(product.id);
  const curto = stockWords(product).curto;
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
          <StockHistory product={product} />
        </div>
      )}
    </div>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Cor do ponto do estoque: verde em estoque, amarelo pouco, vermelho esgotado, laranja encomenda, cinza sem controle. */
function stockColor(p: Product) {
  if (isSoldOut(p)) return "#ff8585";
  if (p.stock === "preorder") return "#fb923c";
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
  const w = stockWords(p);
  const main = boxes > 0 || !loose ? plural(boxes, w.um, w.varios) : plural(loose, "ampola", "ampolas");
  const perBox = hasAmpouleVariant(p) ? (p.unitsPerBox ?? 0) : 0;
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

/**
 * Foto quadrada igual à de Pedidos: fundo branco e margem de 14% em volta.
 * A foto fica fora do fluxo (absolute), senão fotos recortadas rente (Thera,
 * perfumes) ficam no tamanho original e são cortadas pelo canto arredondado.
 */
function ProductPhoto({ p, size = 56 }: { p: Product; size?: number }) {
  return (
    <span className="relative block shrink-0 rounded-2xl bg-tile" style={{ width: size, height: size }}>
      <span className="absolute inset-0 block overflow-hidden rounded-[14px] p-[14%]">
        {p.image ? (
          <img src={p.image} alt="" loading="lazy" decoding="async" className="block h-full w-full object-contain" />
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
function Swap({ box, amp, flipped }: { box: React.ReactNode; amp?: React.ReactNode; flipped?: boolean }) {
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

/** Cores fortes da pílula de estoque (opção E4). */
const STOCK_TONE = { ok: "#00e676", low: "#ffb300", out: "#ff3b3b", pre: "#b0bac5" };

type StockBit = { n?: number; unit: string };

/**
 * Pílula de estoque: só as caixas ("8 caixas") e, com o mouse em cima, o total em ampolas ("32 ampolas").
 * Sem caixa fechada mostra as ampolas soltas.
 * Sem número (Esgotado, Encomenda, Lançar) mostra só o texto.
 */
function stockBadge(p: Product): { color: string; box: StockBit; amp?: StockBit } {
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

/** Troca `box` por `amp` com o mouse no cartão (grupo `row`) ou com um toque (`flipped`). */
function CardSwap({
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
  const base = "inline-flex items-baseline gap-1 whitespace-nowrap transition duration-150 [grid-area:1/1]";
  return (
    <span className={cn("inline-grid", end && "justify-items-end")}>
      <span
        className={cn(
          base,
          flipped ? "-translate-y-1 opacity-0" : "group-hover/row:-translate-y-1 group-hover/row:opacity-0",
        )}
      >
        {box}
      </span>
      <span
        className={cn(
          base,
          flipped ? "opacity-100" : "translate-y-1 opacity-0 group-hover/row:translate-y-0 group-hover/row:opacity-100",
        )}
      >
        {amp}
      </span>
    </span>
  );
}

function StockBitView({ bit, color, small }: { bit: StockBit; color: string; small?: boolean }) {
  if (bit.n == null)
    return (
      <span className={cn("font-extrabold", small ? "text-[11px]" : "text-xs")} style={{ color }}>
        {bit.unit}
      </span>
    );
  return (
    <>
      <b className={cn("num font-extrabold leading-none", small ? "text-[14px]" : "text-[17px]")} style={{ color }}>
        {bit.n}
      </b>
      <span className={cn("font-bold text-[#cfd6dd]", small ? "text-[10.5px]" : "text-[11px]")}>{bit.unit}</span>
    </>
  );
}

/**
 * Cartão da lista: foto quadrada com a pílula de estoque no canto de baixo, marca, nome e preço.
 * Com o mouse em cima (ou um toque no preço, no celular) o cartão entra no "modo ampola":
 * estoque em ampolas e preço da ampola.
 */
function ProductCard({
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
        dragging ? "z-10 border-primary ring-1 ring-primary/40" : "border-border hover:border-[#3a434e]",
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
              <img src={p.image} alt="" loading="lazy" decoding="async" className="block h-full w-full object-contain" />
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
          <span className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold" style={{ color: tag.color }}>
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
                <CardSwap box={brl(sale)} amp={amp != null ? brl(amp) : undefined} flipped={flipped} />
              </span>
              <span className="block truncate text-[11px] font-semibold text-muted-foreground">
                {amp != null ? (
                  <CardSwap
                    box={perBox > 0 ? `a caixa (${plural(perBox, "ampola", "ampolas")})` : "a caixa"}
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
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        >
          <Eye className="h-4 w-4" />
        </button>
        <ProductMoreMenu p={p} onEdit={onEdit} onDelete={onDelete} onStock={() => setStockOpen(true)} />
      </div>
      <StockDialog p={p} open={stockOpen} onOpenChange={setStockOpen} />
    </div>
  );
}

/** ⋯ do produto: editar, ajustar estoque e excluir. */
function ProductMoreMenu({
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
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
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

function StockDialog({ p, open, onOpenChange }: { p: Product; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-xl border-border bg-popover p-5">
        <DialogHeader>
          <DialogTitle className="truncate pr-6 text-left text-base font-extrabold">{p.name}</DialogTitle>
        </DialogHeader>
        <StockEditor product={p} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Linha da lista, no formato de antes (16/12): foto, nome com marca e preço da ampola, e as colunas
 * Lucro · Preço · Estoque. O estoque mostra as caixas e, com o mouse na linha, o total em ampolas;
 * clicando nele abre o ajuste. No celular, preço e estoque vão para baixo do nome.
 */
function ProductListRow({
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
  const sub = [p.brand, hasAmp && ampSale > 0 ? `ampola ${brl(ampSale)}` : ""].filter(Boolean).join(" · ");
  const [stockOpen, setStockOpen] = useState(false);
  return (
    <div
      ref={rowRef}
      className={cn(
        "group/row relative flex items-center gap-3 border-t border-[#222931] py-3 pr-3 transition first:border-t-0 sm:gap-4 sm:pr-4",
        // Com mouse, a alça fica por cima da margem esquerda (não ocupa espaço); no celular, ao lado da foto.
        grip ? "pl-1 [@media(hover:hover)]:pl-4" : "pl-3 sm:pl-4",
        dragging ? "z-10 bg-primary/10 ring-1 ring-inset ring-primary/40" : "hover:bg-white/[0.025]",
      )}
    >
      {grip && (
        <span className="flex shrink-0 items-center [@media(hover:hover)]:absolute [@media(hover:hover)]:inset-y-0 [@media(hover:hover)]:left-0 [@media(hover:hover)]:[&>button]:w-4">
          {grip}
        </span>
      )}
      <button type="button" onClick={() => onEdit(p)} className="shrink-0" aria-label={`Editar ${p.name}`}>
        <ProductPhoto p={p} size={48} />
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
              <span className={cn("text-xs font-semibold", profit >= 0 ? "text-muted-foreground" : "text-destructive")}>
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
              <span className="mr-1.5 text-xs font-medium text-muted-foreground line-through">{brl(p.price)}</span>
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
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stockColor(p) }} />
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
function DragGrip({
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
        "grid shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground transition hover:bg-white/[0.05] hover:text-foreground active:cursor-grabbing",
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
function SortableProducts({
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
  const { order, dragId, rowRef, gripProps } = useDragOrder(ids, (next) => onReorder(ids, next), !list);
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
                  label={list ? `Mover ${p.name} (setas para cima e para baixo)` : `Mover ${p.name} (setas para os lados)`}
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

/** Etiqueta do filtro ativo, com × para limpar. */
function FilterTag({ label, n, color, onClear }: { label: string; n?: number; color?: string; onClear: () => void }) {
  return (
    <span className="inline-flex h-[34px] items-center gap-2 rounded-full border border-border bg-card pl-3 pr-1 text-[13px] font-bold text-foreground">
      {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
      {label}
      {n != null && <span className="num text-[11px] font-bold text-muted-foreground">{n}</span>}
      <button
        type="button"
        onClick={onClear}
        aria-label={`Limpar filtro ${label}`}
        className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

/** Janela "Resumo do produto": preço, lucro, custo e estoque; nos que têm ampola, o mouse troca os números. */
function ProductSummaryDialog({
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
                  style={{ color: sit === "sale" ? "#4ade9c" : tag.color, backgroundColor: `${sit === "sale" ? "#4ade9c" : tag.color}1f` }}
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
          className={cn("group/swap mt-5 grid w-full grid-cols-2 gap-2.5 text-left sm:grid-cols-4", !hasAmp && "cursor-default")}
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
            <small className="mt-0.5 block text-xs font-semibold text-muted-foreground">com frete</small>
          </SummaryBox>
          <SummaryBox label="Estoque">
            <span className="flex items-center gap-1.5">
              <Swap box={<StockText p={p} flipped={false} />} amp={amp(<StockText p={p} flipped />)} flipped={flipped} />
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stockColor(p) }} />
            </span>
          </SummaryBox>
        </button>

        <div className="mt-3 overflow-hidden rounded-[13px] border border-border">
          {[
            ["Marca", p.brand || "—"],
            ["Categoria", p.category || "—"],
            ["Subcategoria", p.subcategory || "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-t border-border px-3.5 py-2.5 text-[13.5px] first:border-t-0">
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

function SummaryBox({ label, valueClass, children }: { label: string; valueClass?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-[13px] border border-border bg-[#141a20] px-3.5 py-3">
      <span className="block text-[11px] font-extrabold uppercase tracking-[0.07em] text-muted-foreground/70">
        {label}
      </span>
      <div className={cn("num mt-1 whitespace-nowrap text-[17px] font-extrabold text-foreground", valueClass)}>{children}</div>
    </div>
  );
}

type ProductGroup = { name: string; icon?: string; direct: Product[]; subs: { name: string; items: Product[] }[] };

/** Título de categoria com o ícone dela: o mesmo em "Todos" (um por bloco) e com uma categoria escolhida. */
function CategoryTitle({ name, icon }: { name: string; icon?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-lg font-extrabold text-foreground">
      <span className="grid h-6 w-6 shrink-0 place-items-center text-[#6db5f7]">
        {name === "Sem categoria" ? <CircleHelp className="h-5 w-5" /> : <CategoryIcon name={icon} className="h-5 w-5" />}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}
/** Categoria da lateral; `id` só existe para as cadastradas na árvore (essas podem mudar de ordem). */
type SideCategory = {
  id: string | null;
  name: string;
  icon?: string;
  n: number;
  subs: { id: string | null; name: string; n: number }[];
};

/**
 * Um bloco por categoria, na ordem das categorias; dentro dele, os produtos na ordem da loja.
 * Em "Todos" cada categoria é um cartão em lista (subcategorias em faixas); com categoria escolhida, cartões.
 * Arrastar muda a ordem só dentro do mesmo bloco ou subcategoria.
 */
function ProductGroups({
  groups,
  flat,
  list,
  onReorder,
  onEdit,
  onDelete,
  onView,
}: {
  groups: ProductGroup[];
  /** Categoria escolhida nos chips: sem o título da categoria. */
  flat?: boolean;
  /** Lista (linhas) em vez de grade (cartões). */
  list: boolean;
  onReorder: (before: string[], after: string[]) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
}) {
  const rowProps = { onReorder, onEdit, onDelete, onView };
  return (
    <div className="space-y-5">
      {groups.map((g) =>
        flat ? (
          <GroupBody key={g.name} group={g} list={list} {...rowProps} />
        ) : (
          <CategoryBlock key={g.name} group={g} list={list} {...rowProps} />
        ),
      )}
    </div>
  );
}

/** Produtos de uma categoria: em lista, um cartão com as subcategorias em faixas; em grade, cartões com o nome da subcategoria em cima. */
function GroupBody({
  group,
  list,
  ...rowProps
}: {
  group: ProductGroup;
  list: boolean;
  onReorder: (before: string[], after: string[]) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
}) {
  if (list)
    return (
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <SortableProducts items={group.direct} list {...rowProps} />
        {group.subs.map((s, i) => (
          <div key={s.name} className={cn((group.direct.length > 0 || i > 0) && "border-t border-[#222931]")}>
            <div className="bg-[#141a20] px-4 py-2 text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">
              {s.name}
            </div>
            <SortableProducts items={s.items} list {...rowProps} />
          </div>
        ))}
      </div>
    );
  return (
    <div className="space-y-4">
      <SortableProducts items={group.direct} {...rowProps} />
      {group.subs.map((s) => (
        <div key={s.name} className="space-y-2">
          <p className="px-1 text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">{s.name}</p>
          <SortableProducts items={s.items} {...rowProps} />
        </div>
      ))}
    </div>
  );
}

function CategoryBlock({
  group,
  list,
  ...rowProps
}: {
  group: ProductGroup;
  list: boolean;
  onReorder: (before: string[], after: string[]) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mb-2.5 flex min-h-11 w-full items-center gap-2 rounded-lg px-0.5 text-left"
      >
        <CategoryTitle name={group.name} icon={group.icon} />
        <ChevronDown
          className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform", !open && "-rotate-90")}
          aria-hidden
        />
      </button>
      {open && <GroupBody group={group} list={list} {...rowProps} />}
    </section>
  );
}

type ProductsView = "grid" | "list";
const VIEW_KEY_ALL = "auravit:products-view-all";
const VIEW_KEY_CAT = "auravit:products-view-category";
function readView(key: string, fallback: ProductsView): ProductsView {
  try {
    const v = localStorage.getItem(key);
    return v === "grid" || v === "list" ? v : fallback;
  } catch {
    return fallback;
  }
}

export function ProductsTab() {
  const { data: products = [] } = useProducts();
  const { data: storedCats = [] } = useCategories();
  const { data: treeCats = [] } = useCatalogCategories();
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
  // Grade ou lista: uma escolha para "Todos" e outra para as categorias, lembradas neste navegador.
  const [viewAll, setViewAll] = useState<ProductsView>("list");
  const [viewCat, setViewCat] = useState<ProductsView>("grid");
  useEffect(() => {
    setViewAll(readView(VIEW_KEY_ALL, "list"));
    setViewCat(readView(VIEW_KEY_CAT, "grid"));
  }, []);
  const [filterBrand, setFilterBrand] = useState<string>("");
  const [filterSituation, setFilterSituation] = useState<"" | SituationFilter>("");
  const [viewing, setViewing] = useState<Product | null>(null);
  const viewingLive = viewing ? (products.find((p) => p.id === viewing.id) ?? viewing) : null;
  const [catsOpen, setCatsOpen] = useState(false);
  const qc = useQueryClient();
  const catMut = useCatalogCategoryMutations();

  // Ordem da loja: muda arrastando na própria lista. Salva na hora, com "Desfazer" no aviso.
  // Vários movimentos seguidos viram um só "Desfazer", que volta à ordem de antes do primeiro.
  const productUndo = useRef<string[] | null>(null);
  const saveProductOrder = (ids: string[], undoing = false) => {
    const prev = products.map((p) => p.id);
    const byId = new Map(products.map((p) => [p.id, p]));
    const next = ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
    qc.setQueryData(["products", "all"], next);
    if (!undoing && !productUndo.current) productUndo.current = prev;
    setProductOrder(ids)
      .then(() => qc.invalidateQueries({ queryKey: ["products"] }))
      .catch(() => {
        productUndo.current = null;
        qc.setQueryData(["products", "all"], prev.map((id) => byId.get(id)).filter(Boolean));
        toast.error("Não foi possível salvar a ordem. Tente de novo.", { id: "product-order" });
      });
    if (undoing) {
      toast.success("Ordem anterior de volta.", { id: "product-order" });
      return;
    }
    const clear = () => (productUndo.current = null);
    toast.success("Ordem salva. A loja já mostra assim.", {
      id: "product-order",
      action: {
        label: "Desfazer",
        onClick: () => {
          const back = productUndo.current;
          productUndo.current = null;
          if (back) saveProductOrder(back, true);
        },
      },
      onDismiss: clear,
      onAutoClose: clear,
    });
  };
  /** Troca a ordem de um grupo de produtos sem mexer nos outros: eles ocupam as mesmas posições de antes. */
  const reorderProducts = (before: string[], after: string[]) => {
    const all = products.map((p) => p.id);
    const inGroup = new Set(before);
    let k = 0;
    saveProductOrder(all.map((id) => (inGroup.has(id) ? after[k++] : id)));
  };

  const catUndo = useRef<{ ids: string[] } | null>(null);
  const saveCategoryOrder = (ids: string[], prevIds: string[], undoing = false) => {
    const prevCats = qc.getQueryData<CatalogCategory[]>(["catalog-categories"]);
    qc.setQueryData<CatalogCategory[]>(["catalog-categories"], (list) =>
      list?.map((c) => (ids.includes(c.id) ? { ...c, position: ids.indexOf(c.id) + 1 } : c)),
    );
    if (!undoing && !catUndo.current) catUndo.current = { ids: prevIds };
    catMut.reorder.mutate(ids, {
      onError: () => {
        catUndo.current = null;
        qc.setQueryData(["catalog-categories"], prevCats);
        toast.error("Não foi possível salvar a ordem das categorias. Tente de novo.", { id: "category-order" });
      },
    });
    if (undoing) {
      toast.success("Ordem anterior de volta.", { id: "category-order" });
      return;
    }
    const clear = () => (catUndo.current = null);
    toast.success("Ordem das categorias salva. A loja já mostra assim.", {
      id: "category-order",
      action: {
        label: "Desfazer",
        onClick: () => {
          const back = catUndo.current;
          catUndo.current = null;
          if (back) saveCategoryOrder(back.ids, ids, true);
        },
      },
      onDismiss: clear,
      onAutoClose: clear,
    });
  };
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

  // Grupo dentro da categoria: perfumes por Feminino/Masculino (o "100 ml" é o tamanho), o resto pela subcategoria.
  // A subcategoria vem do texto ou, nos produtos ligados à árvore (Emagrecimento › Tirzepatida), do nó da árvore.
  const subFromTree = (p: Product) => {
    const node = p.categoryId ? treeCats.find((c) => c.id === p.categoryId) : undefined;
    return node?.parentId ? node.name : "";
  };
  const groupOf = (p: Product) =>
    (p.productType === "perfume" ? (p.details?.gender ?? "") : p.subcategory || subFromTree(p)) || "";

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchQ = !q.trim()
        ? true
        : `${p.name} ${p.category} ${p.subcategory} ${p.brand} ${p.description}`
            .toLowerCase()
            .includes(q.toLowerCase());
      const matchCat =
        !filterCategory || (filterCategory === "Sem categoria" ? !p.category : p.category === filterCategory);
      const matchSub = !filterSubcategory || groupOf(p) === filterSubcategory;
      const matchBrand = !filterBrand || p.brand === filterBrand;
      return matchQ && matchCat && matchSub && matchBrand;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- groupOf lê treeCats
  }, [products, q, filterCategory, filterSubcategory, filterBrand, treeCats]);
  const matchSituation = (p: Product, s: SituationFilter) => (s === "low" ? isLowStock(p) : situationOf(p) === s);
  const shown = filterSituation ? filtered.filter((p) => matchSituation(p, filterSituation)) : filtered;
  const situationChips = SITUATION_FILTERS.map((s) => ({
    ...s,
    n: s.id ? filtered.filter((p) => matchSituation(p, s.id as SituationFilter)).length : filtered.length,
  }));
  const activeSituation = situationChips.find((s) => s.id === filterSituation);

  // Árvore lateral: categoria → subcategorias, contando os produtos que batem com a busca.
  const sideTree = useMemo(() => {
    const byQ = products.filter(
      (p) =>
        !q.trim() ||
        `${p.name} ${p.category} ${p.subcategory} ${p.brand} ${p.description}`.toLowerCase().includes(q.toLowerCase()),
    );
    const cats = new Map<string, { n: number; subs: Map<string, number> }>();
    for (const p of byQ) {
      const c = p.category || "Sem categoria";
      const e = cats.get(c) ?? { n: 0, subs: new Map<string, number>() };
      e.n += 1;
      const g = groupOf(p);
      if (g) e.subs.set(g, (e.subs.get(g) ?? 0) + 1);
      cats.set(c, e);
    }
    // Ordem da árvore de categorias (a mesma da loja); as sem cadastro na árvore vêm depois, por nome.
    const searching = !!q.trim();
    const byPos = (a: CatalogCategory, b: CatalogCategory) => a.position - b.position || a.name.localeCompare(b.name, "pt-BR");
    const roots = treeCats.filter((c) => !c.parentId).sort(byPos);
    const list: SideCategory[] = [];
    const seen = new Set<string>();
    const subsOf = (rootId: string | null, catName: string) => {
      const e = cats.get(catName);
      const out: SideCategory["subs"] = [];
      const seenSub = new Set<string>();
      if (rootId)
        for (const s of treeCats.filter((c) => c.parentId === rootId).sort(byPos)) {
          seenSub.add(s.name);
          const n = e?.subs.get(s.name) ?? 0;
          if (n || !searching) out.push({ id: s.id, name: s.name, n });
        }
      for (const [name, n] of [...(e?.subs.entries() ?? [])].sort(([a], [b]) => a.localeCompare(b, "pt-BR")))
        if (!seenSub.has(name)) out.push({ id: null, name, n });
      return out;
    };
    for (const r of roots) {
      seen.add(r.name);
      const n = cats.get(r.name)?.n ?? 0;
      if (n || !searching) list.push({ id: r.id, name: r.name, icon: r.icon, n, subs: subsOf(r.id, r.name) });
    }
    for (const name of [...cats.keys()].filter((c) => !seen.has(c) && c !== "Sem categoria").sort((a, b) => a.localeCompare(b, "pt-BR")))
      list.push({ id: null, name, n: cats.get(name)!.n, subs: subsOf(null, name) });
    if (cats.has("Sem categoria")) list.push({ id: null, name: "Sem categoria", n: cats.get("Sem categoria")!.n, subs: [] });
    return { total: byQ.length, list };
  }, [products, q, treeCats]);

  // Blocos da lista, na ordem da lateral; dentro de cada um, os produtos na ordem da loja.
  const groups = useMemo<ProductGroup[]>(() => {
    const out: ProductGroup[] = [];
    for (const c of sideTree.list) {
      const inCat = shown.filter((p) => (p.category || "Sem categoria") === c.name);
      if (!inCat.length) continue;
      out.push({
        name: c.name,
        icon: c.icon,
        direct: inCat.filter((p) => !groupOf(p)),
        subs: c.subs
          .map((s) => ({ name: s.name, items: inCat.filter((p) => groupOf(p) === s.name) }))
          .filter((s) => s.items.length),
      });
    }
    return out;
  }, [sideTree, shown]);
  const view = filterCategory ? viewCat : viewAll;
  const setView = (v: ProductsView) => {
    (filterCategory ? setViewCat : setViewAll)(v);
    try {
      localStorage.setItem(filterCategory ? VIEW_KEY_CAT : VIEW_KEY_ALL, v);
    } catch {
      /* navegador sem armazenamento: vale só nesta visita */
    }
  };
  const pickCategory = (cat: string, sub = "") => {
    setFilterCategory(cat);
    setFilterSubcategory(sub);
    setFilterBrand("");
  };

  // Cadastro em etapas (menu lateral): qual etapa está aberta e os ajudantes de preço
  const [step, setStep] = useState(0);
  const [costCalc, setCostCalc] = useState(false);
  const [priceCalc, setPriceCalc] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [ampPromoOpen, setAmpPromoOpen] = useState(false);
  /** Perfume: o freteiro é uma % do valor da caixa. */
  const [freightPct, setFreightPct] = useState("");
  const [profitMode, setProfitMode] = useState<"pct" | "fix">("pct");
  const [profitTarget, setProfitTarget] = useState("");
  const resetFormUi = (f: Form) => {
    setStep(0);
    setCostCalc(false);
    setPriceCalc(false);
    setPromoOpen(!!f.promoPrice);
    setAmpPromoOpen(!!f.ampoulePromoPrice);
    const c = num(f.costPrice);
    const s = num(f.shippingCost);
    setFreightPct(f.productType === "perfume" && c > 0 && s > 0 ? money2((s / c) * 100).replace(/,00$/, "") : "");
    setProfitMode("pct");
    setProfitTarget("");
  };

  const openNew = () => {
    setEditing(null);
    setForm(empty);
    resetFormUi(empty);
    setOpen(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p);
    const next: Form = {
      name: p.name,
      description: p.description,
      category: p.category,
      categoryId: p.categoryId ?? "",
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
      gallery: Array.isArray(p.details?.gallery) ? p.details.gallery : [],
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
      productType: p.productType ?? "medicine",
      concentration: p.details?.concentration ?? "",
      gender: p.details?.gender ?? "",
      family: p.details?.family ?? "",
      relatedProductIds: p.relatedProductIds ?? [],
    };
    setForm(next);
    resetFormUi(next);
    setOpen(true);
  };

  /** Escolhe um nó da árvore: o produto guarda o nó e o nome da categoria principal dele. */
  const setCategory = (id: string) => {
    const path = categoryPathNames(id, treeCats);
    const v = path[0] ?? "";
    const isTirz = path.some((n) => n.trim().toLowerCase() === "tirzepatida");
    setForm((f) => ({
      ...f,
      category: v,
      categoryId: id,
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

  // Custo e frete da ampola saem sozinhos: caixa ÷ ampolas por caixa.
  const autoAmpouleCost = perAmpoule(form.costPrice, form.unitsPerBox);
  const autoAmpouleShipping = perAmpoule(form.shippingCost, form.unitsPerBox);
  const isMedicine = form.productType === "medicine";
  const sellsAmpoule = isMedicine && form.hasAmpoule;

  /** Custo da caixa = valor da caixa + freteiro (guardados em separado). */
  const costTotal = (num(form.costPrice) || 0) + (num(form.shippingCost) || 0);
  /** Com freteiro, o campo Custo mostra a soma; digitar nele vira o custo inteiro. */
  const costDisplay = num(form.shippingCost) > 0 ? money2(costTotal) : form.costPrice;
  /** Preço de venda pelo lucro que quer ganhar sobre o custo. */
  const priceFor = (cost: number, mode: "pct" | "fix", target: string) => {
    const t = num(target);
    if (!(cost > 0) || !(t > 0)) return "";
    return money2(mode === "pct" ? cost * (1 + t / 100) : cost + t);
  };
  /** O custo mudou: com lucro escolhido, o preço de venda acompanha. */
  const withCost = (f: Form): Form => {
    const p = priceFor((num(f.costPrice) || 0) + (num(f.shippingCost) || 0), profitMode, profitTarget);
    return p ? { ...f, price: p } : f;
  };
  const shipFromPct = (box: string, pct: string) =>
    num(box) > 0 && num(pct) > 0 ? money2((num(box) * num(pct)) / 100) : "";
  const setCostTotal = (v: string) => setForm((f) => withCost({ ...f, costPrice: v, shippingCost: "" }));
  const setBox = (v: string) =>
    setForm((f) =>
      withCost({
        ...f,
        costPrice: v,
        ...(f.productType === "perfume" && freightPct ? { shippingCost: shipFromPct(v, freightPct) } : {}),
      }),
    );
  const setFreight = (v: string) => {
    if (form.productType === "perfume") {
      setFreightPct(v);
      setForm((f) => withCost({ ...f, shippingCost: shipFromPct(f.costPrice, v) }));
    } else setForm((f) => withCost({ ...f, shippingCost: v }));
  };
  const setTarget = (mode: "pct" | "fix", target: string) => {
    setProfitMode(mode);
    setProfitTarget(target);
    const p = priceFor(costTotal, mode, target);
    if (p) setForm((f) => ({ ...f, price: p }));
  };
  const changeType = (t: ProductType) => {
    if (t === form.productType) return;
    setFreightPct("");
    setForm((f) => ({ ...f, productType: t }));
  };

  /** O que falta em cada etapa para poder salvar. */
  const stepNeeds: string[][] = [
    [!form.image && "foto", !form.name.trim() && "nome", !form.category && "categoria"],
    [!(num(form.price) > 0) && "preço de venda"],
    [sellsAmpoule && !(num(form.ampoulePrice) > 0) && "venda da ampola"],
    [],
    [],
  ].map((xs) => xs.filter((x): x is string => !!x));

  // "Compre junto": busca pelo nome; entra qualquer produto ativo para compra e com estoque
  // (ou sob encomenda), mesmo oculto na loja.
  const [relatedQuery, setRelatedQuery] = useState("");
  const semAcento = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  const relatedTerm = semAcento(relatedQuery.trim());
  const relatedCandidates = relatedTerm
    ? products
        .filter(
          (p) =>
            p.id !== editing?.id &&
            p.available &&
            !isSoldOut(p) &&
            !form.relatedProductIds.includes(p.id) &&
            semAcento(`${p.name} ${p.brand}`).includes(relatedTerm),
        )
        .slice(0, 8)
    : [];
  const relatedChosen = form.relatedProductIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => !!p);

  const save = async () => {
    const missingAt = stepNeeds.findIndex((n) => n.length > 0);
    if (missingAt >= 0) {
      setStep(missingAt);
      return toast.error(`Preencha: ${stepNeeds[missingAt].join(", ")}`);
    }
    const parsed = schema.safeParse({
      ...form,
      price: num(form.price),
      costPrice: num(form.costPrice),
      shippingCost: num(form.shippingCost),
      dosesPerUnit: num(form.dosesPerUnit),
      weeksPerDose: num(form.weeksPerDose),
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos obrigatórios");

    if (sellsAmpoule && !(num(form.ampoulePrice) > 0))
      return toast.error("Informe o preço de venda da ampola ou desligue a venda por ampola");

    // A loja ignora promoção que não fica abaixo do preço normal: avisa em vez de salvar calado.
    if (num(form.promoPrice) > 0 && num(form.promoPrice) >= num(form.price)) {
      setStep(1);
      return toast.error(
        `O preço promocional (${brl(num(form.promoPrice))}) precisa ser menor que o preço de venda (${brl(num(form.price))}).`,
      );
    }
    if (sellsAmpoule && num(form.ampoulePromoPrice) > 0 && num(form.ampoulePromoPrice) >= num(form.ampoulePrice)) {
      setStep(2);
      return toast.error(
        `A promoção da ampola (${brl(num(form.ampoulePromoPrice))}) precisa ser menor que o preço da ampola (${brl(num(form.ampoulePrice))}).`,
      );
    }

    const ampouleFields: Partial<Product> = sellsAmpoule
      ? {
          ampoulePrice: num(form.ampoulePrice) || 0,
          ampouleListPrice: num(form.ampouleListPrice) || undefined,
          ampoulePromoPrice: num(form.ampoulePromoPrice) || undefined,
          ampouleCostPrice: num(autoAmpouleCost) || 0,
          ampouleShippingCost: num(autoAmpouleShipping) || 0,
          unitsPerBox: num(form.unitsPerBox) || 1,
        }
      : {
          ampoulePrice: undefined,
          ampouleListPrice: undefined,
          ampoulePromoPrice: undefined,
          ampouleCostPrice: undefined,
          ampouleShippingCost: undefined,
          unitsPerBox: isMedicine ? num(form.unitsPerBox) || undefined : undefined,
        };

    const base: Partial<Product> = {
      ...parsed.data,
      ...ampouleFields,
      ...(isMedicine ? {} : { dosesPerUnit: 1, weeksPerDose: 1 }),
      listPrice: num(form.listPrice) || undefined,
      promoPrice: num(form.promoPrice) || undefined,
      available: form.available,
      featured: form.featured,
      publicVisible: form.publicVisible,
      stock: form.stock,
      productType: form.productType,
      details: {
        ...(form.productType === "perfume"
          ? { concentration: form.concentration, gender: form.gender, family: form.family }
          : {}),
        // Fotos extras ficam em details para não precisar de coluna nova no banco.
        ...(form.gallery.length ? { gallery: form.gallery } : {}),
      },
      relatedProductIds: form.relatedProductIds,
      categoryId: form.categoryId || null,
    };

    try {
      if (editing) await update.mutateAsync({ id: editing.id, patch: base });
      else await create.mutateAsync(base);
      toast.success(editing ? "Produto atualizado" : "Produto cadastrado");
      setOpen(false);
    } catch (e: any) {
      toast.error(friendlyError(e, "Falha ao salvar"));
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
  const previewAmpouleProfit = sellsAmpoule
    ? ampSale - (num(autoAmpouleCost) || 0) - (num(autoAmpouleShipping) || 0)
    : 0;
  const ampouleMargin = sellsAmpoule && ampSale > 0 ? (previewAmpouleProfit / ampSale) * 100 : 0;

  const saving = create.isPending || update.isPending;
  const descPlain = plainText(form.description);
  const units = num(form.unitsPerBox);
  const ampCostShown = perAmpoule(costTotal > 0 ? money2(costTotal) : "", form.unitsPerBox);
  const stepSummary = [
    [form.name.trim(), form.category, form.brand].filter(Boolean).join(" · ") || "Foto, nome e categoria",
    num(form.price) > 0
      ? [`Venda ${brl(boxSale)}`, costTotal > 0 && `custo ${brl(costTotal)}`, costTotal > 0 && `margem ${Math.round(margin)}%`]
          .filter(Boolean)
          .join(" · ")
      : "Custo e venda",
    isMedicine
      ? [
          form.subcategory,
          units > 0 && `${units} ampolas`,
          num(form.dosesPerUnit) > 0 && `${num(form.dosesPerUnit)} doses`,
          num(form.weeksPerDose) > 0 && `a cada ${num(form.weeksPerDose)} sem.`,
          form.hasAmpoule
            ? `caixa e ampola${num(form.ampoulePrice) > 0 ? ` ${brl(num(form.ampoulePrice))}` : ""}`
            : "só a caixa",
        ]
          .filter(Boolean)
          .join(" · ") || "Dosagem e ampolas"
      : form.productType === "perfume"
        ? [form.subcategory, form.concentration, form.gender].filter(Boolean).join(" · ") || "Volume e concentração"
        : form.subcategory || "Versão ou tamanho",
    descPlain ? (descPlain.length > 60 ? `${descPlain.slice(0, 60)}…` : descPlain) : "Texto da página do produto",
    [
      form.stock === "preorder" ? "Por encomenda" : "Pronta entrega",
      form.publicVisible ? "visível" : "oculto",
      form.available ? "ativo" : "inativo",
      form.featured && "destaque",
      relatedChosen.length > 0 && `${relatedChosen.length} no compre junto`,
    ]
      .filter(Boolean)
      .join(" · "),
  ];
  const stepFilled = [
    true,
    true,
    isMedicine
      ? !!(form.subcategory || form.dosesPerUnit)
      : form.productType === "perfume"
        ? !!(form.subcategory || form.concentration)
        : true,
    !!descPlain,
    true,
  ];
  const stepDone = stepNeeds.map((n, i) => n.length === 0 && stepFilled[i]);
  const lastStep = STEP_NAMES.length - 1;

  return (
    <div className="space-y-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="min-w-0 truncate font-display text-2xl font-extrabold tracking-tight text-foreground">
          Produtos
        </h1>
        {/* "Organizar" junta categorias e o aviso de poucas unidades; a ordem da loja muda arrastando na lista. */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="group ml-auto h-11 shrink-0 gap-2 rounded-[10px] px-3 font-bold data-[state=open]:border-primary/50 data-[state=open]:bg-primary/10 sm:px-3.5"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Organizar</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground transition group-data-[state=open]:rotate-180" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-[320px] rounded-2xl p-1.5">
            <DropdownMenuItem onClick={() => setCatsOpen(true)} className="gap-3 rounded-xl px-3 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-secondary text-muted-foreground">
                <LayoutList className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-foreground">Categorias</span>
                <span className="block text-xs font-medium text-muted-foreground">Criar, renomear e organizar</span>
              </span>
            </DropdownMenuItem>
            <div className="mx-2 my-1 h-px bg-border" />
            <label
              title="Mostra “Só restam 2 caixas” no catálogo e na página do produto"
              className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-accent"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-secondary text-muted-foreground">
                <Bell className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold text-foreground">Aviso de poucas unidades</span>
                <span className="block text-xs font-medium text-muted-foreground">Mostra o alerta na loja</span>
              </span>
              <Switch
                checked={
                  updateSettings.isPending
                    ? !!updateSettings.variables?.showLowStock
                    : (appSettings?.showLowStock ?? true)
                }
                disabled={!appSettings || updateSettings.isPending}
                onCheckedChange={toggleLowStock}
                aria-label="Aviso de poucas unidades no catálogo"
                className="scale-[0.85]"
              />
            </label>
          </DropdownMenuContent>
        </DropdownMenu>
        <CatalogCategoriesDialog open={catsOpen} onOpenChange={setCatsOpen} products={products} />
        <Button onClick={openNew} className="h-11 shrink-0 rounded-[10px] px-3.5 font-bold sm:px-4">
          <Plus className="mr-1.5 h-4 w-4" /> <span className="sm:hidden">Novo</span>
          <span className="hidden sm:inline">Novo produto</span>
        </Button>
      </div>

      <div className="min-w-0 space-y-4">
          <HeroBannerCard products={products} />
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar produto ou marca"
              className="h-[50px] truncate rounded-full border-border bg-card pl-11 pr-14 text-sm text-foreground shadow-none"
            />
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Filtrar produtos"
                  title="Filtrar"
                  className={cn(
                    "absolute right-1.5 top-1/2 grid h-[38px] w-[38px] -translate-y-1/2 place-items-center rounded-full transition data-[state=open]:bg-primary/15 data-[state=open]:text-primary",
                    filterSituation
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <Funnel className="h-[17px] w-[17px]" />
                  {filterSituation && (
                    <span className="absolute right-[7px] top-[7px] h-[7px] w-[7px] rounded-full bg-primary ring-2 ring-card" />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="max-h-[70vh] w-[250px] overflow-y-auto rounded-2xl p-1.5">
                <p className="px-3 pb-1 pt-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground/70">
                  Situação
                </p>
                {situationChips.map((s) => (
                  <DropdownMenuItem
                    key={s.id || "all"}
                    onClick={() => setFilterSituation(s.id)}
                    className={cn(
                      "gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold",
                      filterSituation === s.id && "bg-primary/10",
                    )}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="flex-1">{s.label}</span>
                    {filterSituation === s.id && <Check className="h-4 w-4 text-primary" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Categorias em chips (R8): ícone e nome, em cima da lista. O pontinho marca quem tem subcategorias
              (pílulas abaixo do título). No celular a fileira rola para o lado. A ordem muda em Organizar › Categorias. */}
          <div className="flex items-start gap-2">
          <nav
            aria-label="Categorias"
            className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible"
          >
            {[
              { name: "", label: "Todos", icon: <LayoutList className="h-[19px] w-[19px]" />, subs: 0 },
              ...sideTree.list.map((c) => ({
                name: c.name,
                label: c.name,
                icon:
                  c.name === "Sem categoria" ? (
                    <CircleHelp className="h-[19px] w-[19px]" />
                  ) : (
                    <CategoryIcon name={c.icon} className="h-[19px] w-[19px]" />
                  ),
                subs: c.subs.length,
              })),
            ].map((c) => {
              const on = filterCategory === c.name;
              return (
                <button
                  key={c.name || "all"}
                  type="button"
                  onClick={() => pickCategory(c.name)}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[14px] border bg-card pl-3 pr-4 text-sm font-bold transition",
                    on
                      ? "border-primary text-foreground ring-[0.5px] ring-inset ring-primary"
                      : "border-border text-muted-foreground hover:border-[#3a434e] hover:text-foreground",
                  )}
                >
                  <span className={cn("grid place-items-center", on && "text-primary")}>{c.icon}</span>
                  {c.label}
                  {c.subs > 0 && <span aria-hidden className="h-[5px] w-[5px] rounded-full bg-muted-foreground/70" />}
                </button>
              );
            })}
          </nav>
            {/* Grade | Lista (V1): vale para a tela atual (Todos ou categoria) */}
            <div
              role="group"
              aria-label="Ver produtos em"
              className="mt-0.5 inline-flex shrink-0 gap-0.5 rounded-xl border border-border bg-card p-[3px]"
            >
              {(
                [
                  { v: "grid", label: "Grade", Icon: LayoutGrid },
                  { v: "list", label: "Lista", Icon: ListIcon },
                ] as const
              ).map(({ v, label, Icon }) => {
                const on = view === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    aria-pressed={on}
                    aria-label={label}
                    title={label}
                    className={cn(
                      "grid h-9 w-[38px] place-items-center rounded-[9px] transition",
                      on ? "bg-[#12273b] text-primary" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mesma altura e recuo do título da categoria em "Todos", para não pular ao trocar */}
          {filterCategory && (
            <div className="flex min-h-11 items-center px-0.5">
              <CategoryTitle
                name={filterCategory}
                icon={sideTree.list.find((c) => c.name === filterCategory)?.icon}
              />
            </div>
          )}

          {/* Grupos da categoria escolhida em pílulas: Todos e os grupos (perfumes: Feminino e Masculino) */}
          {(() => {
            const found = sideTree.list.find((c) => c.name === filterCategory)?.subs.filter((s) => s.n > 0) ?? [];
            const isPerfume = products.some((p) => p.category === filterCategory && p.productType === "perfume");
            const names = isPerfume
              ? ["Feminino", "Masculino", ...found.map((x) => x.name).filter((n) => n !== "Feminino" && n !== "Masculino")]
              : found.map((x) => x.name);
            if (!names.length) return null;
            const subs = [{ name: "" }, ...names.map((name) => ({ name }))];
            return (
              <div
                role="tablist"
                aria-label={`Subcategorias de ${filterCategory}`}
                className="flex flex-wrap gap-2"
              >
                {subs.map((s) => {
                  const on = filterSubcategory === s.name;
                  const label = s.name || "Todos";
                  return (
                    <button
                      key={s.name || "all"}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => pickCategory(filterCategory, s.name)}
                      className={cn(
                        "min-h-11 shrink-0 whitespace-nowrap rounded-full border px-[18px] text-sm font-bold transition",
                        on
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-card text-[#cfd6dd] hover:border-[#3a434e] hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {activeSituation?.id && (
            <div className="flex flex-wrap gap-2">
              <FilterTag
                color={activeSituation.color}
                label={activeSituation.label}
                onClear={() => setFilterSituation("")}
              />
            </div>
          )}

          {shown.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground sm:p-10">
              Nenhum produto encontrado.
            </div>
          ) : (
            <ProductGroups
              groups={groups}
              flat={!!filterCategory}
              list={view === "list"}
              onReorder={reorderProducts}
              onEdit={openEdit}
              onDelete={setToDelete}
              onView={setViewing}
            />
          )}
      </div>

      <ProductSummaryDialog
        product={viewingLive}
        onOpenChange={(o) => !o && setViewing(null)}
        onEdit={(p) => {
          setViewing(null);
          openEdit(p);
        }}
        onToggleVisible={(p) =>
          update.mutate(
            { id: p.id, patch: { publicVisible: !p.publicVisible } },
            {
              onSuccess: () => toast.success(p.publicVisible ? "Produto oculto na loja" : "Produto visível na loja"),
              onError: () => toast.error("Não foi possível salvar. Tente de novo."),
            },
          )
        }
        busy={update.isPending}
      />

      <Dialog open={open} onOpenChange={setOpen} modal={false}>
        <DialogContent
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="admin-shell-content bottom-0 left-0 right-0 top-0 block h-[100dvh] max-h-none w-auto max-w-none translate-x-0 translate-y-0 overflow-y-auto overscroll-contain rounded-none border-0 bg-background p-0 text-foreground shadow-none custom-scrollbar data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:w-auto sm:rounded-none sm:p-0 md:left-[92px] [&>button:last-child]:hidden"
        >
          <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-4 sm:px-8 sm:pt-8">
            <DialogHeader className="mb-4 flex-row items-center gap-2 space-y-0 text-left sm:mb-5 sm:gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Voltar"
                className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground sm:hidden"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <DialogTitle className="min-w-0 flex-1 truncate text-xl font-extrabold leading-8 tracking-tight text-foreground sm:text-2xl">
                {editing ? "Editar produto" : "Novo produto"}
              </DialogTitle>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="hidden h-11 shrink-0 rounded-[10px] border-border bg-transparent px-4 font-bold sm:inline-flex"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="h-11 shrink-0 rounded-[10px] px-4 font-bold sm:px-5"
              >
                {saving ? (
                  <span
                    className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                    aria-hidden="true"
                  />
                ) : (
                  <Check className="mr-1.5 h-4 w-4" />
                )}
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </DialogHeader>

            <div className="grid items-start gap-4 md:grid-cols-[240px_minmax(0,1fr)] md:gap-5">
              {/* Etapas: no computador, lista à esquerda com o resumo de cada uma; no celular, uma faixa que rola */}
              <nav
                aria-label="Etapas"
                className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:sticky md:top-8 md:mx-0 md:flex-col md:gap-0.5 md:overflow-visible md:rounded-2xl md:border md:border-border md:bg-card md:p-2 [&::-webkit-scrollbar]:hidden"
              >
                {STEP_NAMES.map((name, i) => {
                  const current = step === i;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setStep(i)}
                      aria-current={current ? "step" : undefined}
                      className={cn(
                        "flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border border-border px-3 py-2 text-left transition md:w-full md:border-transparent md:px-2.5",
                        current ? "border-primary/50 bg-primary/10" : "bg-card hover:bg-accent md:bg-transparent",
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-extrabold",
                          current
                            ? "bg-primary text-primary-foreground"
                            : stepDone[i]
                              ? "bg-emerald-500 text-white"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {!current && stepDone[i] ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                      </span>
                      <span className="min-w-0 md:flex-1">
                        <span
                          className={cn(
                            "block whitespace-nowrap text-sm font-bold",
                            current ? "text-foreground" : "text-foreground/90",
                          )}
                        >
                          {name}
                        </span>
                        <span className="hidden truncate text-xs text-muted-foreground md:block">{stepSummary[i]}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              <section
                aria-labelledby="product-step-title"
                className="min-w-0 rounded-2xl border border-primary/40 bg-card p-4 sm:p-5"
              >
                <header className="mb-4 flex items-center gap-2.5">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                    {step + 1}
                  </span>
                  <h2 id="product-step-title" className="text-lg font-extrabold text-foreground">
                    {STEP_NAMES[step]}
                  </h2>
                </header>

                <div className="space-y-4">
                  {step === 0 && (
                    <>
                      <div className="grid gap-4 sm:grid-cols-[206px_minmax(0,1fr)]">
                        {/* Foto principal + até 3 fotos extras ao lado (prévia "B"). */}
                        <div>
                          <div className="grid grid-cols-[minmax(0,1fr)_56px] grid-rows-3 gap-2 sm:grid-cols-[150px_48px]">
                            <div className="row-span-3">
                              <PhotoDrop value={form.image} onChange={(v) => setForm((f) => ({ ...f, image: v }))} />
                            </div>
                            {[0, 1, 2].map((k) => (
                              <ExtraPhotoSlot
                                key={k}
                                value={form.gallery[k] ?? ""}
                                disabled={k > form.gallery.length}
                                onChange={(url) =>
                                  setForm((f) => {
                                    const g = [...f.gallery];
                                    if (url) g[k] = url;
                                    else g.splice(k, 1);
                                    return { ...f, gallery: g.filter(Boolean) };
                                  })
                                }
                              />
                            ))}
                          </div>
                          <p className="mt-1.5 text-[11px] text-muted-foreground">Principal + até 3 extras</p>
                        </div>
                        <div className="min-w-0 space-y-4">
                          <div>
                            <StepLabel>Tipo de produto</StepLabel>
                            <Seg
                              label="Tipo de produto"
                              value={form.productType}
                              options={[
                                ["medicine", "Medicamento"],
                                ["perfume", "Perfume"],
                                ["other", "Outro"],
                              ]}
                              onChange={changeType}
                            />
                          </div>
                          <label className="block">
                            <StepLabel required>Nome do produto</StepLabel>
                            <Input
                              value={form.name}
                              maxLength={80}
                              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                              placeholder={
                                form.productType === "perfume"
                                  ? "Ex.: Perfume 100 ml"
                                  : form.productType === "other"
                                    ? "Ex.: Kit acessórios"
                                    : "Ex.: Tirzepatida 15 mg"
                              }
                              className="h-11 rounded-xl border-border bg-[#12161b] text-[15px] font-semibold text-foreground"
                            />
                          </label>
                        </div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                          <StepLabel required>Categoria</StepLabel>
                          <TreeCategoryPicker
                            valueId={form.categoryId}
                            fallback={form.category}
                            categories={treeCats}
                            onChange={setCategory}
                          />
                        </div>
                        <div className="min-w-0">
                          <StepLabel optional>Marca</StepLabel>
                          <CategoryPicker
                            value={form.brand}
                            options={brandOptions}
                            onChange={(v) => setForm((f) => ({ ...f, brand: v }))}
                            placeholder="Selecione"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {step === 1 && (
                    <>
                      <div className="grid items-start gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                          <StepLabel>Preço de custo</StepLabel>
                          <NumBox
                            ariaLabel="Preço de custo"
                            value={costDisplay}
                            onChange={setCostTotal}
                            action={{
                              icon: <Calculator className="h-[18px] w-[18px]" />,
                              label: "Calcular custo: caixa + freteiro",
                              active: costCalc,
                              onClick: () => setCostCalc(!costCalc),
                            }}
                          />
                          {costCalc && (
                            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 rounded-xl border border-border bg-background/40 p-3">
                              <div className="min-w-0">
                                <StepLabel small>Caixa</StepLabel>
                                <NumBox ariaLabel="Valor da caixa" value={form.costPrice} onChange={setBox} autoFocus />
                              </div>
                              <span className="pb-3 text-base font-bold text-muted-foreground">+</span>
                              <div className="min-w-0">
                                <StepLabel small>Freteiro</StepLabel>
                                {form.productType === "perfume" ? (
                                  <NumBox
                                    ariaLabel="Freteiro em porcentagem da caixa"
                                    prefix=""
                                    suffix="%"
                                    money={false}
                                    placeholder="Ex.: 10"
                                    value={freightPct}
                                    onChange={setFreight}
                                  />
                                ) : (
                                  <NumBox ariaLabel="Freteiro em reais" value={form.shippingCost} onChange={setFreight} />
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <StepLabel required>{sellsAmpoule ? "Preço de venda da caixa" : "Preço de venda"}</StepLabel>
                          <NumBox
                            ariaLabel="Preço de venda"
                            value={form.price}
                            onChange={(v) => setForm((f) => ({ ...f, price: v }))}
                            action={{
                              icon: <Percent className="h-[18px] w-[18px]" />,
                              label: "Calcular pelo lucro",
                              active: priceCalc,
                              onClick: () => setPriceCalc(!priceCalc),
                            }}
                          />
                          {priceCalc && (
                            <div className="mt-2 grid grid-cols-2 items-end gap-2 rounded-xl border border-border bg-background/40 p-3">
                              <div className="min-w-0">
                                <StepLabel small>Lucro em</StepLabel>
                                <Seg
                                  label="Lucro em"
                                  value={profitMode}
                                  options={[
                                    ["pct", "%"],
                                    ["fix", "R$"],
                                  ]}
                                  onChange={(m) => setTarget(m, "")}
                                />
                              </div>
                              <div className="min-w-0">
                                <StepLabel small>Quanto quer ganhar</StepLabel>
                                <NumBox
                                  ariaLabel="Quanto quer ganhar"
                                  prefix={profitMode === "fix" ? "R$" : ""}
                                  suffix={profitMode === "pct" ? "%" : undefined}
                                  money={profitMode === "fix"}
                                  placeholder={profitMode === "pct" ? "Ex.: 50" : "0,00"}
                                  value={profitTarget}
                                  onChange={(v) => setTarget(profitMode, v)}
                                  autoFocus
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <PromoField
                        open={promoOpen}
                        value={form.promoPrice}
                        onOpen={() => setPromoOpen(true)}
                        onChange={(v) => setForm((f) => ({ ...f, promoPrice: v }))}
                        onRemove={() => {
                          setPromoOpen(false);
                          setForm((f) => ({ ...f, promoPrice: "" }));
                        }}
                      />
                      {costTotal > 0 && boxSale > 0 && <ProfitLine profit={previewProfit} margin={margin} />}
                    </>
                  )}

                  {step === 2 && isMedicine && (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="min-w-0">
                        <StepLabel>Dosagem</StepLabel>
                        <CategoryPicker
                          value={form.subcategory}
                          options={subcategoryOptionsFor(form.category)}
                          onChange={(v) => setForm((f) => ({ ...f, subcategory: v }))}
                          placeholder="Ex.: 15 mg"
                        />
                      </div>
                      <div className="min-w-0">
                        <StepLabel>Ampolas por caixa</StepLabel>
                        <NumBox
                          ariaLabel="Ampolas por caixa"
                          prefix=""
                          suffix="ampolas"
                          money={false}
                          integer
                          placeholder="Ex.: 4"
                          value={form.unitsPerBox}
                          onChange={(v) => setForm((f) => ({ ...f, unitsPerBox: v }))}
                        />
                      </div>
                      <div className="min-w-0">
                        <StepLabel>Doses mínimas por ampola</StepLabel>
                        <NumBox
                          ariaLabel="Doses mínimas por ampola"
                          prefix=""
                          suffix="doses"
                          money={false}
                          integer
                          placeholder="Ex.: 4"
                          value={form.dosesPerUnit}
                          onChange={(v) => setForm((f) => ({ ...f, dosesPerUnit: v }))}
                        />
                      </div>
                      <div className="min-w-0">
                        <StepLabel>Intervalo entre doses</StepLabel>
                        <NumBox
                          ariaLabel="Intervalo entre doses em semanas"
                          prefix=""
                          suffix="semana(s)"
                          money={false}
                          integer
                          placeholder="Ex.: 1"
                          value={form.weeksPerDose}
                          onChange={(v) => setForm((f) => ({ ...f, weeksPerDose: v }))}
                        />
                      </div>
                    </div>
                  )}
                  {step === 2 && form.productType === "perfume" && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="min-w-0">
                        <StepLabel>Volume</StepLabel>
                        <CategoryPicker
                          value={form.subcategory}
                          options={subcategoryOptionsFor(form.category)}
                          onChange={(v) => setForm((f) => ({ ...f, subcategory: v }))}
                          placeholder="Ex.: 100 ml"
                        />
                      </div>
                      <SelectBox
                        label="Concentração"
                        value={form.concentration}
                        options={["Eau de Parfum", "Eau de Toilette", "Parfum", "Extrait de Parfum", "Body splash"]}
                        onChange={(v) => setForm((f) => ({ ...f, concentration: v }))}
                      />
                      <SelectBox
                        label="Gênero"
                        value={form.gender}
                        options={["Unissex", "Feminino", "Masculino"]}
                        onChange={(v) => setForm((f) => ({ ...f, gender: v }))}
                      />
                      <SelectBox
                        label="Família olfativa"
                        value={form.family}
                        options={["Amadeirado", "Floral", "Oriental", "Cítrico", "Gourmand", "Aromático", "Fresco"]}
                        onChange={(v) => setForm((f) => ({ ...f, family: v }))}
                      />
                    </div>
                  )}
                  {step === 2 && form.productType === "other" && (
                    <div className="max-w-md">
                      <StepLabel optional>Versão ou tamanho</StepLabel>
                      <CategoryPicker
                        value={form.subcategory}
                        options={subcategoryOptionsFor(form.category)}
                        onChange={(v) => setForm((f) => ({ ...f, subcategory: v }))}
                        placeholder="Ex.: caixa com 10"
                      />
                    </div>
                  )}

                  {step === 2 && isMedicine && (
                    <div className="space-y-4 border-t border-border pt-4">
                      <div>
                        <StepLabel>Como vende</StepLabel>
                        <IconPick
                          label="Como vende"
                          value={form.hasAmpoule ? "both" : "box"}
                          options={[
                            ["box", "Só a caixa", <Package key="b" className="h-5 w-5" />],
                            ["both", "Caixa e ampola", <TestTube key="a" className="h-5 w-5" />],
                          ]}
                          onChange={(v) => setForm((f) => ({ ...f, hasAmpoule: v === "both" }))}
                        />
                      </div>
                      {form.hasAmpoule && (
                        <>
                          <div className="grid items-start gap-4 sm:grid-cols-2">
                            <div className="min-w-0">
                              <StepLabel>Custo da ampola</StepLabel>
                              <NumBox ariaLabel="Custo da ampola" value={ampCostShown} placeholder="automático" readOnly />
                              <p className="mt-1.5 text-xs text-muted-foreground">
                                {!(units > 0)
                                  ? "Informe as ampolas por caixa acima."
                                  : costTotal > 0
                                    ? `${brl(costTotal)} ÷ ${units} ampolas`
                                    : "Preencha o custo em Preço."}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <StepLabel required>Venda da ampola</StepLabel>
                              <NumBox
                                ariaLabel="Venda da ampola"
                                value={form.ampoulePrice}
                                onChange={(v) => setForm((f) => ({ ...f, ampoulePrice: v }))}
                              />
                            </div>
                          </div>
                          <PromoField
                            open={ampPromoOpen}
                            value={form.ampoulePromoPrice}
                            label="Preço promocional da ampola"
                            onOpen={() => setAmpPromoOpen(true)}
                            onChange={(v) => setForm((f) => ({ ...f, ampoulePromoPrice: v }))}
                            onRemove={() => {
                              setAmpPromoOpen(false);
                              setForm((f) => ({ ...f, ampoulePromoPrice: "" }));
                            }}
                          />
                          {ampSale > 0 && num(ampCostShown) > 0 && (
                            <ProfitLine label="Lucro da ampola" profit={previewAmpouleProfit} margin={ampouleMargin} />
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {step === 3 && (
                    <RichTextEditor
                      value={form.description}
                      onChange={(v) => setForm((f) => ({ ...f, description: v }))}
                      placeholder="Para que serve, como usar e o que vem na caixa."
                    />
                  )}

                  {step === 4 && (
                    <>
                      <div>
                        <StepLabel>Entrega</StepLabel>
                        <IconPick
                          label="Entrega"
                          value={form.stock}
                          options={[
                            ["ready", "Pronta entrega", <Truck key="r" className="h-5 w-5" />],
                            ["preorder", "Por encomenda", <Clock key="p" className="h-5 w-5" />],
                          ]}
                          onChange={(v) => setForm((f) => ({ ...f, stock: v }))}
                        />
                        {editingLive && (
                          <p className="mt-2 flex items-center justify-between gap-2 text-sm text-muted-foreground">
                            Estoque agora
                            <StockPill p={editingLive} />
                          </p>
                        )}
                      </div>
                      <div className="grid gap-2">
                        <ToggleRow
                          label="Visível na loja"
                          hint="Aparece no catálogo e na busca."
                          checked={form.publicVisible}
                          onChange={(v) => setForm((f) => ({ ...f, publicVisible: v }))}
                        />
                        <ToggleRow
                          label="Ativo para compra"
                          hint="Pode ir para o carrinho."
                          checked={form.available}
                          onChange={(v) => setForm((f) => ({ ...f, available: v }))}
                        />
                        <ToggleRow
                          label="Em destaque"
                          hint="Entra na vitrine da página inicial."
                          checked={form.featured}
                          onChange={(v) => setForm((f) => ({ ...f, featured: v }))}
                        />
                      </div>
                      <div>
                        <StepLabel optional>Compre junto</StepLabel>
                        {relatedChosen.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-2">
                            {relatedChosen.map((p) => (
                              <span
                                key={p.id}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-muted pl-3 pr-1 text-[13px] font-semibold text-foreground"
                              >
                                {p.name}
                                <button
                                  type="button"
                                  aria-label={`Tirar ${p.name}`}
                                  onClick={() =>
                                    setForm((f) => ({
                                      ...f,
                                      relatedProductIds: f.relatedProductIds.filter((id) => id !== p.id),
                                    }))
                                  }
                                  className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        {form.relatedProductIds.length < 3 && (
                          <div>
                            <div className="relative">
                              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                              <Input
                                value={relatedQuery}
                                onChange={(e) => setRelatedQuery(e.target.value)}
                                placeholder="Buscar produto para sugerir"
                                aria-label="Buscar produto para o compre junto"
                                className="h-11 rounded-xl border-border bg-[#12161b] pl-9"
                              />
                            </div>
                            {relatedTerm && (
                              <div className="mt-1.5 overflow-hidden rounded-xl border border-border bg-popover">
                                {relatedCandidates.length === 0 ? (
                                  <div className="px-3 py-2.5 text-sm text-muted-foreground">
                                    Nenhum produto ativo com esse nome
                                  </div>
                                ) : (
                                  relatedCandidates.map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => {
                                        setForm((f) => ({ ...f, relatedProductIds: [...f.relatedProductIds, p.id] }));
                                        setRelatedQuery("");
                                      }}
                                      className="flex min-h-[44px] w-full items-center justify-between gap-3 border-t border-border/60 px-3 py-2.5 text-left text-sm first:border-t-0 hover:bg-accent"
                                    >
                                      <span className="min-w-0 truncate font-semibold text-foreground">
                                        {p.name}
                                        {!p.publicVisible && (
                                          <span className="ml-1.5 text-[11px] font-semibold text-muted-foreground">
                                            · oculto
                                          </span>
                                        )}
                                      </span>
                                      <span className="num shrink-0 text-muted-foreground">
                                        {brl(effectivePrice(p.price, p.promoPrice))}
                                      </span>
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-5 flex gap-2">
                  {step > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(step - 1)}
                      className="h-11 rounded-xl border-border bg-transparent px-4 font-bold"
                    >
                      Voltar
                    </Button>
                  )}
                  <Button
                    type="button"
                    disabled={step === lastStep && saving}
                    onClick={() => (step < lastStep ? setStep(step + 1) : void save())}
                    className="h-11 flex-1 rounded-xl font-bold"
                  >
                    {step < lastStep ? "Continuar" : saving ? "Salvando..." : "Salvar produto"}
                  </Button>
                </div>
              </section>
            </div>
          </div>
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

/** Escolhe a categoria na árvore (categoria, subcategoria ou sub da sub), com busca. */
function TreeCategoryPicker({
  valueId,
  fallback,
  categories,
  onChange,
}: {
  valueId: string;
  fallback: string;
  categories: CatalogCategory[];
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const rows = useMemo(() => flattenTree(buildCategoryTree(categories)), [categories]);
  const t = term.trim().toLowerCase();
  const filtered = t ? rows.filter((r) => r.path.join(" ").toLowerCase().includes(t)) : rows;
  const current = valueId ? categoryPathNames(valueId, categories) : [];
  const label = current.length ? current.join(" › ") : fallback && fallback !== "Sem categoria" ? fallback : "";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-muted/20 px-3.5 py-2 text-sm shadow-sm transition-all hover:bg-accent focus:border-primary focus:outline-none"
        >
          <span className={cn("truncate", label ? "font-medium text-foreground" : "text-muted-foreground")}>
            {label || "Selecione"}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 rounded-xl border-border bg-popover p-2 shadow-2xl">
        <Input
          placeholder="Buscar categoria..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="h-10 rounded-xl border-border bg-muted/20 text-sm text-foreground focus:border-primary"
        />
        <ul className="mt-2 max-h-72 space-y-0.5 overflow-y-auto pr-1">
          {filtered.map(({ node, path }) => (
            <li key={node.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(node.id);
                  setOpen(false);
                  setTerm("");
                }}
                style={{ paddingLeft: t ? 10 : 10 + (node.depth - 1) * 18 }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg py-2 pr-3 text-left text-sm transition-all hover:bg-accent",
                  valueId === node.id ? "bg-primary font-bold text-white" : "text-foreground",
                  node.depth > 1 && valueId !== node.id && "text-muted-foreground",
                )}
              >
                <CategoryIcon name={node.icon} className="h-4 w-4 shrink-0 opacity-80" />
                <span className="truncate">{t ? path.join(" › ") : node.name}</span>
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-3 py-3 text-xs text-muted-foreground">
              Nenhuma categoria encontrada. Crie na aba Categorias.
            </li>
          )}
        </ul>
      </PopoverContent>
    </Popover>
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

function MoneyField({
  label,
  value,
  onChange,
  readOnly,
  required,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  required?: boolean;
}) {
  return (
    <div>
      <FieldLabel required={required}>{label}</FieldLabel>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-muted-foreground">R$</span>
        <Input
          value={value}
          readOnly={readOnly}
          title={readOnly ? "Calculado sozinho" : undefined}
          onChange={(e) => onChange?.(e.target.value.replace(/[^0-9,.]/g, ""))}
          inputMode="decimal"
          placeholder="0,00"
          className={cn(
            "h-11 rounded-xl border-border bg-muted/30 pl-9 text-foreground transition-all focus:border-primary",
            readOnly && "border-dashed bg-primary/5 text-muted-foreground",
          )}
        />
      </div>
    </div>
  );
}

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <Label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
      {children}
      {required && <span className="text-[#ff8a8a]"> *</span>}
    </Label>
  );
}

function PlainField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Input
        value={value}
        inputMode="numeric"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-xl border-border bg-muted/30"
      />
    </div>
  );
}

function ChoiceField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-11 rounded-xl border-border bg-muted/30">
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-popover">
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function SwitchLine({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5 text-sm font-semibold text-foreground">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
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

const STEP_NAMES = ["Produto", "Preço", "Detalhes", "Descrição", "Na loja"];

/** Rótulo de campo do cadastro em etapas. */
function StepLabel({
  children,
  required,
  optional,
  small,
}: {
  children: React.ReactNode;
  required?: boolean;
  optional?: boolean;
  small?: boolean;
}) {
  return (
    <span
      className={cn(
        "mb-1.5 flex items-center gap-1 font-semibold",
        small ? "text-xs text-muted-foreground" : "text-[13px] text-foreground/90",
      )}
    >
      {children}
      {required && <span className="text-primary">*</span>}
      {optional && <span className="ml-0.5 text-xs font-medium text-muted-foreground">opcional</span>}
    </span>
  );
}

/** Campo de número (R$, %, ampolas...), com um botão opcional no canto. */
function NumBox({
  value,
  onChange,
  ariaLabel,
  prefix = "R$",
  suffix,
  placeholder,
  money = true,
  integer,
  readOnly,
  autoFocus,
  action,
}: {
  value: string;
  onChange?: (v: string) => void;
  ariaLabel: string;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  /** Formata com 2 casas ao sair do campo. */
  money?: boolean;
  integer?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  action?: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void };
}) {
  return (
    <div
      className={cn(
        "flex h-11 items-center rounded-xl border border-border bg-[#12161b] transition focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20",
        readOnly && "border-dashed bg-transparent",
      )}
    >
      {prefix && <span className="shrink-0 pl-3.5 text-xs font-extrabold text-muted-foreground">{prefix}</span>}
      <input
        value={value}
        readOnly={readOnly}
        tabIndex={readOnly ? -1 : undefined}
        autoFocus={autoFocus}
        inputMode={integer ? "numeric" : "decimal"}
        autoComplete="off"
        placeholder={placeholder ?? (money ? "0,00" : "")}
        aria-label={ariaLabel}
        onChange={(e) => onChange?.(e.target.value.replace(integer ? /[^0-9]/g : /[^0-9,.]/g, ""))}
        onBlur={(e) => {
          const raw = e.target.value;
          if (!money || readOnly || !raw) return;
          const n = num(raw);
          if (!isFinite(n)) return;
          const f = money2(n);
          if (f !== value) onChange?.(f);
        }}
        className={cn(
          "num h-full min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/60",
          prefix ? "px-2" : "pl-3.5 pr-2",
          readOnly && "text-muted-foreground",
        )}
      />
      {suffix && <span className="shrink-0 pr-3.5 text-xs font-bold text-muted-foreground">{suffix}</span>}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          aria-label={action.label}
          title={action.label}
          aria-expanded={!!action.active}
          className={cn(
            "mr-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground",
            action.active && "bg-primary/15 text-primary hover:bg-primary/15 hover:text-primary",
          )}
        >
          {action.icon}
        </button>
      )}
    </div>
  );
}

/** Escolha em cartões com ícone e nome. */
function IconPick<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string, React.ReactNode][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2.5 sm:grid-cols-2">
      {options.map(([id, text, icon]) => {
        const on = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(id)}
            className={cn(
              "flex min-h-[60px] items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left transition",
              on ? "border-primary bg-primary/[0.07]" : "border-border bg-[#12161b] hover:border-[#323c47]",
            )}
          >
            <span
              className={cn(
                "grid h-10 w-10 shrink-0 place-items-center rounded-[11px]",
                on ? "bg-primary/15 text-[#6db5f7]" : "bg-[#1c232b] text-muted-foreground",
              )}
            >
              {icon}
            </span>
            <span className="text-sm font-extrabold text-foreground">{text}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Escolha entre poucas opções, lado a lado. */
function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl border border-border bg-[#12161b] p-[3px]">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "min-h-[44px] min-w-0 flex-1 whitespace-nowrap rounded-[10px] px-2.5 text-sm font-bold transition",
            value === id ? "bg-[#26303a] text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function SelectBox({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="min-w-0">
      <StepLabel>{label}</StepLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="h-11 rounded-xl border-border bg-[#12161b] text-[15px]">
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-popover">
          {options.map((o) => (
            <SelectItem key={o} value={o} className="py-2.5">
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** "+ Adicionar preço promocional": abre o campo; o X tira a promoção. */
function PromoField({
  open,
  value,
  label = "Preço promocional",
  onOpen,
  onChange,
  onRemove,
}: {
  open: boolean;
  value: string;
  label?: string;
  onOpen: () => void;
  onChange: (v: string) => void;
  onRemove: () => void;
}) {
  if (!open)
    return (
      <button
        type="button"
        onClick={onOpen}
        className="-my-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 text-sm font-bold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <Plus className="h-4 w-4" strokeWidth={2.4} /> Adicionar {label.toLowerCase()}
      </button>
    );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="min-w-0">
        <StepLabel>{label}</StepLabel>
        <NumBox
          ariaLabel={label}
          value={value}
          onChange={onChange}
          autoFocus={!value}
          action={{ icon: <X className="h-4 w-4" />, label: "Tirar preço promocional", onClick: onRemove }}
        />
        <p className="mt-1.5 text-xs text-muted-foreground">Na loja aparece “De … por …”.</p>
      </div>
    </div>
  );
}

function ProfitLine({ profit, margin, label = "Lucro" }: { profit: number; margin: number; label?: string }) {
  const tone = profit >= 0 ? "text-emerald-400" : "text-red-400";
  return (
    <p className="text-sm text-muted-foreground">
      {label} <b className={cn("num font-extrabold", tone)}>{brl(profit)}</b>
      <span className="mx-1.5">·</span>
      margem <b className={cn("num font-extrabold", tone)}>{Math.round(margin)}%</b>
    </p>
  );
}

/** Foto do produto: arraste ou clique. A Cloudflare tira o fundo; se falhar, a foto fica como está. */
/** Espaço pequeno para uma foto extra da galeria: clique para enviar, X para tirar. */
function ExtraPhotoSlot({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (url: string) => void;
  /** Os espaços enchem em ordem: o próximo só abre depois do anterior. */
  disabled?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const send = async (f: File) => {
    if (!f.type.startsWith("image/")) return void toast.error("Envie uma imagem (JPG ou PNG)");
    if (f.size > 8 * 1024 * 1024) return void toast.error("Imagem até 8MB");
    setUploading(true);
    try {
      // Fotos extras vão como estão (embalagem, verso, rótulo): sem tirar o fundo.
      onChange(await uploadProductImage(f));
    } catch {
      toast.error("Não foi possível enviar a foto. Tente novamente.");
    } finally {
      setUploading(false);
    }
  };
  if (value)
    return (
      <div className="relative grid h-full min-h-[44px] place-items-center rounded-xl border-[1.5px] border-border bg-[#12161b]">
        <img src={value} alt="Foto extra do produto" className="max-h-[40px] max-w-[85%] object-contain" />
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Tirar esta foto extra"
          className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-destructive text-destructive-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  return (
    <label
      className={cn(
        "relative grid h-full min-h-[44px] place-items-center rounded-xl border-[1.5px] border-dashed border-border bg-[#12161b] text-muted-foreground transition",
        disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer hover:border-primary hover:text-primary",
      )}
      title={disabled ? "Envie as fotos em ordem" : "Enviar foto extra"}
    >
      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={disabled || uploading}
        aria-label="Enviar foto extra do produto"
        onChange={(e) => {
          const input = e.currentTarget;
          const f = input.files?.[0];
          if (f) void send(f).finally(() => (input.value = ""));
        }}
      />
    </label>
  );
}

function PhotoDrop({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState("Enviando...");
  const [over, setOver] = useState(false);
  const send = async (f: File) => {
    if (!f.type.startsWith("image/")) return void toast.error("Envie uma imagem (JPG ou PNG)");
    if (f.size > 8 * 1024 * 1024) return void toast.error("Imagem até 8MB");
    setUploading(true);
    try {
      const url = await uploadProductImage(f, {
        removeBg: true,
        onBgStart: () => setStatus("Tirando o fundo..."),
        onBgError: () => toast.warning("Não deu para tirar o fundo desta foto. Ela foi enviada como está."),
      });
      onChange(url);
    } catch {
      toast.error("Não foi possível enviar a foto. Tente novamente.");
    } finally {
      setUploading(false);
      setStatus("Enviando...");
    }
  };
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && !uploading) void send(f);
      }}
      className={cn(
        "relative grid min-h-[150px] cursor-pointer place-items-center overflow-hidden rounded-xl border-[1.5px] border-dashed border-border bg-[#12161b] p-3 text-center transition hover:border-primary",
        over && "border-primary bg-primary/5",
        value && "border-solid",
      )}
    >
      {value ? (
        <>
          <img src={value} alt="Foto do produto" className="absolute inset-0 h-full w-full object-contain p-2" />
          <span className="absolute bottom-2 right-2 rounded-lg bg-background/85 px-2 py-1 text-xs font-bold text-foreground">
            Trocar foto
          </span>
        </>
      ) : (
        <span className="flex flex-col items-center gap-1.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <Upload className="h-5 w-5" />
          </span>
          <b className="text-sm font-bold text-foreground">Enviar foto</b>
          <span className="text-xs text-muted-foreground">Arraste ou clique · JPG ou PNG</span>
        </span>
      )}
      {uploading && (
        <span className="absolute inset-0 grid place-items-center bg-background/80 px-2 text-center text-xs font-medium text-foreground">
          {status}
        </span>
      )}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={uploading}
        aria-label="Enviar foto do produto"
        onChange={(e) => {
          const input = e.currentTarget;
          const f = input.files?.[0];
          if (f) void send(f).finally(() => (input.value = ""));
        }}
      />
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
