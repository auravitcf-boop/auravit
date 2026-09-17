import { useMemo, useState, useEffect, useCallback } from "react";
import {
  Check, ChevronDown, ImagePlus, Package, Pencil, Plus, PackagePlus,
  Search, Trash2, X, AlertCircle, LayoutList, FileText, Info,
  Calculator, ArrowRight, CheckCircle2, ShoppingBag, Truck, DollarSign, Tag, Globe, Star
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { cn } from "@/lib/utils";


import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="border-b border-border/40 pb-4">
        <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted-foreground/60">{description}</p>}
      </div>
      <div className="grid gap-5">
        {children}
      </div>
    </div>
  );
}
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { brl } from "@/utils/format";
import { productAmpouleProfit, productProfit, type Product } from "@/types";
import { useCategories, useProducts, useProductMutations, useSubcategories, useBrands } from "@/hooks/useDb";
import { CostAssistant, type CostBreakdown } from "@/components/admin/products/CostAssistant";



const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto").max(80),
  description: z.string().trim().max(400, "Descrição muito longa").optional().transform((v) => v ?? ""),
  category: z.string().trim().min(1, "Selecione uma categoria").max(40),
  subcategory: z.string().trim().max(40).optional().transform((v) => v ?? ""),
  brand: z.string().trim().max(40).optional().transform((v) => v ?? ""),
  price: z.number({ invalid_type_error: "Preço" }).nonnegative(),
  costPrice: z.number({ invalid_type_error: "Custo" }).nonnegative(),
  shippingCost: z.number({ invalid_type_error: "Frete" }).nonnegative(),
  dosesPerUnit: z.number({ invalid_type_error: "Doses/ampola" }).nonnegative(),
  weeksPerDose: z.number({ invalid_type_error: "Semanas/dose" }).nonnegative(),
  image: z.string().trim().min(1, "Envie uma imagem do produto"),
});

type Form = {
  name: string; description: string; category: string; subcategory: string; brand: string;
  price: string; listPrice: string; costPrice: string; shippingCost: string;
  dosesPerUnit: string; weeksPerDose: string;
  image: string; available: boolean;
  featured: boolean; publicVisible: boolean;
  stock: "ready" | "preorder";
  stockQuantity: string;
  hasAmpoule: boolean;
  ampoulePrice: string; ampouleListPrice: string; ampouleCostPrice: string; ampouleShippingCost: string; unitsPerBox: string;
};

