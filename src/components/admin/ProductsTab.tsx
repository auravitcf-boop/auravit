import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreVertical } from "lucide-react";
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
import { effectivePrice, productAmpouleProfit, productProfit, type Product } from "@/types";
import { useCategories, useProducts, useProductMutations, useSubcategories, useBrands } from "@/hooks/useDb";
import { CostAssistant, type CostBreakdown } from "@/components/admin/products/CostAssistant";

const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto").max(80),
  description: z
    .string()
    .trim()
    .max(400, "Descrição muito longa")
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
  stockQuantity: string;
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
  stockQuantity: "",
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

export function ProductsTab() {
  const { data: products = [] } = useProducts();
  const { data: storedCats = [] } = useCategories();
  const { data: storedSubs = [] } = useSubcategories();
  const { data: storedBrands = [] } = useBrands();
  const { create, update, remove } = useProductMutations();

  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterSubcategory, setFilterSubcategory] = useState<string>("");
  const [filterBrand, setFilterBrand] = useState<string>("");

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
      stockQuantity: p.stockQuantity != null ? String(p.stockQuantity) : "",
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

    const rawQty = form.stockQuantity.trim();
    const stockQuantity = rawQty === "" ? null : Math.max(0, Math.floor(num(rawQty)));
    // Enforce preorder when quantity is zero
    const effectiveStock = stockQuantity != null && stockQuantity <= 0 ? "preorder" : form.stock;

    const base: Partial<Product> = {
      ...parsed.data,
      ...ampouleFields,
      listPrice: num(form.listPrice) || undefined,
      promoPrice: num(form.promoPrice) || undefined,
      available: form.available,
      featured: form.featured,
      publicVisible: form.publicVisible,
      stock: effectiveStock,
      stockQuantity,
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-6 border-b border-border/40 pb-5 sm:pb-6">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos, categorias, marcas..."
            className="h-10 border-border bg-card text-foreground placeholder:text-muted-foreground/40 focus:ring-2 focus:ring-primary/20 pl-10 text-sm rounded-xl transition-all"
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-muted/50 border border-border px-3 py-1.5 text-[11px] font-bold text-muted-foreground shadow-inner">
            {filtered.length} de {products.length}
          </span>
          <Button
            onClick={openNew}
            className="h-10 bg-primary hover:bg-primary/90 text-white font-bold px-6 shadow-lg shadow-primary/20 rounded-xl transition-all border-none"
          >
            <Plus className="mr-2 h-4 w-4" /> Novo produto
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <FilterSelect
          label="Categoria"
          value={filterCategory}
          options={categoryOptions}
          onChange={(v) => {
            setFilterCategory(v);
            setFilterSubcategory("");
          }}
        />
        <FilterSelect
          label="Subcategoria"
          value={filterSubcategory}
          options={
            filterCategory
              ? subcategoryOptionsFor(filterCategory)
              : Array.from(
                  new Set(storedSubs.map((s) => s.name).concat(products.map((p) => p.subcategory).filter(Boolean))),
                ).sort((a, b) => a.localeCompare(b, "pt-BR"))
          }
          onChange={setFilterSubcategory}
          disabled={false}
        />
        <FilterSelect label="Marca" value={filterBrand} options={brandOptions} onChange={setFilterBrand} />
      </div>

      {filtered.length === 0 ? (
        <div className="surface p-6 sm:p-12 text-center text-sm text-muted-foreground">Nenhum produto encontrado.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((p) => {
            // Preço que vale: promocional quando preenchido, senão o normal.
            const sale = effectivePrice(p.price, p.promoPrice);
            const ampSale = p.ampoulePrice != null ? effectivePrice(p.ampoulePrice, p.ampoulePromoPrice) : 0;
            const profit = productProfit({ ...p, price: sale });
            const ampouleProfit = productAmpouleProfit({ ...p, ampoulePrice: ampSale || p.ampoulePrice });
            const pct = sale > 0 ? Math.max(0, Math.min(100, Math.round((profit / sale) * 100))) : 0;
            const C = 2 * Math.PI * 22;
            return (
              <div
                key={p.id}
                className="group animate-fade-in rounded-[20px] border border-border bg-card p-4 transition hover:border-primary/40"
              >
                <div className="flex gap-4">
                  <div className="h-28 w-24 shrink-0 overflow-hidden rounded-2xl bg-background">
                    <img
                      src={p.image}
                      alt={p.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex flex-wrap gap-1">
                        {p.stock === "preorder" ? (
                          <span className="rounded-lg border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">
                            Encomenda
                          </span>
                        ) : (
                          <span className="rounded-lg border border-success/30 bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">
                            Pronta entrega
                          </span>
                        )}
                        {!p.publicVisible && (
                          <span className="rounded-lg border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                            Oculto
                          </span>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            aria-label="Ações"
                            className="rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(p)}>
                            <Pencil className="mr-2 h-4 w-4" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setToDelete(p)} className="text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" /> Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <button type="button" onClick={() => openEdit(p)} className="mt-1.5 block w-full text-left">
                      <div className="truncate text-base font-bold text-foreground">{p.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {[p.subcategory || p.category, p.brand].filter(Boolean).join(" · ")}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                        <span className="num text-2xl font-bold text-primary">{brl(sale)}</span>
                        {sale < p.price && (
                          <span className="num text-sm text-muted-foreground line-through">{brl(p.price)}</span>
                        )}
                      </div>
                    </button>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <div className="grid flex-1 grid-cols-2 rounded-xl bg-secondary/50 px-3 py-2">
                    <div>
                      <div className="text-[11px] text-muted-foreground">Custo</div>
                      <div className="num text-sm font-semibold text-foreground">{brl(p.costPrice)}</div>
                    </div>
                    <div className="border-l border-border pl-3">
                      <div className="text-[11px] text-muted-foreground">Lucro</div>
                      <div className={`num text-sm font-semibold ${profit >= 0 ? "text-success" : "text-destructive"}`}>
                        {brl(profit)}
                      </div>
                    </div>
                  </div>
                  <div className="relative grid h-14 w-14 shrink-0 place-items-center" title="Margem">
                    <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90">
                      <circle cx="26" cy="26" r="22" fill="none" strokeWidth="4" className="stroke-secondary" />
                      <circle
                        cx="26"
                        cy="26"
                        r="22"
                        fill="none"
                        strokeWidth="4"
                        strokeLinecap="round"
                        className="stroke-success"
                        strokeDasharray={C}
                        strokeDashoffset={C * (1 - pct / 100)}
                      />
                    </svg>
                    <span className="num text-xs font-bold text-foreground">{pct}%</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="flex items-center gap-1.5 rounded-lg bg-secondary/50 px-2.5 py-1.5 text-foreground">
                    <Package className="h-3.5 w-3.5 text-muted-foreground" /> Caixa
                    {p.unitsPerBox ? ` · ${p.unitsPerBox} un` : ""}
                  </span>
                  {p.stockQuantity != null && (
                    <span
                      className={`rounded-lg px-2.5 py-1.5 font-semibold ${p.stockQuantity <= 0 ? "bg-destructive/15 text-destructive" : p.stockQuantity <= 3 ? "bg-warning/15 text-warning" : "bg-secondary/50 text-foreground"}`}
                    >
                      Estoque {p.stockQuantity}
                    </span>
                  )}
                  {p.ampoulePrice != null && (
                    <span className="flex items-center gap-1.5 rounded-lg bg-secondary/50 px-2.5 py-1.5 text-foreground">
                      <Tag className="h-3.5 w-3.5 text-muted-foreground" /> Ampola{" "}
                      <span className="num">{brl(ampSale)}</span>
                      {ampSale < p.ampoulePrice && (
                        <span className="num text-muted-foreground line-through">{brl(p.ampoulePrice)}</span>
                      )}{" "}
                      ·{" "}
                      <span className={`num ${ampouleProfit >= 0 ? "text-success" : "text-destructive"}`}>
                        {brl(ampouleProfit)}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-shell-content grid max-h-[94svh] w-[calc(100vw-1rem)] max-w-5xl grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-border bg-background p-0 shadow-none">
          {/* Faixa azul com foto e nome */}
          <DialogHeader className="brand-gradient relative space-y-0 p-5 text-left text-primary-foreground sm:p-7">
            <DialogTitle className="text-xl font-bold tracking-tight text-primary-foreground sm:text-2xl">
              {editing ? "Editar produto" : "Novo produto"}
            </DialogTitle>
            <p className="mt-1 text-xs text-primary-foreground/80 sm:text-sm">
              Cadastre as informações do produto para adicioná-lo ao seu catálogo.
            </p>
            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
              <PhotoCircle value={form.image} onChange={(v) => setForm({ ...form, image: v })} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label className="text-xs font-semibold text-primary-foreground/90">Nome do produto</Label>
                <Input
                  value={form.name}
                  maxLength={80}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex.: Tirzepatida 15mg"
                  className="h-12 rounded-xl border-primary-foreground/25 bg-primary-foreground/10 text-base font-semibold text-primary-foreground placeholder:text-primary-foreground/50 focus-visible:ring-primary-foreground/40"
                />
                <Input
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="ou cole a URL da imagem"
                  className="h-9 rounded-lg border-primary-foreground/20 bg-primary-foreground/5 text-xs text-primary-foreground placeholder:text-primary-foreground/50"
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
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-muted-foreground">Estoque (caixas)</Label>
                      <Input
                        value={form.stockQuantity}
                        inputMode="numeric"
                        placeholder="0"
                        onChange={(e) => setForm({ ...form, stockQuantity: e.target.value.replace(/[^0-9]/g, "") })}
                        className="h-11 rounded-xl border-border bg-muted/30"
                      />
                    </div>
                  </div>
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
                    className="min-h-[96px] resize-none rounded-xl border-border bg-muted/30 text-sm"
                  />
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

function ProductImage({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const fileToDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return toast.error("Imagem até 4MB");
    onChange(await fileToDataUrl(f));
  };
  return (
    <div className="space-y-1">
      <Label className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
        Imagem do Produto
      </Label>
      <div className="mt-1 flex items-center gap-4">
        <label className="group relative grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed border-border bg-[bg-muted/20] transition-all hover:border-primary/50 hover:bg-accent">
          {value ? (
            <img
              src={value}
              alt=""
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
          ) : (
            <ImagePlus className="h-6 w-6 text-[var(--muted-foreground)] transition-colors group-hover:text-[var(--foreground)]" />
          )}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="ou cole uma URL de imagem direta"
          className="h-10 bg-muted/20 border-border text-foreground focus:bg-muted/30"
        />
      </div>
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
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return toast.error("Imagem até 4MB");
    const url = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = rej;
      r.readAsDataURL(f);
    });
    onChange(url);
  };
  return (
    <label className="group relative grid h-24 w-24 shrink-0 cursor-pointer place-items-center self-center overflow-hidden rounded-full border-2 border-primary-foreground/30 bg-background/80 text-foreground transition-colors hover:border-primary-foreground sm:self-auto">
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
      <input type="file" accept="image/*" className="hidden" onChange={onFile} />
    </label>
  );
}

function ImageField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const fileToDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return toast.error("Imagem até 4MB");
    onChange(await fileToDataUrl(f));
  };
  return (
    <div className="mt-1 flex items-center gap-4">
      <label className="group relative grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/20 transition-all hover:border-primary hover:bg-accent">
        {value ? (
          <img
            src={value}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="flex flex-col items-center gap-1">
            <ImagePlus className="h-5 w-5 text-muted-foreground/60 transition-colors group-hover:text-primary" />
            <span className="text-[8px] font-bold uppercase text-muted-foreground/60">Upload</span>
          </div>
        )}
        <input type="file" accept="image/*" className="hidden" onChange={onFile} />
      </label>
      <div className="flex-1 space-y-1.5">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="ou cole uma URL de imagem direta"
          className="h-11 bg-muted/20 border-border text-foreground focus:border-primary rounded-xl transition-all"
        />
        <p className="text-[10px] text-muted-foreground">Formatos aceitos: JPG, PNG, WEBP. Máx 4MB.</p>
      </div>
    </div>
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
