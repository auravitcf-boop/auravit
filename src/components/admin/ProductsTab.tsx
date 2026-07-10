import { useMemo, useRef, useState } from "react";
import {
  Check, ChevronDown, ImagePlus, Package, Pencil, PackagePlus, Plus,
  Search, Sparkles, Trash2, X,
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
import { allCategories, storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";
import { brl } from "@/utils/format";
import { productBoxProfit, productProfit, type Product } from "@/types";


const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto").max(80, "Nome muito longo (máx. 80)"),
  description: z.string().trim().max(400, "Descrição muito longa (máx. 400)").optional().transform((v) => v ?? ""),
  category: z.string().trim().min(1, "Selecione uma categoria").max(40, "Categoria muito longa"),
  price: z.number({ invalid_type_error: "Informe o preço de venda" }).nonnegative("Preço inválido"),
  costPrice: z.number({ invalid_type_error: "Informe o custo" }).nonnegative("Custo inválido"),
  shippingCost: z.number({ invalid_type_error: "Informe o frete" }).nonnegative("Frete inválido"),
  dosesPerUnit: z.number({ invalid_type_error: "Doses por ampola inválidas" }).positive("Informe as doses por ampola"),
  weeksPerDose: z.number({ invalid_type_error: "Semanas por dose inválidas" }).positive("Informe as semanas por dose"),
  image: z.string().trim().min(1, "Envie uma imagem do produto"),
});

type Form = {
  name: string; description: string; category: string;
  price: string; costPrice: string; shippingCost: string;
  dosesPerUnit: string; weeksPerDose: string;
  image: string; available: boolean;
  featured: boolean; publicVisible: boolean;
  stock: "ready" | "preorder";
  hasBox: boolean;
  boxPrice: string; boxCostPrice: string; boxShippingCost: string; unitsPerBox: string;
};

const empty: Form = {
  name: "", description: "", category: "",
  price: "", costPrice: "", shippingCost: "",
  dosesPerUnit: "1", weeksPerDose: "1",
  image: "", available: true, featured: false, publicVisible: true,
  stock: "ready",
  hasBox: false,
  boxPrice: "", boxCostPrice: "", boxShippingCost: "", unitsPerBox: "6",
};


const num = (v: string) => Number(v.replace(",", "."));