const empty: Form = {
  name: "", description: "", category: "", subcategory: "", brand: "",
  price: "", listPrice: "", costPrice: "", shippingCost: "",
  dosesPerUnit: "", weeksPerDose: "",
  image: "", available: true, featured: false, publicVisible: true,
  stock: "ready", stockQuantity: "", hasAmpoule: false,
  ampoulePrice: "", ampouleListPrice: "", ampouleCostPrice: "", ampouleShippingCost: "", unitsPerBox: "6",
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
    () => Array.from(new Set([...storedCats, ...products.map((p) => p.category)].filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [products, storedCats],
  );

  const subcategoryOptionsFor = (cat: string) => {
    const fromStored = storedSubs.filter((s) => s.categoryName === cat).map((s) => s.name);
    const fromProducts = products.filter((p) => p.category === cat && p.subcategory).map((p) => p.subcategory);
    return Array.from(new Set([...fromStored, ...fromProducts])).sort((a, b) => a.localeCompare(b, "pt-BR"));
  };

  const brandOptions = useMemo(
    () => Array.from(new Set([...storedBrands, ...products.map((p) => p.brand).filter(Boolean)])).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [products, storedBrands],
  );

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchQ = !q.trim() ? true
        : `${p.name} ${p.category} ${p.subcategory} ${p.brand} ${p.description}`.toLowerCase().includes(q.toLowerCase());
      const matchCat = !filterCategory || p.category === filterCategory;
      const matchSub = !filterSubcategory || p.subcategory === filterSubcategory;
      const matchBrand = !filterBrand || p.brand === filterBrand;
      return matchQ && matchCat && matchSub && matchBrand;
    });
  }, [products, q, filterCategory, filterSubcategory, filterBrand]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name, description: p.description, category: p.category,
      subcategory: p.subcategory ?? "", brand: p.brand ?? "",
      price: String(p.price), listPrice: p.listPrice != null ? String(p.listPrice) : "",
      costPrice: String(p.costPrice ?? 0), shippingCost: String(p.shippingCost ?? 0),
      dosesPerUnit: p.dosesPerUnit > 0 ? String(p.dosesPerUnit) : "", weeksPerDose: p.weeksPerDose > 0 ? String(p.weeksPerDose) : "",
      image: p.image, available: p.available, featured: p.featured, publicVisible: p.publicVisible,
      stock: p.stock === "preorder" ? "preorder" : "ready",
      stockQuantity: p.stockQuantity != null ? String(p.stockQuantity) : "",
      hasAmpoule: !!p.ampoulePrice,
      ampoulePrice: p.ampoulePrice != null ? String(p.ampoulePrice) : "",
      ampouleListPrice: p.ampouleListPrice != null ? String(p.ampouleListPrice) : "",
      ampouleCostPrice: p.ampouleCostPrice != null ? String(p.ampouleCostPrice) : "",
      ampouleShippingCost: p.ampouleShippingCost != null ? String(p.ampouleShippingCost) : "",
      unitsPerBox: p.unitsPerBox != null ? String(p.unitsPerBox) : "6",
    });
    setOpen(true);
  };

  const setCategory = (v: string) => {
    const isTirz = v.trim().toLowerCase() === "tirzepatida";
    setForm((f) => ({
      ...f, category: v,
      // reset subcategory when category changes
      subcategory: f.category === v ? f.subcategory : "",
      hasAmpoule: f.hasAmpoule || isTirz,
      ...(isTirz ? { dosesPerUnit: "6", weeksPerDose: "1",
        unitsPerBox: f.unitsPerBox && num(f.unitsPerBox) > 0 ? f.unitsPerBox : "4" } : {}),
    }));
  };

  const perUnit = (total: string, units: string) => {
    const t = num(total); const u = num(units);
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
      price: num(form.price), costPrice: num(form.costPrice), shippingCost: num(form.shippingCost),
      dosesPerUnit: num(form.dosesPerUnit), weeksPerDose: num(form.weeksPerDose),
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos obrigatórios");

    const ampouleFields: Partial<Product> = form.hasAmpoule ? {
      ampoulePrice: num(form.ampoulePrice) || 0,
      ampouleListPrice: num(form.ampouleListPrice) || undefined,
      ampouleCostPrice: num(form.ampouleCostPrice) || 0,
      ampouleShippingCost: num(form.ampouleShippingCost) || 0,
      unitsPerBox: num(form.unitsPerBox) || 1,
    } : { ampoulePrice: undefined, ampouleListPrice: undefined, ampouleCostPrice: undefined, ampouleShippingCost: undefined, unitsPerBox: num(form.unitsPerBox) || undefined };

    const rawQty = form.stockQuantity.trim();
    const stockQuantity = rawQty === "" ? null : Math.max(0, Math.floor(num(rawQty)));
    // Enforce preorder when quantity is zero
    const effectiveStock = stockQuantity != null && stockQuantity <= 0 ? "preorder" : form.stock;

    const base: Partial<Product> = {
      ...parsed.data, ...ampouleFields,
      listPrice: num(form.listPrice) || undefined,
      available: form.available, featured: form.featured,
      publicVisible: form.publicVisible, stock: effectiveStock,
      stockQuantity,
    };

    try {
      if (editing) await update.mutateAsync({ id: editing.id, patch: base });
      else await create.mutateAsync(base);
      toast.success(editing ? "Produto atualizado" : "Produto cadastrado");
      setOpen(false);
    } catch (e: any) { toast.error(e?.message ?? "Falha ao salvar"); }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Produto excluído");
    setToDelete(null);
  };

  const previewProfit = productProfit({
    price: num(form.price) || 0, costPrice: num(form.costPrice) || 0, shippingCost: num(form.shippingCost) || 0,
  });
  const margin = num(form.price) > 0 ? (previewProfit / num(form.price)) * 100 : 0;
  const previewAmpouleProfit = form.hasAmpoule ? (num(form.ampoulePrice) || 0) - (num(form.ampouleCostPrice) || 0) - (num(form.ampouleShippingCost) || 0) : 0;
  const ampouleMargin = form.hasAmpoule && num(form.ampoulePrice) > 0 ? (previewAmpouleProfit / num(form.ampoulePrice)) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-6 border-b border-border/40 pb-5 sm:pb-6">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos, categorias, marcas..."
            className="h-10 border-border bg-card text-foreground placeholder:text-muted-foreground/40 focus:ring-2 focus:ring-primary/20 pl-10 text-sm rounded-xl transition-all" />
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-muted/50 border border-border px-3 py-1.5 text-[11px] font-bold text-muted-foreground shadow-inner">{filtered.length} de {products.length}</span>
          <Button onClick={openNew} className="h-10 bg-primary hover:bg-primary/90 text-white font-bold px-6 shadow-lg shadow-primary/20 rounded-xl transition-all border-none">
            <Plus className="mr-2 h-4 w-4" /> Novo produto
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <FilterSelect label="Categoria" value={filterCategory} options={categoryOptions}
          onChange={(v) => { setFilterCategory(v); setFilterSubcategory(""); }} />
        <FilterSelect label="Subcategoria" value={filterSubcategory}
          options={filterCategory ? subcategoryOptionsFor(filterCategory) : Array.from(new Set(storedSubs.map(s => s.name).concat(products.map(p => p.subcategory).filter(Boolean)))).sort((a, b) => a.localeCompare(b, "pt-BR"))}
          onChange={setFilterSubcategory}
          disabled={false} />
        <FilterSelect label="Marca" value={filterBrand} options={brandOptions} onChange={setFilterBrand} />
      </div>

      {filtered.length === 0 ? (
        <div className="surface p-6 sm:p-12 text-center text-sm text-muted-foreground">Nenhum produto encontrado.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const profit = productProfit(p);
            const ampouleProfit = productAmpouleProfit(p);
            return (
              <div key={p.id} className="surface surface-hover overflow-hidden rounded-xl animate-fade-in border border-border bg-card">
                <div className="relative aspect-[4/3] overflow-hidden bg-input">
                  <img src={p.image} alt={p.name} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1">
                    {p.stock === "preorder" ? (
                      <span className="rounded-md bg-input px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-500 border border-amber-500/20">Encomenda</span>
                    ) : (
                      <span className="rounded-md bg-input px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-500 border border-emerald-500/20">Pronta entrega</span>
                    )}
                    {p.stockQuantity != null && (
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                        p.stockQuantity <= 0 ? "bg-red-500/20 text-red-500 border-red-500/30"
                          : p.stockQuantity <= 3 ? "bg-amber-500/20 text-amber-500 border-amber-500/30"
                          : "bg-input text-foreground border-border"}`}>
                        {p.stockQuantity} un
                      </span>
                    )}
                    {!p.publicVisible && (
                      <span className="rounded-md bg-accent/50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-foreground border border-border backdrop-blur-sm">Oculto</span>
                    )}
                  </div>
                </div>
                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-foreground tracking-tight">{p.name}</div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground truncate mt-0.5">
                        {p.category}{p.subcategory ? ` › ${p.subcategory}` : ""}{p.brand ? ` · ${p.brand}` : ""}

                      </div>
                    </div>
                    <span className="num text-sm font-bold text-primary">{brl(p.price)}</span>
                  </div>

                  <dl className="rounded-xl bg-muted/30 border border-border grid grid-cols-2 gap-x-4 gap-y-1.5 p-4 text-[11px] shadow-inner">
                    <div className="col-span-2 mb-1 text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground flex items-center justify-between">
                      <span>Caixa{p.unitsPerBox ? ` · ${p.unitsPerBox} un` : ""}</span>
                      <Package className="h-3 w-3" />
                    </div>
                    <div className="flex justify-between items-center"><dt className="text-muted-foreground">Custo</dt><dd className="num text-foreground">{brl(p.costPrice)}</dd></div>
                    <div className="flex justify-between items-center"><dt className="text-muted-foreground">Venda</dt><dd className="num text-foreground">{brl(p.price)}</dd></div>
                    <div className="col-span-2 flex justify-between items-center pt-1 border-t border-border/20">

                      <dt className="text-muted-foreground font-bold uppercase text-[9px]">Lucro</dt>
                      <dd className={`num font-bold ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>{brl(profit)}</dd>
                    </div>

                    {p.ampoulePrice != null && (
                      <>
                        <div className="col-span-2 mt-3 pt-3 border-t border-border text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground flex items-center justify-between">
                          <span>Ampola</span>
                          <Tag className="h-3 w-3" />
                        </div>
                        <div className="flex justify-between items-center"><dt className="text-muted-foreground">Custo</dt><dd className="num text-foreground">{brl(p.ampouleCostPrice ?? 0)}</dd></div>
                        <div className="flex justify-between items-center"><dt className="text-muted-foreground">Venda</dt><dd className="num text-foreground">{brl(p.ampoulePrice)}</dd></div>
                        <div className="col-span-2 flex justify-between items-center pt-1 border-t border-border/20">
                          <dt className="text-muted-foreground font-bold uppercase text-[9px]">Lucro</dt>
                          <dd className={`num font-bold ${ampouleProfit >= 0 ? "text-emerald-400" : "text-red-400"}`}>{brl(ampouleProfit)}</dd>
                        </div>
                      </>
                    )}
                  </dl>

                  <div className="flex items-center justify-between border-t border-border pt-4">
                    <span className="num text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                      {p.dosesPerUnit > 0 && <>{p.dosesPerUnit} dose{p.dosesPerUnit > 1 ? "s" : ""}/amp</>}
                      {p.dosesPerUnit > 0 && p.weeksPerDose > 0 && " · "}
                      {p.weeksPerDose > 0 && <>{p.weeksPerDose} sem/d</>}
                      {p.dosesPerUnit <= 0 && p.weeksPerDose <= 0 && "—"}
                    </span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(p)} aria-label="Editar"
                        className="rounded-lg p-2 text-muted-foreground transition-all hover:bg-accent hover:text-foreground border border-transparent hover:border-border">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setToDelete(p)} aria-label="Excluir"
                        className="rounded-lg p-2 text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive border border-transparent hover:border-destructive/20">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-shell-content grid max-h-[92svh] max-w-4xl grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden border border-border bg-card p-0 shadow-2xl rounded-2xl">
          <DialogHeader className="border-b border-border/40 bg-card/50 backdrop-blur-xl p-5 sm:p-8">
            <div className="flex items-center justify-between">
              <DialogTitle className="flex items-center gap-4 text-2xl font-bold tracking-tight text-foreground">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20 text-primary shadow-sm">
                  <PackagePlus className="h-6 w-6" />
                </div>
                {editing ? "Editar Produto" : "Novo Produto"}
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="min-h-0 overflow-y-auto px-6 py-8 sm:px-10 sm:py-10 space-y-12 custom-scrollbar">
            {/* INFORMAÇÕES BÁSICAS */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-border/40 pb-4">
                <LayoutList className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Informações Básicas</h3>
              </div>
              
              <div className="grid gap-5 sm:gap-8 md:grid-cols-2">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Nome do Produto</Label>
                    <Input 
                      value={form.name} 
                      onChange={(e) => setForm({ ...form, name: e.target.value })} 
                      placeholder="Ex: Tirzepatida" 
                      className="h-12 bg-card border-border/60 text-sm font-bold rounded-xl focus:ring-2 focus:ring-primary/20 transition-all shadow-sm" 
                    />
                  </div>
                  
                  <div className="grid gap-4 sm:gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Categoria</Label>
                      <CategoryPicker value={form.category} options={categoryOptions} onChange={setCategory} placeholder="Selecione..." />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Marca</Label>
                      <CategoryPicker value={form.brand} options={brandOptions} onChange={(v) => setForm((f) => ({ ...f, brand: v }))} placeholder="Selecione..." />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Dosagem / Apresentação</Label>
                    <CategoryPicker value={form.subcategory} options={subcategoryOptionsFor(form.category)} onChange={(v) => setForm({ ...form, subcategory: v })} placeholder="Ex: 5 mg" />
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Imagem em Destaque</Label>
                    <ImageField value={form.image} onChange={(v) => setForm({ ...form, image: v })} />
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Descrição Detalhada</Label>
                    <Textarea 
                      value={form.description} 
                      onChange={(e) => setForm({ ...form, description: e.target.value })} 
                      placeholder="Descreva as características principais..." 
                      className="min-h-[120px] bg-card border-border/60 text-sm font-bold rounded-xl resize-none leading-relaxed transition-all focus:ring-2 focus:ring-primary/20 shadow-sm" 
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* COMERCIAL & PREÇOS */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-border/40 pb-4">
                <DollarSign className="h-4 w-4 text-emerald-500" />
                <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Comercial & Preços</h3>
              </div>
              
              <div className="bg-muted/5 border border-border/40 rounded-2xl p-5 sm:p-8 shadow-inner space-y-8">
                <div className="space-y-6">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-primary" />
                    <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Venda por Caixa (Padrão)</h4>
                  </div>
                  <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
                    <MoneyField label="Custo da Caixa (R$)" value={form.costPrice} onChange={(v) => updateBoxCost({ costPrice: v })} />
                    <MoneyField label="Preço de Venda (R$)" value={form.price} onChange={(v) => setForm({ ...form, price: v })} />
                  </div>
                </div>
                
                <div className="group relative overflow-hidden rounded-xl border border-border/40 bg-card p-5 flex items-center justify-between transition-all hover:border-primary/20">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "h-10 w-10 rounded-xl flex items-center justify-center transition-all",
                      form.hasAmpoule ? "bg-emerald-500/10 text-emerald-500" : "bg-muted/30 text-muted-foreground/40"
                    )}>
                      <Tag className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-sm font-bold text-foreground block">Venda por Ampola</span>
                      <p className="text-[10px] font-medium text-muted-foreground/60">Habilitar venda fracionada do produto</p>
                    </div>
                  </div>
                  <Switch checked={form.hasAmpoule} onCheckedChange={(v) => setForm({ ...form, hasAmpoule: v })} />
                </div>

                {form.hasAmpoule && (
                  <div className="animate-in fade-in slide-in-from-top-4 duration-500 space-y-6 pt-4 border-t border-border/20">
                    <div className="flex items-center gap-2">
                      <LayoutList className="h-4 w-4 text-emerald-400" />
                      <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Venda Fracionada</h4>
                    </div>
                    <div className="grid gap-4 sm:gap-6 sm:grid-cols-2">
                      <MoneyField label="Custo da Ampola (R$)" value={form.ampouleCostPrice} onChange={(v) => setForm({ ...form, ampouleCostPrice: v })} />
                      <MoneyField label="Preço da Ampola (R$)" value={form.ampoulePrice} onChange={(v) => setForm({ ...form, ampoulePrice: v })} />
                    </div>
                  </div>
                )}
                
                <div className="pt-4 border-t border-border/20">
                  <CostAssistant
                    productId={editing?.id}
                    hasBox={form.hasAmpoule}
                    unitsPerBox={form.unitsPerBox}
                    onApply={(b: CostBreakdown) => setForm((f) => ({
                      ...f,
                      costPrice: b.costPerBox > 0 ? String(b.costPerBox).replace(".", ",") : f.costPrice,
                      shippingCost: b.shipPerBox > 0 ? String(b.shipPerBox).replace(".", ",") : f.shippingCost,
                      ampouleCostPrice: f.hasAmpoule && b.costPerAmpoule > 0 ? String(b.costPerAmpoule).replace(".", ",") : f.ampouleCostPrice,
                      ampouleShippingCost: f.hasAmpoule && b.shipPerAmpoule > 0 ? String(b.shipPerAmpoule).replace(".", ",") : f.ampouleShippingCost,
                    }))}
                  />
                </div>
              </div>
            </div>

            {/* LOGÍSTICA & ESTOQUE */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-border/40 pb-4">
                <Truck className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Logística & Estoque</h3>
              </div>
              
              <div className="bg-muted/5 border border-border/40 rounded-2xl p-5 sm:p-8 shadow-inner space-y-8">
                <div className="grid gap-5 sm:gap-8 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Tipo de Disponibilidade</Label>
                    <Select value={form.stock} onValueChange={(v) => setForm({ ...form, stock: v as "ready" | "preorder" })}>
                      <SelectTrigger className="h-12 bg-card border-border/60 text-sm font-bold rounded-xl focus:ring-2 focus:ring-primary/20 transition-all">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border rounded-xl">
                        <SelectItem value="ready" className="rounded-lg text-[11px] font-medium focus:bg-accent transition-colors">Pronta Entrega</SelectItem>
                        <SelectItem value="preorder" className="rounded-lg text-[11px] font-medium focus:bg-accent transition-colors">Sob Encomenda</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Quantidade por Caixa</Label>
                    <div className="relative group">
                      <Input
                        value={form.unitsPerBox}
                        onChange={(e) => updateBoxCost({ unitsPerBox: e.target.value.replace(/[^0-9]/g, "") })}
                        inputMode="numeric"
                        placeholder="Ex: 4"
                        className="h-12 bg-card border-border/60 pl-10 text-sm font-bold rounded-xl focus:ring-2 focus:ring-primary/20 transition-all shadow-inner"
                      />
                      <Package className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/40" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Estoque Atual (Caixas)</Label>
                    <div className="relative group">
                      <Input 
                        value={form.stockQuantity} 
                        onChange={(e) => setForm({ ...form, stockQuantity: e.target.value.replace(/[^0-9]/g, "") })} 
                        inputMode="numeric" 
                        placeholder="0" 
                        className="h-12 bg-card border-border/60 pl-10 text-sm font-bold rounded-xl focus:ring-2 focus:ring-primary/20 transition-all shadow-inner" 
                      />
                      <Package className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/40" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <ToggleRow label="Visível na Loja" checked={form.publicVisible} onChange={(v) => setForm({ ...form, publicVisible: v })} icon={<Globe className="h-4 w-4" />} />
                  <ToggleRow label="Destaque Home" checked={form.featured} onChange={(v) => setForm({ ...form, featured: v })} icon={<Star className="h-4 w-4" />} />
                  <ToggleRow label="Produto Ativo" checked={form.available} onChange={(v) => setForm({ ...form, available: v })} icon={<CheckCircle2 className="h-4 w-4" />} />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="shrink-0 border-t border-border/40 p-5 sm:p-8 flex flex-wrap justify-between items-center gap-4 sm:gap-6 bg-card/95 backdrop-blur-xl">
            <Button 
              variant="ghost" 
              onClick={() => setOpen(false)} 
              className="h-11 px-8 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:bg-muted/50 rounded-xl transition-all"
            >
              Descartar
            </Button>
            <Button 
              type="button"
              onClick={() => void save()}
              disabled={create.isPending || update.isPending}
              className="h-11 px-12 bg-primary hover:bg-primary/90 text-white font-bold text-[10px] uppercase tracking-[0.2em] rounded-xl shadow-xl shadow-primary/20 transition-all active:scale-95 border-none"
            >
              {create.isPending || update.isPending ? (
                <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
              ) : (
                <Check className="mr-2 h-4 w-4" />
              )}
              {create.isPending || update.isPending
                ? "Salvando..."
                : editing ? "Salvar Alterações" : "Finalizar Cadastro"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação não pode ser desfeita e removerá o produto do catálogo.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-md bg-accent border-border text-muted-foreground hover:bg-accent/80 hover:text-foreground">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90 rounded-md text-white font-bold border-none">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProductImage({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const fileToDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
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
      <Label className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">Imagem do Produto</Label>
      <div className="mt-1 flex items-center gap-4">
        <label className="group relative grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed border-border bg-[bg-muted/20] transition-all hover:border-primary/50 hover:bg-accent">
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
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

function CategoryPicker({ value, options, onChange, placeholder = "Escolha ou digite..." }: { value: string; options: string[]; onChange: (v: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const filtered = options.filter((o) => o.toLowerCase().includes(term.toLowerCase()));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button"
          className="flex h-11 w-full items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2 text-sm transition-all hover:bg-accent focus:border-primary focus:outline-none shadow-sm">
          <span className={value ? "text-foreground font-medium" : "text-muted-foreground"}>{value || placeholder}</span>
          <ChevronDown className="h-4 w-4 text-[var(--muted-foreground)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 border-border bg-popover p-2 rounded-xl shadow-2xl animate-in fade-in zoom-in-95 duration-100">
        <Input 
          placeholder="Buscar ou criar..." 
          value={term} 
          onChange={(e) => setTerm(e.target.value)} 
          className="h-10 border-border bg-muted/20 text-sm text-foreground focus:border-primary rounded-xl" 
        />


        <ul className="mt-2 max-h-56 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
          {filtered.map((o) => (
            <li key={o}>
              <button type="button" onClick={() => { onChange(o); setOpen(false); }}
                className={`w-full rounded-lg px-3 py-2.5 text-left text-sm transition-all hover:bg-accent ${value === o ? "bg-primary font-bold text-white shadow-md shadow-primary/20" : "text-muted-foreground"}`}>
                {o}
              </button>
            </li>
          ))}
          {term.trim() && !filtered.some((o) => o.toLowerCase() === term.toLowerCase()) && (
            <li>
              <button type="button" onClick={() => { onChange(term.trim()); setOpen(false); }}
                className="w-full rounded-lg bg-primary px-3 py-2.5 text-left text-sm font-bold text-white hover:bg-primary/90 shadow-lg shadow-primary/20 border-none">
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
        <span className="grid h-6 w-6 place-items-center rounded-sm bg-card text-[10px] font-bold text-foreground border border-border">{index}</span>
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

function ToggleRow({ label, checked, onChange, icon }: { label: string; checked: boolean; onChange: (v: boolean) => void; icon?: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-4 py-3.5 text-sm cursor-pointer transition-all hover:bg-accent group">
      <div className="flex items-center gap-2.5">
        {icon && <div className="text-[var(--muted-foreground)] group-hover:text-primary transition-colors">{icon}</div>}
        <span className="text-xs font-bold text-[var(--foreground)]">{label}</span>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}


function ImageField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const fileToDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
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
          <img src={value} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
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



function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full appearance-none rounded-lg border border-border bg-muted/20 pl-3 pr-8 text-sm text-foreground focus:bg-muted/30 focus:outline-none focus:ring-1 focus:ring-primary/20"
      >
        <option value="" className="bg-popover">Todas as {label.toLowerCase()}</option>
        {options.map((o) => (
          <option key={o} value={o} className="bg-popover">{o}</option>

        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
    </div>
  );
}
