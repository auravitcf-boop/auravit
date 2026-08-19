import { useMemo, useState } from "react";
import {
  Check, ChevronDown, ImagePlus, Package, Pencil, PackagePlus,
  Search, Trash2, X,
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

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#f1f3f5]">{title}</h3>
        {description && <p className="mt-1 text-xs text-[#8b9198]">{description}</p>}
        <div className="mt-4 h-px bg-white/10" />
      </div>
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
}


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
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Verifique");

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
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos, categorias, marcas..."
            className="h-9 border-white/10 bg-white/5 text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10 pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{filtered.length} de {products.length}</span>
          <Button onClick={openNew} className="h-9 bg-white/10 hover:bg-white/15 text-white border border-white/10 shadow-lg">
            <PackagePlus className="mr-1.5 h-4 w-4" /> Novo produto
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
        <div className="surface p-12 text-center text-sm text-muted-foreground">Nenhum produto encontrado.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const profit = productProfit(p);
            const ampouleProfit = productAmpouleProfit(p);
            return (
              <div key={p.id} className="surface surface-hover overflow-hidden animate-fade-in">
                <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                  <img src={p.image} alt={p.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1">
                    {p.stock === "preorder" ? (
                      <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 ">Encomenda</span>
                    ) : (
                      <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-leaf ">Pronta entrega</span>
                    )}
                    {p.stockQuantity != null && (
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider  ${
                        p.stockQuantity <= 0 ? "bg-red-500/90 text-white"
                          : p.stockQuantity <= 3 ? "bg-amber-500/90 text-white"
                          : "bg-white/95 text-foreground"}`}>
                        {p.stockQuantity} un
                      </span>
                    )}
                    {!p.publicVisible && (
                      <span className="rounded-md bg-foreground/85 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white ">Oculto</span>
                    )}
                  </div>
                </div>
                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                      <div className="text-[11px] uppercase tracking-wider text-muted-foreground truncate">
                        {p.category}{p.subcategory ? ` › ${p.subcategory}` : ""}{p.brand ? ` · ${p.brand}` : ""}
                      </div>
                    </div>
                    <span className="num text-sm font-semibold text-foreground">{brl(p.price)}</span>
                  </div>

                  <dl className="surface-muted grid grid-cols-2 gap-x-3 gap-y-1 p-3 text-[11px]">
                    <div className="col-span-2 mb-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Caixa{p.unitsPerBox ? ` · ${p.unitsPerBox} un` : ""}</div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Custo</dt><dd className="num">{brl(p.costPrice)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Frete</dt><dd className="num">{brl(p.shippingCost)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Venda</dt><dd className="num">{brl(p.price)}</dd></div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Lucro</dt>
                      <dd className={`num font-semibold ${profit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(profit)}</dd>
                    </div>
                    {p.ampoulePrice != null && (
                      <>
                        <div className="col-span-2 mt-2 border-t border-border/50 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Ampola (fracionada)</div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Custo</dt><dd className="num">{brl(p.ampouleCostPrice ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Frete</dt><dd className="num">{brl(p.ampouleShippingCost ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Venda</dt><dd className="num">{brl(p.ampoulePrice)}</dd></div>
                        <div className="flex justify-between">
                          <dt className="text-muted-foreground">Lucro</dt>
                          <dd className={`num font-semibold ${ampouleProfit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(ampouleProfit)}</dd>
                        </div>
                      </>
                    )}
                  </dl>

                  <div className="flex items-center justify-between border-t border-border/50 pt-3">
                    <span className="num text-[11px] text-muted-foreground">
                      {p.dosesPerUnit > 0 && <>{p.dosesPerUnit} dose{p.dosesPerUnit > 1 ? "s" : ""}/ampola</>}
                      {p.dosesPerUnit > 0 && p.weeksPerDose > 0 && " · "}
                      {p.weeksPerDose > 0 && <>{p.weeksPerDose} sem/dose</>}
                      {p.dosesPerUnit <= 0 && p.weeksPerDose <= 0 && "—"}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button onClick={() => openEdit(p)} aria-label="Editar"
                        className="rounded-lg p-1.5 text-[#8b9198] transition hover:bg-white/10 hover:text-[#f1f3f5]">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setToDelete(p)} aria-label="Excluir"
                        className="rounded-lg p-1.5 text-[#8b9198] transition hover:bg-red-400/10 hover:text-red-400">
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
        <DialogContent className="bg-[#1B1E22] border border-white/5 rounded-lg shadow-2xl sm:max-w-4xl p-0 overflow-hidden max-h-[92vh] flex flex-col">
          <DialogHeader className="px-6 py-5 border-b border-white/5 bg-[#1B1E22] shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="font-display text-xl">{editing ? "Editar produto" : "Novo produto"}</DialogTitle>
                <p className="mt-1 text-xs text-[#8b9198]">Configure os dados, estoque e custos fracionados</p>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto bg-[#15171A] px-6 py-8">
            <div className="mx-auto max-w-3xl space-y-12">
              <Section title="Informações Básicas">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Nome do Produto</Label>
                      <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex: Tirzepatida" className="h-11 border-white/10 bg-white/5 text-[#f1f3f5]" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Categoria</Label>
                        <CategoryPicker value={form.category} options={categoryOptions} onChange={setCategory} placeholder="Selecione..." />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Marca</Label>
                        <CategoryPicker value={form.brand} options={brandOptions} onChange={(v) => setForm((f) => ({ ...f, brand: v }))} placeholder="Selecione..." />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Subcategoria</Label>
                      <CategoryPicker value={form.subcategory} options={subcategoryOptionsFor(form.category)} onChange={(v) => setForm({ ...form, subcategory: v })} placeholder="Ex: 5 mg" />
                    </div>
                    <ImageField value={form.image} onChange={(v) => setForm({ ...form, image: v })} />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Descrição</Label>
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Breve descrição do produto..." className="min-h-[100px] border-white/10 bg-white/5 text-[#f1f3f5]" />
                  </div>
                </div>
              </Section>

              <Section title="Comercial & Preços">
                <div className="space-y-6">
                  <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5 space-y-6">
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#f1f3f5] mb-4 opacity-50">Venda por Caixa (Padrão)</h4>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <MoneyField label="Custo da Caixa" value={form.costPrice} onChange={(v) => updateBoxCost({ costPrice: v })} />
                        <MoneyField label="Preço de Venda" value={form.price} onChange={(v) => setForm({ ...form, price: v })} />
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3 py-2 border-t border-white/5 pt-4">
                      <Switch checked={form.hasAmpoule} onCheckedChange={(v) => setForm({ ...form, hasAmpoule: v })} />
                      <span className="text-sm font-medium text-[#f1f3f5]">Vender por Ampola também?</span>
                    </div>

                    {form.hasAmpoule && (
                      <div className="animate-in fade-in slide-in-from-top-2 pt-4 space-y-4">
                        <div className="flex items-center gap-2">
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#f1f3f5] opacity-50">Venda Fracionada</h4>
                          <div className="h-px flex-1 bg-white/5" />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <MoneyField label="Custo da Ampola" value={form.ampouleCostPrice} onChange={(v) => setForm({ ...form, ampouleCostPrice: v })} />
                          <MoneyField label="Preço da Ampola" value={form.ampoulePrice} onChange={(v) => setForm({ ...form, ampoulePrice: v })} />
                        </div>
                      </div>
                    )}
                  </div>
                  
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
              </Section>

              <Section title="Logística & Estoque">
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Disponibilidade</Label>
                      <Select value={form.stock} onValueChange={(v) => setForm({ ...form, stock: v as "ready" | "preorder" })}>
                        <SelectTrigger className="h-11 border-white/10 bg-[#1B1E22] text-[#f1f3f5]"><SelectValue /></SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#1B1E22]  rounded-lg p-1 shadow-2xl">
                          <SelectItem value="ready" className="text-xs focus:bg-white/10 focus:text-white rounded-lg">Pronta Entrega</SelectItem>
                          <SelectItem value="preorder" className="text-xs focus:bg-white/10 focus:text-white rounded-lg">Sob Encomenda</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Qtd. Estoque (Caixas)</Label>
                      <Input value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value.replace(/[^0-9]/g, "") })} inputMode="numeric" placeholder="0" className="h-11 border-white/10 bg-[#1B1E22] text-[#f1f3f5] focus:ring-1 focus:ring-[#1683f7]" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <ToggleRow label="Visível na Loja" checked={form.publicVisible} onChange={(v) => setForm({ ...form, publicVisible: v })} />
                    <ToggleRow label="Destaque" checked={form.featured} onChange={(v) => setForm({ ...form, featured: v })} />
                    <ToggleRow label="Produto Ativo" checked={form.available} onChange={(v) => setForm({ ...form, available: v })} />
                  </div>
                </div>
              </Section>
            </div>
          </div>

          <DialogFooter className="px-6 py-5 border-t border-white/5 bg-[#1B1E22] shrink-0">
            <div className="flex w-full items-center justify-between">
              <Button variant="ghost" onClick={() => setOpen(false)} className="text-[#8b9198] hover:bg-white/5 hover:text-[#f1f3f5] rounded-lg">Cancelar</Button>
              <Button onClick={save} className="h-11 min-w-[180px] rounded-lg bg-[#3B82F6] font-bold text-white shadow-lg border border-white/5 hover:bg-[#3B82F6]/90 transition-all">
                <Check className="mr-2 h-4 w-4" />
                {editing ? "Salvar alterações" : "Cadastrar produto"}
              </Button>
            </div>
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
            <AlertDialogCancel className="rounded-lg">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-500 hover:bg-red-600 rounded-lg">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProductImage({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return toast.error("Imagem até 4MB");
    onChange(await fileToDataUrl(f));
  };
  return (
    <div className="space-y-1">
      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Imagem do Produto</Label>
      <div className="mt-1 flex items-center gap-4">
        <label className="group relative grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-white/20 bg-white/5 transition-all hover:border-white/50 hover:bg-white/10">
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
          ) : (
            <ImagePlus className="h-6 w-6 text-[#8b9198] transition-colors group-hover:text-white" />
          )}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        <Input 
          value={value} 
          onChange={(e) => onChange(e.target.value)}
          placeholder="ou cole uma URL de imagem direta" 
          className="h-11 border-white/10 bg-white/5 text-[#f1f3f5] focus:bg-white/10" 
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
          className="flex h-11 w-full items-center justify-between rounded-lg border border-white/10 bg-[#1B1E22] px-3 py-2 text-sm transition-colors hover:bg-white/10 focus:outline-none focus:ring-1 focus:ring-white/20">

          <span className={value ? "text-[#f1f3f5]" : "text-[#8b9198]"}>{value || placeholder}</span>
          <ChevronDown className="h-4 w-4 text-[#8b9198]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 border-white/5 bg-[#1B1E22] p-2 rounded-lg shadow-2xl">
        <Input 
          placeholder="Buscar ou criar..." 
          value={term} 
          onChange={(e) => setTerm(e.target.value)} 
          className="h-9 border-white/10 bg-[#15171A] text-xs text-[#f1f3f5] focus:ring-1 focus:ring-white/20" 
        />

                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Categoria</Label>
                      <CategoryPicker value={form.category} options={categoryOptions} onChange={setCategory} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Marca</Label>
                      <CategoryPicker value={form.brand} options={brandOptions} onChange={(v) => setForm((f) => ({ ...f, brand: v }))} />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Descrição</Label>
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Descrição curta do produto..." className="border-white/10 bg-[#1B1E22] text-[#f1f3f5] focus:ring-1 focus:ring-white/20" />
                  </div>

                  <ImageField value={form.image} onChange={(v) => setForm({ ...form, image: v })} />
                </div>
              </FormSection>

              {/* BLOCO 2: COMERCIAL */}
              <FormSection index="02" title="Comercial & Preços">
                <div className="space-y-6">
                  <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5 space-y-6">
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#f1f3f5] mb-4 opacity-50">Venda por Caixa (Padrão)</h4>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <MoneyField label="Custo da Caixa" value={form.costPrice} onChange={(v) => updateBoxCost({ costPrice: v })} />
                        <MoneyField label="Preço de Venda" value={form.price} onChange={(v) => setForm({ ...form, price: v })} />
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3 py-2 border-t border-white/5 pt-4">
                      <Switch checked={form.hasAmpoule} onCheckedChange={(v) => setForm({ ...form, hasAmpoule: v })} />
                      <span className="text-sm font-medium text-[#f1f3f5]">Vender por Ampola também?</span>
                    </div>

                    {form.hasAmpoule && (
                      <div className="animate-in fade-in slide-in-from-top-2 pt-4 space-y-4">
                        <div className="flex items-center gap-2">
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#f1f3f5] opacity-50">Venda Fracionada</h4>
                          <div className="h-px flex-1 bg-white/5" />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <MoneyField label="Custo da Ampola" value={form.ampouleCostPrice} onChange={(v) => setForm({ ...form, ampouleCostPrice: v })} />
                          <MoneyField label="Preço da Ampola" value={form.ampoulePrice} onChange={(v) => setForm({ ...form, ampoulePrice: v })} />
                        </div>
                      </div>
                    )}
                  </div>
                  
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
              </FormSection>

              {/* BLOCO 3: ESTOQUE */}
              <FormSection index="03" title="Logística & Estoque">
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Disponibilidade</Label>
                      <Select value={form.stock} onValueChange={(v) => setForm({ ...form, stock: v as "ready" | "preorder" })}>
                        <SelectTrigger className="h-11 border-white/10 bg-[#1B1E22] text-[#f1f3f5]"><SelectValue /></SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#1B1E22]  rounded-lg p-1 shadow-2xl">
                          <SelectItem value="ready" className="text-xs focus:bg-white/10 focus:text-white rounded-lg">Pronta Entrega</SelectItem>
                          <SelectItem value="preorder" className="text-xs focus:bg-white/10 focus:text-white rounded-lg">Sob Encomenda</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Qtd. Estoque (Caixas)</Label>
                      <Input value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value.replace(/[^0-9]/g, "") })} inputMode="numeric" placeholder="0" className="h-11 border-white/10 bg-[#1B1E22] text-[#f1f3f5] focus:ring-1 focus:ring-[#1683f7]" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <ToggleRow label="Visível na Loja" checked={form.publicVisible} onChange={(v) => setForm({ ...form, publicVisible: v })} />
                    <ToggleRow label="Destaque" checked={form.featured} onChange={(v) => setForm({ ...form, featured: v })} />
                    <ToggleRow label="Produto Ativo" checked={form.available} onChange={(v) => setForm({ ...form, available: v })} />
                  </div>
                </div>
              </FormSection>
            </div>

            <DialogFooter className="sticky bottom-0 z-10 border-t border-white/10 bg-[#1B1E22] px-6 py-5">
              <div className="flex w-full items-center justify-between">
                <Button variant="ghost" onClick={() => setOpen(false)} className="text-[#8b9198] hover:bg-white/5 hover:text-[#f1f3f5]">Cancelar</Button>
                <Button onClick={save} className="h-11 min-w-[180px] rounded-lg bg-white/10 font-bold text-white shadow-lg border border-white/10 hover:bg-white/15 transition-all">
                  {editing ? <><Pencil className="mr-2 h-4 w-4" /> Salvar alterações</> : <><Check className="mr-2 h-4 w-4" /> Cadastrar produto</>}
                </Button>
              </div>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>


      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>Ação permanente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function FormSection({ index, title, children }: { index: string; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
      <header className="mb-4 flex items-center gap-2">
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/10 text-[10px] font-bold text-white">{index}</span>
        <h3 className="text-xs font-bold uppercase tracking-widest text-[#f1f3f5] opacity-50">{title}</h3>
      </header>
      {children}
    </section>
  );
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">{label}</Label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#8b9198]">R$</span>
        <Input 
          value={value} 
          onChange={(e) => onChange(e.target.value.replace(/[^0-9,.]/g, ""))}
          inputMode="decimal" 
          placeholder="0,00" 
          className="h-11 pl-9 border-white/10 bg-white/5 text-[#f1f3f5] focus:bg-white/10" 
        />
      </div>
    </div>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm cursor-pointer transition-colors hover:bg-white/10">
      <span className="font-medium text-[#f1f3f5]">{label}</span>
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
    <div className="space-y-1">
      <Label className="text-[10px] font-bold uppercase tracking-wider text-[#8b9198]">Imagem do Produto</Label>
      <div className="mt-1 flex items-center gap-4">
        <label className="group relative grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-white/20 bg-white/5 transition-all hover:border-white/50 hover:bg-white/10">
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
          ) : (
            <ImagePlus className="h-6 w-6 text-[#8b9198] transition-colors group-hover:text-white" />
          )}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        <Input 
          value={value} 
          onChange={(e) => onChange(e.target.value)}
          placeholder="ou cole uma URL de imagem direta" 
          className="h-11 border-white/10 bg-white/5 text-[#f1f3f5] focus:bg-white/10" 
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
          className="flex h-11 w-full items-center justify-between rounded-lg border border-white/10 bg-[#1B1E22] px-3 py-2 text-sm transition-colors hover:bg-white/10 focus:outline-none focus:ring-1 focus:ring-white/20">

          <span className={value ? "text-[#f1f3f5]" : "text-[#8b9198]"}>{value || placeholder}</span>
          <ChevronDown className="h-4 w-4 text-[#8b9198]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 border-white/10 bg-[#1B1E22] p-2 rounded-lg shadow-2xl">
        <Input 
          placeholder="Buscar ou criar..." 
          value={term} 
          onChange={(e) => setTerm(e.target.value)} 
          className="h-9 border-white/10 bg-[#15171A] text-xs text-[#f1f3f5] focus:ring-1 focus:ring-white/20" 
        />

        <ul className="mt-2 max-h-56 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
          {filtered.map((o) => (
            <li key={o}>
              <button type="button" onClick={() => { onChange(o); setOpen(false); }}
                className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors hover:bg-white/10 ${value === o ? "bg-white/10 font-bold text-white" : "text-[#8b9198]"}`}>
                {o}
              </button>
            </li>
          ))}
          {term.trim() && !filtered.some((o) => o.toLowerCase() === term.toLowerCase()) && (
            <li>
              <button type="button" onClick={() => { onChange(term.trim()); setOpen(false); }}
                className="w-full rounded-lg bg-white/10 px-3 py-2 text-left text-xs font-bold text-white hover:bg-white/20">
                Criar "{term.trim()}"
              </button>
            </li>
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}


function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full appearance-none rounded-lg border border-white/10 bg-[#1B1E22] pl-3 pr-8 text-sm text-[#f1f3f5] focus:bg-white/10 focus:outline-none focus:ring-1 focus:ring-white/20"
      >
        <option value="" className="bg-[#15171A]">Todas as {label.toLowerCase()}</option>
        {options.map((o) => (
          <option key={o} value={o} className="bg-[#15171A]">{o}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9198]" />
    </div>
  );
}
