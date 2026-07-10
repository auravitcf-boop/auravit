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
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(400),
  category: z.string().trim().min(2).max(40),
  price: z.number().nonnegative(),
  costPrice: z.number().nonnegative(),
  shippingCost: z.number().nonnegative(),
  dosesPerUnit: z.number().positive(),
  weeksPerDose: z.number().positive(),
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

  // Auto-ativa variação Caixa quando categoria for Tirzepatida
  const setCategory = (v: string) => {
    setForm((f) => ({
      ...f,
      category: v,
      hasBox: f.hasBox || v.trim().toLowerCase() === "tirzepatida",
    }));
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
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos..." className="glass pl-9" />
        </div>
        <Button onClick={openNew} className="gradient-brand text-primary-foreground">
          <PackagePlus className="mr-1.5 h-4 w-4" /> Novo produto
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
          Nenhum produto encontrado.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const profit = productProfit(p);
            const boxProfit = productBoxProfit(p);
            return (
              <div key={p.id} className="glass overflow-hidden rounded-2xl animate-fade-in">
                <div className="aspect-[4/3] overflow-hidden bg-secondary">
                  <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                </div>
                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{p.category}</div>
                    </div>
                    <span className="font-mono text-sm">{brl(p.price)}</span>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl bg-secondary/50 p-2.5 text-[11px]">
                    <div className="col-span-2 border-b border-border/50 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Ampola</div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Custo</dt><dd className="font-mono">{brl(p.costPrice)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Frete</dt><dd className="font-mono">{brl(p.shippingCost)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Venda</dt><dd className="font-mono">{brl(p.price)}</dd></div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Lucro</dt>
                      <dd className={`font-mono font-semibold ${profit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(profit)}</dd>
                    </div>
                    {p.boxPrice != null && (
                      <>
                        <div className="col-span-2 mt-1 border-b border-border/50 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Caixa ({p.unitsPerBox ?? 1} un)</div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Custo</dt><dd className="font-mono">{brl(p.boxCostPrice ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Frete</dt><dd className="font-mono">{brl(p.boxShippingCost ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Venda</dt><dd className="font-mono">{brl(p.boxPrice)}</dd></div>
                        <div className="flex justify-between">
                          <dt className="text-muted-foreground">Lucro</dt>
                          <dd className={`font-mono font-semibold ${boxProfit >= 0 ? "text-leaf" : "text-destructive"}`}>{brl(boxProfit)}</dd>
                        </div>
                      </>
                    )}
                  </dl>

                  <div className="text-[11px] text-muted-foreground">
                    Tratamento: {p.dosesPerUnit} dose{p.dosesPerUnit > 1 ? "s" : ""}/un · {p.weeksPerDose} sem/dose
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {p.stock === "preorder" ? (
                      <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/80">
                        Sob encomenda
                      </span>
                    ) : (
                      <span className="rounded-full bg-leaf-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-leaf">
                        Pronta entrega
                      </span>
                    )}
                    {p.available ? (
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-primary">Disponível</span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">Indisponível</span>
                    )}
                    {p.featured && <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-primary">Destaque</span>}
                    {!p.publicVisible && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">Oculto</span>}
                  </div>

                  <div className="flex justify-end gap-1 pt-1">
                    <button onClick={() => openEdit(p)}
                      className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-primary">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => setToDelete(p)}
                      className="rounded-full p-2 text-muted-foreground hover:bg-red-50 hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="glass-strong max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {editing ? "Editar produto" : "Novo produto"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea rows={3} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <Label>Categoria</Label>
              <Input
                value={form.category}
                onChange={(e) => setCategory(e.target.value)}
                list="prod-categories"
                placeholder="Ex.: Tirzepatida"
              />
              <datalist id="prod-categories">
                {categoryOptions.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>

            <div>
              <Label>Imagem do produto</Label>
              <ImageUploader
                value={form.image}
                onChange={(v) => setForm({ ...form, image: v })}
              />
            </div>


            <fieldset className="rounded-2xl border border-border/60 bg-white/40 p-4">
              <legend className="px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Ampola (uso interno)
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label>Preço de custo</Label>
                  <Input inputMode="decimal" value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />
                </div>
                <div>
                  <Label>Frete</Label>
                  <Input inputMode="decimal" value={form.shippingCost}
                    onChange={(e) => setForm({ ...form, shippingCost: e.target.value })} />
                </div>
                <div>
                  <Label>Preço de venda</Label>
                  <Input inputMode="decimal" value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })} />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Lucro estimado</span>
                <span className={`font-mono font-semibold ${previewProfit >= 0 ? "text-leaf" : "text-destructive"}`}>
                  {brl(previewProfit)} {isFinite(margin) && `(${margin.toFixed(0)}%)`}
                </span>
              </div>
            </fieldset>

            <fieldset className="rounded-2xl border border-border/60 bg-white/40 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Vender também em caixa
                </span>
                <Switch checked={form.hasBox} onCheckedChange={(v) => setForm({ ...form, hasBox: v })} />
              </div>
              {form.hasBox && (
                <>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                      <Label>Ampolas/caixa</Label>
                      <Input inputMode="decimal" value={form.unitsPerBox}
                        onChange={(e) => setForm({ ...form, unitsPerBox: e.target.value })} />
                    </div>
                    <div>
                      <Label>Custo caixa</Label>
                      <Input inputMode="decimal" value={form.boxCostPrice}
                        onChange={(e) => setForm({ ...form, boxCostPrice: e.target.value })} />
                    </div>
                    <div>
                      <Label>Frete caixa</Label>
                      <Input inputMode="decimal" value={form.boxShippingCost}
                        onChange={(e) => setForm({ ...form, boxShippingCost: e.target.value })} />
                    </div>
                    <div>
                      <Label>Preço caixa</Label>
                      <Input inputMode="decimal" value={form.boxPrice}
                        onChange={(e) => setForm({ ...form, boxPrice: e.target.value })} />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2 text-xs">
                    <span className="text-muted-foreground">Lucro caixa</span>
                    <span className={`font-mono font-semibold ${previewBoxProfit >= 0 ? "text-leaf" : "text-destructive"}`}>
                      {brl(previewBoxProfit)} {isFinite(boxMargin) && `(${boxMargin.toFixed(0)}%)`}
                    </span>
                  </div>
                </>
              )}
            </fieldset>

            <fieldset className="rounded-2xl border border-border/60 bg-white/40 p-4">
              <legend className="px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Protocolo de tratamento (follow-up)
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Doses por unidade</Label>
                  <Input inputMode="decimal" value={form.dosesPerUnit}
                    onChange={(e) => setForm({ ...form, dosesPerUnit: e.target.value })} />
                </div>
                <div>
                  <Label>Semanas por dose</Label>
                  <Input inputMode="decimal" value={form.weeksPerDose}
                    onChange={(e) => setForm({ ...form, weeksPerDose: e.target.value })} />
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Ex.: tirzepatida = 6 doses/un e 1 sem/dose → alerta na 5ª semana.
              </p>
            </fieldset>

            <div>
              <Label>Disponibilidade de estoque</Label>
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-full bg-secondary/60 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, stock: "ready" })}
                  className={`rounded-full px-3 py-2 font-semibold transition ${
                    form.stock === "ready" ? "bg-white text-leaf shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Pronta entrega
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, stock: "preorder" })}
                  className={`rounded-full px-3 py-2 font-semibold transition ${
                    form.stock === "preorder" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Sob encomenda
                </button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <Toggle label="Disponível" checked={form.available}
                onChange={(v) => setForm({ ...form, available: v })} />
              <Toggle label="Em destaque" checked={form.featured}
                onChange={(v) => setForm({ ...form, featured: v })} />
              <Toggle label="Exibir no catálogo" checked={form.publicVisible}
                onChange={(v) => setForm({ ...form, publicVisible: v })} />
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="gradient-brand text-primary-foreground">Salvar</Button>
          </DialogFooter>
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
    <label className="glass flex cursor-pointer items-center justify-between rounded-xl px-3 py-2">
      <span className="text-xs font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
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