export function ProductsTab() {
  const products = useLocalValue("auravit:products", storage.getProducts);
  const storedCats = useLocalValue("auravit:categories", storage.getCategories);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(empty);

  const categoryOptions = useMemo(() => allCategories(), [products, storedCats]);


  const filtered = useMemo(() => {
    if (!q.trim()) return products;
    return products.filter((p) =>
      `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(q.toLowerCase()),
    );
  }, [products, q]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name, description: p.description, category: p.category,
      price: String(p.price),
      costPrice: String(p.costPrice ?? 0),
      shippingCost: String(p.shippingCost ?? 0),
      dosesPerUnit: String(p.dosesPerUnit ?? 1),
      weeksPerDose: String(p.weeksPerDose ?? 1),
      image: p.image,
      available: p.available, featured: p.featured, publicVisible: p.publicVisible,
      stock: p.stock === "preorder" ? "preorder" : "ready",

      hasBox: !!p.boxPrice,
      boxPrice: p.boxPrice != null ? String(p.boxPrice) : "",
      boxCostPrice: p.boxCostPrice != null ? String(p.boxCostPrice) : "",
      boxShippingCost: p.boxShippingCost != null ? String(p.boxShippingCost) : "",
      unitsPerBox: p.unitsPerBox != null ? String(p.unitsPerBox) : "6",
    });
    setOpen(true);
  };

  // Ao escolher Tirzepatida, aplicamos o protocolo padrão:
  // ampola = 6 semanas, caixa = 4 ampolas × 6 sem = 24 semanas.
  const setCategory = (v: string) => {
    const isTirz = v.trim().toLowerCase() === "tirzepatida";
    setForm((f) => ({
      ...f,
      category: v,
      hasBox: f.hasBox || isTirz,
      ...(isTirz
        ? {
            dosesPerUnit: "6",
            weeksPerDose: "1",
            unitsPerBox: f.unitsPerBox && num(f.unitsPerBox) > 0 ? f.unitsPerBox : "4",
          }
        : {}),
    }));
  };

  // Divide o valor da caixa pelo nº de ampolas → custo unitário formatado em pt-BR.
  const perUnit = (total: string, units: string) => {
    const t = num(total);
    const u = num(units);
    if (!isFinite(t) || !isFinite(u) || u <= 0 || t <= 0) return "";
    return (t / u).toFixed(2).replace(".", ",");
  };

  // Atualiza um campo de caixa e recalcula custo/frete unitário da ampola.
  const updateBoxField = (
    patch: Partial<Pick<Form, "boxCostPrice" | "boxShippingCost" | "unitsPerBox">>,
  ) => {
    setForm((f) => {
      const next = { ...f, ...patch };
      const cost = perUnit(next.boxCostPrice, next.unitsPerBox);
      const ship = perUnit(next.boxShippingCost, next.unitsPerBox);
      return {
        ...next,
        ...(cost ? { costPrice: cost } : {}),
        ...(ship ? { shippingCost: ship } : {}),
      };
    });
  };

  const save = () => {
    const parsed = schema.safeParse({
      ...form,
      price: num(form.price),
      costPrice: num(form.costPrice),
      shippingCost: num(form.shippingCost),
      dosesPerUnit: num(form.dosesPerUnit),
      weeksPerDose: num(form.weeksPerDose),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os dados");
      return;
    }
    const boxFields = form.hasBox
      ? {
          boxPrice: num(form.boxPrice) || 0,
          boxCostPrice: num(form.boxCostPrice) || 0,
          boxShippingCost: num(form.boxShippingCost) || 0,
          unitsPerBox: num(form.unitsPerBox) || 1,
        }
      : {
          boxPrice: undefined,
          boxCostPrice: undefined,
          boxShippingCost: undefined,
          unitsPerBox: undefined,
        };
    const list = storage.getProducts();
    const base = {
      ...parsed.data,
      ...boxFields,
      available: form.available,
      featured: form.featured,
      publicVisible: form.publicVisible,
      stock: form.stock,
    };

    if (editing) {
      storage.setProducts(
        list.map((x) => (x.id === editing.id ? { ...editing, ...base } : x)),
      );
      toast.success("Produto atualizado");
    } else {
      const p: Product = {
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        ...base,
      };
      storage.setProducts([p, ...list]);
      toast.success("Produto cadastrado");
    }
    setOpen(false);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    storage.setProducts(storage.getProducts().filter((x) => x.id !== toDelete.id));
    toast.success("Produto excluído");
    setToDelete(null);
  };

  const previewProfit = productProfit({
    price: num(form.price) || 0,
    costPrice: num(form.costPrice) || 0,
    shippingCost: num(form.shippingCost) || 0,
  });
  const margin = num(form.price) > 0 ? (previewProfit / num(form.price)) * 100 : 0;

  const previewBoxProfit = form.hasBox
    ? (num(form.boxPrice) || 0) - (num(form.boxCostPrice) || 0) - (num(form.boxShippingCost) || 0)
    : 0;
  const boxMargin = form.hasBox && num(form.boxPrice) > 0
    ? (previewBoxProfit / num(form.boxPrice)) * 100
    : 0;

  return (
    <div className="space-y-6">
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos, categorias..."
            className="h-9 border-border/60 bg-white pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{filtered.length} de {products.length}</span>
          <Button onClick={openNew} className="h-9 gradient-brand text-primary-foreground shadow-elegant">
            <PackagePlus className="mr-1.5 h-4 w-4" /> Novo produto
          </Button>
        </div>
      </div>


      {filtered.length === 0 ? (
        <div className="surface p-12 text-center text-sm text-muted-foreground">
          Nenhum produto encontrado.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const profit = productProfit(p);
            const boxProfit = productBoxProfit(p);
            return (
              <div key={p.id} className="surface surface-hover overflow-hidden animate-fade-in">
                <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                  <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1">
                    {p.stock === "preorder" ? (
                      <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 backdrop-blur">
                        Encomenda
                      </span>
                    ) : (
                      <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-leaf backdrop-blur">
                        Pronta entrega
                      </span>
                    )}
                    {!p.publicVisible && (
                      <span className="rounded-md bg-foreground/85 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white backdrop-blur">
                        Oculto
                      </span>
                    )}
                  </div>
                </div>
                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{p.category}</div>
                    </div>
                    <span className="num text-sm font-semibold text-foreground">{brl(p.price)}</span>
                  </div>

                  <dl className="surface-muted grid grid-cols-2 gap-x-3 gap-y-1 p-3 text-[11px]">
                    <div className="col-span-2 mb-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Ampola</div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Custo</dt><dd className="num">{brl(p.costPrice)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Frete</dt><dd className="num">{brl(p.shippingCost)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Venda</dt><dd className="num">{brl(p.price)}</dd></div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Lucro</dt>
                      <dd className={`num font-semibold ${profit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(profit)}</dd>
                    </div>
                    {p.boxPrice != null && (
                      <>
                        <div className="col-span-2 mt-2 border-t border-border/50 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Caixa · {p.unitsPerBox ?? 1} un</div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Custo</dt><dd className="num">{brl(p.boxCostPrice ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Frete</dt><dd className="num">{brl(p.boxShippingCost ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Venda</dt><dd className="num">{brl(p.boxPrice)}</dd></div>
                        <div className="flex justify-between">
                          <dt className="text-muted-foreground">Lucro</dt>
                          <dd className={`num font-semibold ${boxProfit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(boxProfit)}</dd>
                        </div>
                      </>
                    )}
                  </dl>

                  <div className="flex items-center justify-between border-t border-border/50 pt-3">
                    <span className="num text-[11px] text-muted-foreground">
                      {p.dosesPerUnit} dose{p.dosesPerUnit > 1 ? "s" : ""}/ampola · {p.weeksPerDose} sem/dose
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button onClick={() => openEdit(p)}
                        aria-label="Editar"
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-primary">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setToDelete(p)}
                        aria-label="Excluir"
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
                  <p className="text-xs text-muted-foreground">
                    Preencha as informações abaixo. Campos com margem e protocolo aparecem só no admin.
                  </p>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <FormSection
                index="01"
                title="Informações do produto"
                hint="O que o cliente vê no catálogo público."
              >
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Nome
                    </Label>
                    <Input
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Ex.: Tirzepatida 15 mg"
                      className="mt-1 h-11 bg-white/70"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
                    <div>
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Categoria
                      </Label>
                      <CategoryPicker
                        value={form.category}
                        options={categoryOptions}
                        onChange={(v) => setCategory(v)}
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Estoque
                      </Label>
                      <div className="mt-1 grid grid-cols-2 gap-1 rounded-full border border-border/60 bg-white/70 p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, stock: "ready" })}
                          className={`rounded-full px-3 py-2 font-semibold transition ${
                            form.stock === "ready"
                              ? "gradient-leaf text-white shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Pronta entrega
                        </button>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, stock: "preorder" })}
                          className={`rounded-full px-3 py-2 font-semibold transition ${
                            form.stock === "preorder"
                              ? "bg-foreground text-white shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Sob encomenda
                        </button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Descrição
                    </Label>
                    <Textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Breve descrição comercial exibida no catálogo."
                      className="mt-1 bg-white/70"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Imagem do produto
                    </Label>
                    <ImageUploader
                      value={form.image}
                      onChange={(v) => setForm({ ...form, image: v })}
                    />
                  </div>
                </div>
              </FormSection>

              <FormSection
                index="02"
                title="Venda em caixa"
                hint={
                  form.hasBox
                    ? "Ao informar o valor da caixa e nº de ampolas, o custo unitário é calculado automaticamente."
                    : "Opcional — ative se você compra do fornecedor em caixas fechadas."
                }
                right={
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {form.hasBox ? "Ativa" : "Desativada"}
                    </span>
                    <Switch checked={form.hasBox}
                      onCheckedChange={(v) => {
                        if (v) {
                          updateBoxField({});
                          setForm((f) => ({ ...f, hasBox: true }));
                        } else {
                          setForm((f) => ({ ...f, hasBox: false }));
                        }
                      }} />
                  </div>
                }
              >
                {form.hasBox ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Ampolas/caixa
                        </Label>
                        <Input inputMode="decimal" value={form.unitsPerBox}
                          onChange={(e) => updateBoxField({ unitsPerBox: e.target.value })}
                          className="mt-1 h-11 bg-white/70 font-mono" />
                      </div>
                      <MoneyField label="Custo da caixa" value={form.boxCostPrice}
                        onChange={(v) => updateBoxField({ boxCostPrice: v })} />
                      <MoneyField label="Frete da caixa" value={form.boxShippingCost}
                        onChange={(v) => updateBoxField({ boxShippingCost: v })} />
                      <MoneyField label="Venda da caixa" value={form.boxPrice} accent
                        onChange={(v) => setForm({ ...form, boxPrice: v })} />
                    </div>
                    <ProfitBar label="Lucro por caixa" value={previewBoxProfit} pct={boxMargin} />
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Ative para vender também em caixa (múltiplas ampolas por unidade).
                  </p>
                )}
              </FormSection>

              <FormSection
                index="03"
                title="Preço & margem — ampola"
                hint={
                  form.hasBox
                    ? "Custo e frete são calculados automaticamente a partir da caixa. Defina apenas o preço de venda."
                    : "Só o preço de venda aparece publicamente."
                }
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <MoneyField label="Custo" value={form.costPrice}
                    readOnly={form.hasBox}
                    hint={form.hasBox ? "= caixa ÷ ampolas" : undefined}
                    onChange={(v) => setForm({ ...form, costPrice: v })} />
                  <MoneyField label="Frete" value={form.shippingCost}
                    readOnly={form.hasBox}
                    hint={form.hasBox ? "= frete da caixa ÷ ampolas" : undefined}
                    onChange={(v) => setForm({ ...form, shippingCost: v })} />
                  <MoneyField label="Venda" value={form.price} accent
                    onChange={(v) => setForm({ ...form, price: v })} />
                </div>
                <ProfitBar label="Lucro por ampola" value={previewProfit} pct={margin} />
              </FormSection>


              <FormSection
                index="04"
                title="Protocolo de tratamento"
                hint="Usado para gerar alertas de follow-up automáticos."
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Doses por ampola
                    </Label>
                    <Input inputMode="decimal" value={form.dosesPerUnit}
                      onChange={(e) => setForm({ ...form, dosesPerUnit: e.target.value })}
                      className="mt-1 h-11 bg-white/70 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Semanas por dose
                    </Label>
                    <Input inputMode="decimal" value={form.weeksPerDose}
                      onChange={(e) => setForm({ ...form, weeksPerDose: e.target.value })}
                      className="mt-1 h-11 bg-white/70 font-mono" />
                  </div>
                </div>
                {(() => {
                  const doses = num(form.dosesPerUnit) || 0;
                  const wpd = num(form.weeksPerDose) || 0;
                  const perAmp = doses * wpd;
                  const perBox = form.hasBox ? perAmp * (num(form.unitsPerBox) || 0) : 0;
                  if (perAmp <= 0) return null;
                  return (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-xl border border-border/60 bg-secondary/50 px-3 py-2 text-xs">
                        <span className="text-muted-foreground">Duração por ampola</span>
                        <div className="font-display text-base text-foreground">
                          até {perAmp} {perAmp === 1 ? "semana" : "semanas"}
                        </div>
                      </div>
                      {form.hasBox && perBox > 0 && (
                        <div className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                          <span className="text-muted-foreground">Duração por caixa</span>
                          <div className="font-display text-base text-primary">
                            até {perBox} {perBox === 1 ? "semana" : "semanas"}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
                <p className="mt-2 rounded-xl bg-secondary/60 px-3 py-2 text-[11px] text-muted-foreground">
                  Tirzepatida: 1 ampola cobre até 6 semanas · 1 caixa (4 ampolas) cobre até 24 semanas.
                </p>
              </FormSection>

              <FormSection index="05" title="Visibilidade" hint="Controle onde e como o produto aparece.">
                <div className="grid gap-2 sm:grid-cols-3">
                  <Toggle label="Disponível" checked={form.available}
                    onChange={(v) => setForm({ ...form, available: v })} />
                  <Toggle label="Em destaque" checked={form.featured}
                    onChange={(v) => setForm({ ...form, featured: v })} />
                  <Toggle label="Exibir no catálogo" checked={form.publicVisible}
                    onChange={(v) => setForm({ ...form, publicVisible: v })} />
                </div>
              </FormSection>
            </div>

            <DialogFooter className="border-t border-border/60 bg-white/40 px-6 py-4">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={save} className="gradient-brand text-primary-foreground shadow-elegant">
                {editing ? "Salvar alterações" : "Cadastrar produto"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>


      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita.
            </AlertDialogDescription>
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

function Toggle({
  label, checked, onChange,
}: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="glass flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5">
      <span className="text-xs font-semibold">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}




function FormSection({
  index, title, hint, right, children,
}: {
  index: string;
  title: string;
  hint?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/60 bg-white/50 p-5 shadow-[0_1px_0_0_rgba(255,255,255,0.6)_inset]">
      <header className="mb-4 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary font-mono text-[11px] font-semibold text-primary">
            {index}
          </span>
          <div>
            <h4 className="font-display text-base leading-tight text-foreground">{title}</h4>
            {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
          </div>
        </div>
        {right}
      </header>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function MoneyField({
  label, value, onChange, accent, readOnly, hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  accent?: boolean;
  readOnly?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      <div className="relative mt-1">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
          R$
        </span>
        <Input
          inputMode="decimal"
          value={value}
          readOnly={readOnly}
          tabIndex={readOnly ? -1 : undefined}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0,00"
          className={`h-11 pl-9 font-mono ${
            readOnly
              ? "cursor-not-allowed bg-secondary/60 text-muted-foreground"
              : "bg-white/70"
          } ${accent ? "border-primary/40 ring-1 ring-primary/10" : ""}`}
        />
      </div>
      {hint && <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">{hint}</p>}
    </div>
  );
}


function ProfitBar({ label, value, pct }: { label: string; value: number; pct: number }) {
  const positive = value >= 0;
  const width = Math.max(0, Math.min(100, Math.abs(pct)));
  return (
    <div className="mt-3 rounded-xl border border-border/60 bg-secondary/40 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={`font-mono font-semibold ${positive ? "text-leaf" : "text-destructive"}`}>
          {brl(value)} {isFinite(pct) && <span className="ml-1 opacity-70">({pct.toFixed(0)}%)</span>}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/60">
        <div
          className={`h-full rounded-full transition-all ${positive ? "gradient-leaf" : "bg-destructive"}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

function CategoryPicker({
  value, options, onChange,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const exists = options.some((o) => o.toLowerCase() === query.trim().toLowerCase());
  const canCreate = query.trim().length >= 2 && !exists;

  const commit = (v: string) => {
    onChange(v);
    setOpen(false);
    setQuery("");
  };

  const create = () => {
    const v = query.trim();
    if (v.length < 2) return;
    if (!options.some((o) => o.toLowerCase() === v.toLowerCase())) {
      storage.setCategories(Array.from(new Set([...storage.getCategories(), v])));
      toast.success(`Categoria "${v}" criada`);
    }
    commit(v);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="mt-1 flex h-11 w-full items-center justify-between rounded-md border border-input bg-white/70 px-3 text-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-ring/40"
        >
          <span className={value ? "text-foreground" : "text-muted-foreground"}>
            {value || "Selecionar categoria"}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-0">
        <div className="border-b border-border/60 p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (canCreate) create();
                  else if (filtered[0]) commit(filtered[0]);
                }
              }}
              placeholder="Buscar ou criar..."
              className="h-9 pl-8"
              autoFocus
            />
          </div>
        </div>
        <div className="max-h-56 overflow-y-auto p-1">
          {filtered.length === 0 && !canCreate && (
            <div className="px-2 py-3 text-center text-xs text-muted-foreground">
              Digite ao menos 2 letras para criar
            </div>
          )}
          {filtered.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => commit(o)}
              className="flex w-full items-center justify-between rounded-md px-2 py-2 text-sm hover:bg-secondary"
            >
              <span>{o}</span>
              {value === o && <Check className="h-4 w-4 text-primary" />}
            </button>
          ))}
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={create}
            className="flex w-full items-center gap-2 border-t border-border/60 bg-secondary/50 px-3 py-2.5 text-sm font-medium text-primary hover:bg-secondary"
          >
            <Plus className="h-4 w-4" />
            Criar "{query.trim()}"
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}


const MAX_IMAGE_BYTES = 2_500_000; // ~2.5 MB após compressão

async function fileToCompressedDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Imagem inválida"));
    i.src = dataUrl;
  });
  const MAX = 1200;
  const scale = Math.min(1, MAX / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.85);
}

