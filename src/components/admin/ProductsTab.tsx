import { useMemo, useState } from "react";
import {
  Check, ChevronDown, ImagePlus, Package, Pencil, PackagePlus,
  Search, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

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
            className="h-9 border-border/60 bg-white pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{filtered.length} de {products.length}</span>
          <Button onClick={openNew} className="h-9 gradient-brand text-primary-foreground shadow-elegant">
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
                      <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 backdrop-blur">Encomenda</span>
                    ) : (
                      <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-leaf backdrop-blur">Pronta entrega</span>
                    )}
                    {p.stockQuantity != null && (
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur ${
                        p.stockQuantity <= 0 ? "bg-red-500/90 text-white"
                          : p.stockQuantity <= 3 ? "bg-amber-500/90 text-white"
                          : "bg-white/95 text-foreground"}`}>
                        {p.stockQuantity} un
                      </span>
                    )}
                    {!p.publicVisible && (
                      <span className="rounded-md bg-foreground/85 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white backdrop-blur">Oculto</span>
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
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-primary">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setToDelete(p)} aria-label="Excluir"
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-red-50 hover:text-destructive">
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
        <DialogContent className="glass-strong max-h-[92vh] overflow-hidden p-0 sm:max-w-3xl">
          <div className="flex max-h-[92vh] flex-col">
            <DialogHeader className="border-b border-border/60 bg-gradient-to-b from-white/70 to-white/30 px-6 pb-5 pt-6">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-2xl gradient-brand text-primary-foreground shadow-elegant">
                  <Package className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="font-display text-2xl leading-tight">
                    {editing ? "Editar produto" : "Novo produto"}
                  </DialogTitle>
                  <p className="text-xs text-muted-foreground">Preencha as informações abaixo.</p>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <FormSection index="01" title="Informações do produto">
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nome</Label>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Ex.: Tirzepatida 15 mg" className="mt-1 h-11 bg-white/70" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Categoria</Label>
                      <CategoryPicker value={form.category} options={categoryOptions} onChange={setCategory} />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Subcategoria <span className="text-muted-foreground/70 normal-case tracking-normal">(opcional)</span></Label>
                      <CategoryPicker
                        value={form.subcategory}
                        options={form.category ? subcategoryOptionsFor(form.category) : []}
                        onChange={(v) => setForm((f) => ({ ...f, subcategory: v }))}
                        placeholder={form.category ? "Escolha..." : "Selecione a categoria primeiro"}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Marca <span className="text-muted-foreground/70 normal-case tracking-normal">(opcional)</span></Label>
                      <CategoryPicker
                        value={form.brand}
                        options={brandOptions}
                        onChange={(v) => setForm((f) => ({ ...f, brand: v }))}
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Estoque</Label>
                      <div className="mt-1 grid grid-cols-2 gap-1 rounded-full border border-border/60 bg-white/70 p-1 text-xs">
                        <button type="button" onClick={() => setForm({ ...form, stock: "ready" })}
                          className={`rounded-full px-3 py-2 font-semibold transition ${form.stock === "ready" ? "gradient-leaf text-white shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                          Pronta entrega
                        </button>
                        <button type="button" onClick={() => setForm({ ...form, stock: "preorder" })}
                          className={`rounded-full px-3 py-2 font-semibold transition ${form.stock === "preorder" ? "gradient-gold text-white shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                          Encomenda
                        </button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Quantidade em estoque (ampolas) <span className="text-muted-foreground/70 normal-case tracking-normal">(opcional — vazio = não controlar)</span>
                    </Label>
                    <Input
                      value={form.stockQuantity}
                      onChange={(e) => setForm({ ...form, stockQuantity: e.target.value.replace(/[^0-9]/g, "") })}
                      inputMode="numeric"
                      placeholder="Ex.: 12"
                      className="mt-1 bg-white/70"
                    />
                    {form.stockQuantity.trim() !== "" && num(form.stockQuantity) <= 0 && (
                      <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                        Estoque zerado — o produto será exibido como <strong>Encomenda</strong> automaticamente.
                      </p>
                    )}
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Descrição (opcional)</Label>
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                      rows={3} className="mt-1 bg-white/70" placeholder="Detalhes do protocolo, indicação..." />
                  </div>
                  <ImageField value={form.image} onChange={(v) => setForm({ ...form, image: v })} />
                </div>
              </FormSection>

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

              <FormSection index="02" title="Preço e margem — Caixa (padrão de venda)">
                <p className="mb-3 text-[11px] text-muted-foreground">
                  Todo produto é vendido por caixa. Informe aqui o custo, o frete e o preço da <strong>caixa fechada</strong>.
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <MoneyField label="Custo caixa" value={form.costPrice} onChange={(v) => updateBoxCost({ costPrice: v })} />
                  <MoneyField label="Frete caixa" value={form.shippingCost} onChange={(v) => updateBoxCost({ shippingCost: v })} />
                  <MoneyField label="Venda caixa" value={form.price} onChange={(v) => setForm({ ...form, price: v })} />
                  <MoneyField label="Promocional" value={form.listPrice} onChange={(v) => setForm({ ...form, listPrice: v })} />
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ampolas por caixa</Label>
                    <Input value={form.unitsPerBox} onChange={(e) => updateBoxCost({ unitsPerBox: e.target.value })}
                      inputMode="numeric" className="mt-1 bg-white/70" />
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Doses por ampola <span className="text-muted-foreground/70 normal-case tracking-normal">(opcional)</span></Label>
                    <Input value={form.dosesPerUnit} onChange={(e) => setForm({ ...form, dosesPerUnit: e.target.value })}
                      inputMode="numeric" placeholder="Deixe vazio para ocultar" className="mt-1 bg-white/70" />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Semanas entre doses <span className="text-muted-foreground/70 normal-case tracking-normal">(opcional)</span></Label>
                    <Input value={form.weeksPerDose} onChange={(e) => setForm({ ...form, weeksPerDose: e.target.value })}
                      inputMode="numeric" placeholder="Deixe vazio para ocultar" className="mt-1 bg-white/70" />
                  </div>
                </div>
                <div className="mt-3 rounded-xl bg-secondary/60 p-3 text-xs">
                  <div className="flex justify-between"><span>Lucro estimado por caixa</span>
                    <span className={`num font-semibold ${previewProfit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(previewProfit)} · {margin.toFixed(0)}%</span>
                  </div>
                </div>
              </FormSection>

              <FormSection index="03" title="Ampola avulsa (opcional)">
                <div className="flex items-center gap-3">
                  <Switch checked={form.hasAmpoule} onCheckedChange={(v) => setForm({ ...form, hasAmpoule: v })} />
                  <span className="text-sm text-muted-foreground">Também vendemos este produto fracionado (abrindo a caixa)</span>
                </div>
                {form.hasAmpoule && (
                  <div className="mt-3 space-y-3">
                    <p className="text-[11px] text-muted-foreground">
                      Custo e frete são sugeridos automaticamente pelo rateio da caixa ({form.unitsPerBox || "?"} ampolas). Ajuste se precisar.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <MoneyField label="Custo ampola" value={form.ampouleCostPrice} onChange={(v) => setForm({ ...form, ampouleCostPrice: v })} />
                      <MoneyField label="Frete ampola" value={form.ampouleShippingCost} onChange={(v) => setForm({ ...form, ampouleShippingCost: v })} />
                      <MoneyField label="Venda ampola" value={form.ampoulePrice} onChange={(v) => setForm({ ...form, ampoulePrice: v })} />
                      <MoneyField label="Promocional ampola" value={form.ampouleListPrice} onChange={(v) => setForm({ ...form, ampouleListPrice: v })} />
                    </div>
                    <div className="rounded-xl bg-secondary/60 p-3 text-xs">
                      <div className="flex justify-between"><span>Lucro ampola</span>
                        <span className={`num font-semibold ${previewAmpouleProfit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(previewAmpouleProfit)} · {ampouleMargin.toFixed(0)}%</span>
                      </div>
                    </div>
                  </div>
                )}
              </FormSection>

              <FormSection index="04" title="Visibilidade">
                <div className="grid gap-3 sm:grid-cols-3">
                  <ToggleRow label="Disponível" checked={form.available} onChange={(v) => setForm({ ...form, available: v })} />
                  <ToggleRow label="Destaque" checked={form.featured} onChange={(v) => setForm({ ...form, featured: v })} />
                  <ToggleRow label="Público" checked={form.publicVisible} onChange={(v) => setForm({ ...form, publicVisible: v })} />
                </div>
              </FormSection>
            </div>

            <DialogFooter className="border-t border-border/60 bg-white/40 px-6 py-4">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={save} className="gradient-brand text-primary-foreground">
                <Check className="mr-1 h-4 w-4" /> Salvar
              </Button>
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
    <section className="rounded-2xl border border-border/60 bg-white/40 p-5">
      <header className="mb-3 flex items-center gap-2">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-primary/10 text-[10px] font-semibold text-primary">{index}</span>
        <h3 className="font-display text-sm tracking-tight">{title}</h3>
      </header>
      {children}
    </section>
  );
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</Label>
      <div className="relative mt-1">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
        <Input value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9,.]/g, ""))}
          inputMode="decimal" placeholder="0,00" className="pl-8 bg-white/70" />
      </div>
    </div>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between rounded-xl border border-border/60 bg-white/60 px-3 py-2 text-sm cursor-pointer">
      <span>{label}</span>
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
    <div>
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Imagem</Label>
      <div className="mt-1 flex items-center gap-3">
        <label className="grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-white/70 text-muted-foreground hover:border-primary/50">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6" />}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        <Input value={value} onChange={(e) => onChange(e.target.value)}
          placeholder="ou cole uma URL de imagem" className="bg-white/70" />
      </div>
    </div>
  );
}

function CategoryPicker({ value, options, onChange, placeholder = "Escolha..." }: { value: string; options: string[]; onChange: (v: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const filtered = options.filter((o) => o.toLowerCase().includes(term.toLowerCase()));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button"
          className="mt-1 flex w-full items-center justify-between rounded-md border border-border/60 bg-white/70 px-3 py-2 text-sm">
          <span className={value ? "text-foreground" : "text-muted-foreground"}>{value || placeholder}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-2">
        <Input placeholder="Buscar ou digitar novo..." value={term} onChange={(e) => setTerm(e.target.value)} className="h-9" />
        <ul className="mt-2 max-h-56 overflow-y-auto space-y-1">
          {filtered.map((o) => (
            <li key={o}>
              <button type="button" onClick={() => { onChange(o); setOpen(false); }}
                className={`w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary ${value === o ? "bg-secondary/70 font-semibold" : ""}`}>
                {o}
              </button>
            </li>
          ))}
          {term.trim() && !filtered.some((o) => o.toLowerCase() === term.toLowerCase()) && (
            <li>
              <button type="button" onClick={() => { onChange(term.trim()); setOpen(false); }}
                className="w-full rounded-md bg-primary/10 px-2 py-1.5 text-left text-sm text-primary">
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
        className="h-9 w-full appearance-none rounded-md border border-border/60 bg-white pl-3 pr-8 text-sm text-foreground"
      >
        <option value="">Todas as {label.toLowerCase()}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
