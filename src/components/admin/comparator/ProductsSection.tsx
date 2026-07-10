import { useMemo, useState } from "react";
import { Package, Pencil, Plus, Save, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useCompCities, useCompStores, useCompProducts,
  useCompProductMutations, useCompPrices, useCompPriceMutations,
} from "@/hooks/useComparator";
import type { CompProduct } from "@/services/comparator";
import { formatBRL } from "@/lib/format";

type Form = { id?: string; name: string; code: string; category: string; brand: string; notes: string };
const emptyForm: Form = { name: "", code: "", category: "", brand: "", notes: "" };

export function ProductsSection() {
  const { data: products = [] } = useCompProducts();
  const { data: stores = [] } = useCompStores();
  const { data: cities = [] } = useCompCities();
  const { upsert, remove } = useCompProductMutations();

  const [q, setQ] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [pricingProductId, setPricingProductId] = useState<string | null>(null);

  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c.name])), [cities]);
  const activeStores = useMemo(() => stores.filter((s) => s.active), [stores]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) =>
      s ? p.name.toLowerCase().includes(s) || (p.code ?? "").toLowerCase().includes(s) : true
    );
  }, [products, q]);

  const openNew = () => setForm({ ...emptyForm });
  const openEdit = (p: CompProduct) => setForm({
    id: p.id, name: p.name, code: p.code ?? "", category: p.category ?? "",
    brand: p.brand ?? "", notes: p.notes ?? "",
  });

  const doSave = async () => {
    if (!form) return;
    if (form.name.trim().length < 2) return toast.error("Nome muito curto");
    await upsert.mutateAsync({
      id: form.id, name: form.name.trim(),
      code: form.code.trim() || null, category: form.category.trim() || null,
      brand: form.brand.trim() || null, notes: form.notes.trim() || null,
    });
    toast.success(form.id ? "Produto atualizado" : "Produto criado");
    setForm(null);
  };
  const doRemove = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete);
    toast.success("Produto excluído");
    setToDelete(null);
  };

  const pricingProduct = products.find((p) => p.id === pricingProductId) ?? null;

  return (
    <div className="space-y-6">
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produtos..." className="h-9 border-border/60 bg-white pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{rows.length} produtos</span>
          <Button onClick={openNew} className="h-9 gradient-brand text-primary-foreground shadow-elegant">
            <Plus className="mr-1.5 h-4 w-4" /> Novo produto
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Nenhum produto cadastrado.</div>
        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-secondary/40">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Package className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {[p.code && `#${p.code}`, p.brand, p.category].filter(Boolean).join(" · ") || "—"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <button onClick={() => setPricingProductId(p.id)}
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-primary transition hover:bg-primary/10">
                    Preços
                  </button>
                  <button onClick={() => openEdit(p)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-primary"
                    aria-label="Editar"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setToDelete(p.id)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-red-50 hover:text-destructive"
                    aria-label="Excluir"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="glass-strong max-w-lg">
          <DialogHeader><DialogTitle className="font-display text-xl">{form?.id ? "Editar produto" : "Novo produto"}</DialogTitle></DialogHeader>
          {form && (
            <div className="space-y-4">
              <div><Label>Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Código</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
                <div><Label>Marca</Label><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></div>
              </div>
              <div><Label>Categoria</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
              <div><Label>Observações</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
            <Button onClick={doSave} className="gradient-brand text-primary-foreground">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>Todos os preços cadastrados serão apagados.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doRemove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PricesDialog
        product={pricingProduct}
        activeStores={activeStores}
        cityMap={cityMap}
        onClose={() => setPricingProductId(null)}
      />
    </div>
  );
}

function PricesDialog({
  product, activeStores, cityMap, onClose,
}: {
  product: CompProduct | null;
  activeStores: { id: string; name: string; city_id: string }[];
  cityMap: Map<string, string>;
  onClose: () => void;
}) {
  const productId = product?.id;
  const { data: prices = [] } = useCompPrices(productId);
  const { saveMany } = useCompPriceMutations();

  const [values, setValues] = useState<Record<string, string>>({});

  // Rebuild local editable map when product or prices change
  useMemo(() => {
    if (!product) return;
    const map: Record<string, string> = {};
    for (const st of activeStores) {
      const p = prices.find((x) => x.store_id === st.id);
      map[st.id] = p ? String(p.price).replace(".", ",") : "";
    }
    setValues(map);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, prices.length, activeStores.length]);

  const doSave = async () => {
    if (!product) return;
    const entries = activeStores.map((st) => {
      const raw = (values[st.id] ?? "").trim().replace(",", ".");
      const num = raw === "" ? null : Number(raw);
      return { store_id: st.id, price: num == null || Number.isNaN(num) ? null : num };
    });
    await saveMany.mutateAsync({ productId: product.id, entries });
    toast.success("Preços atualizados");
    onClose();
  };

  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="glass-strong max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Preços — {product?.name}</DialogTitle>
        </DialogHeader>
        {activeStores.length === 0 ? (
          <div className="rounded-xl border border-border/60 bg-muted/40 p-6 text-center text-sm text-muted-foreground">
            Nenhuma loja ativa. Cadastre lojas primeiro.
          </div>
        ) : (
          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {activeStores.map((st) => (
              <div key={st.id} className="grid grid-cols-[minmax(0,1fr)_140px] items-center gap-3 rounded-xl border border-border/50 bg-white/70 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{st.name}</div>
                  <div className="text-[11px] text-muted-foreground">{cityMap.get(st.city_id) ?? "—"}</div>
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
                  <Input inputMode="decimal" placeholder="0,00" className="pl-9 text-right"
                    value={values[st.id] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [st.id]: e.target.value }))} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="rounded-xl bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
          Preview de exemplo: {formatBRL(530)} · deixe vazio para remover um preço.
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={doSave} className="gradient-brand text-primary-foreground" disabled={activeStores.length === 0}>
            <Save className="mr-1.5 h-4 w-4" /> Salvar preços
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