function ImageUploader({
  value, onChange,
}: { value: string; onChange: (v: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = () => inputRef.current?.click();

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem");
      return;
    }
    setBusy(true);
    try {
      const out = await fileToCompressedDataUrl(file);
      if (out.length > MAX_IMAGE_BYTES * 1.4) {
        toast.error("Imagem muito grande, escolha outra ou reduza a resolução");
        return;
      }
      onChange(out);
      toast.success("Imagem carregada");
    } catch (e: any) {
      toast.error(e?.message || "Falha ao processar a imagem");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-1">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
      {value ? (
        <div className="glass relative overflow-hidden rounded-2xl">
          <img src={value} alt="Prévia" className="h-48 w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/60 to-transparent p-3">
            <button
              type="button"
              onClick={pick}
              disabled={busy}
              className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-foreground shadow hover:bg-white disabled:opacity-60"
            >
              {busy ? "Processando..." : "Trocar imagem"}
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-destructive shadow hover:bg-white"
            >
              <X className="h-3.5 w-3.5" /> Remover
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={pick}
          disabled={busy}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          className="glass flex h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border/70 text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-60"
        >
          <ImagePlus className="h-6 w-6" />
          <span className="text-sm font-medium">
            {busy ? "Processando imagem..." : "Clique ou arraste uma imagem"}
          </span>
          <span className="text-[11px]">JPG, PNG ou WEBP — otimizada automaticamente</span>
        </button>
      )}
    </div>
  );
}

