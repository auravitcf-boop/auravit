import { useMemo, useState } from "react";
import { MessageCircle, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useCompCities, useCompFreighters, useCompFreighterMutations,
} from "@/hooks/useComparator";
import { QueryStatusBanner } from "./QueryStatusBanner";

import type { CompFreightType, CompFreighter } from "@/services/comparator";
import { formatBRL } from "@/lib/format";
import { waLink } from "@/utils/format";

const TYPE_LABEL: Record<CompFreightType, string> = {
  fixed: "Fixo",
  per_product: "Por produto",
  per_order: "Por pedido",
};

type Form = {
  id?: string; name: string; city_id: string; freight_value: string;
  freight_type: CompFreightType; notes: string; whatsapp: string; active: boolean;
};
const emptyForm: Form = {
  name: "", city_id: "", freight_value: "0",
  freight_type: "fixed", notes: "", whatsapp: "", active: true,
};

export function FreightersSection() {
  const citiesQ = useCompCities();
  const freightersQ = useCompFreighters();
  const cities = citiesQ.data ?? [];
  const freighters = freightersQ.data ?? [];
  const { upsert, remove } = useCompFreighterMutations();


  const [q, setQ] = useState("");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [form, setForm] = useState<Form | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);

  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c.name])), [cities]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return freighters
      .filter((f) => (cityFilter === "all" ? true : f.city_id === cityFilter))
      .filter((f) => (s ? f.name.toLowerCase().includes(s) : true));
  }, [freighters, q, cityFilter]);

  const openNew = () => {
    if (cities.length === 0) return toast.error("Cadastre uma cidade antes");
    setForm({ ...emptyForm, city_id: cities[0].id });
  };
  const openEdit = (f: CompFreighter) => setForm({
    id: f.id, name: f.name, city_id: f.city_id,
    freight_value: String(f.freight_value),
    freight_type: f.freight_type, notes: f.notes ?? "",
    whatsapp: f.whatsapp ?? "", active: f.active,
  });

  const doSave = async () => {
    if (!form) return;
    if (form.name.trim().length < 2) return toast.error("Nome muito curto");
    if (!form.city_id) return toast.error("Selecione a cidade");
    const value = Number(form.freight_value.replace(",", "."));
    if (Number.isNaN(value) || value < 0) return toast.error("Valor de frete inválido");
    await upsert.mutateAsync({
      id: form.id, name: form.name.trim(), city_id: form.city_id,
      freight_value: value, freight_type: form.freight_type,
      notes: form.notes.trim() || null,
      whatsapp: form.whatsapp.trim() || null,
      active: form.active,
    });
    toast.success(form.id ? "Freteiro atualizado" : "Freteiro criado");
    setForm(null);
  };
  const doRemove = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete);
    toast.success("Freteiro excluído");
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <QueryStatusBanner
        queries={[
          { label: "Cidades", query: citiesQ },
          { label: "Freteiros", query: freightersQ },
        ]}
      />

      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar freteiros..." className="h-9 border-border bg-muted/20 text-foreground placeholder:text-muted-foreground focus:bg-muted/30 pl-9 text-sm rounded-lg" />
        </div>
        <Select value={cityFilter} onValueChange={setCityFilter}>
          <SelectTrigger className="h-9 w-40 border-border bg-muted/20 text-sm text-foreground rounded-lg">
            <SelectValue placeholder="Cidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as cidades</SelectItem>
            {cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{rows.length} freteiros</span>
          <Button onClick={openNew} className="h-9 bg-primary hover:bg-primary/90 text-white border-none shadow-lg font-bold">
            <Plus className="mr-1.5 h-4 w-4" /> Novo freteiro
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden !bg-card !border-border !rounded-lg">
        {freightersQ.isLoading ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">Carregando freteiros…</div>
        ) : freightersQ.isError ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">Erro ao carregar. Tente novamente acima.</div>
        ) : rows.length === 0 ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">
            {q.trim() || cityFilter !== "all" ? "Nenhum freteiro para os filtros atuais." : "Nenhum freteiro cadastrado."}
          </div>

        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((f) => (
              <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-secondary/40">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${f.active ? "bg-card border border-border text-foreground shadow-sm" : "bg-muted/20 text-muted-foreground"}`}>
                    <Truck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="truncate text-sm font-semibold text-foreground">{f.name}</div>
                      {!f.active && <span className="chip text-[10px]">Inativo</span>}
                    </div>
                    <div className="num mt-0.5 truncate text-[11px] text-muted-foreground">
                      {cityMap.get(f.city_id) ?? "—"} · {formatBRL(f.freight_value)} ({TYPE_LABEL[f.freight_type]})
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  {(() => { const wa = waLink(f.whatsapp); return wa ? (
                    <a href={wa} target="_blank" rel="noreferrer"
                      className="rounded-lg p-2 text-muted-foreground transition hover:bg-emerald-500/10 hover:text-emerald-500"
                      aria-label="WhatsApp"><MessageCircle className="h-4 w-4" /></a>
                  ) : null; })()}
                  <button onClick={() => openEdit(f)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    aria-label="Editar"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setToDelete(f.id)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Excluir"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl">
          <DialogHeader><DialogTitle className="font-display text-xl">{form?.id ? "Editar freteiro" : "Novo freteiro"}</DialogTitle></DialogHeader>
          {form && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div>
                  <Label>Cidade</Label>
                  <Select value={form.city_id} onValueChange={(v) => setForm({ ...form, city_id: v })}>
                    <SelectTrigger className="bg-muted/20 border-border text-foreground rounded-lg"><SelectValue /></SelectTrigger>

                    <SelectContent className="bg-popover border-border text-foreground">

                      {cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Valor do frete (R$)</Label>
                  <Input inputMode="decimal" value={form.freight_value} onChange={(e) => setForm({ ...form, freight_value: e.target.value })} className="bg-muted/20 border-border text-foreground rounded-lg" />
                </div>
                <div>
                  <Label>Tipo</Label>
                  <Select value={form.freight_type} onValueChange={(v: CompFreightType) => setForm({ ...form, freight_type: v })}>
                    <SelectTrigger className="bg-muted/20 border-border text-foreground rounded-lg"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-popover border-border text-foreground">

                      <SelectItem value="fixed">Fixo</SelectItem>
                      <SelectItem value="per_product">Por produto</SelectItem>
                      <SelectItem value="per_order">Por pedido</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div><Label>WhatsApp (opcional)</Label><Input placeholder="(00) 00000-0000" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></div>
              <div><Label>Observações</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/5 px-4 py-3">
                <div>
                  <div className="text-sm font-medium">Ativo</div>
                  <div className="text-[11px] text-muted-foreground">Só freteiros ativos aparecem no comparador.</div>
                </div>
                <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)} className="rounded-md border-border text-muted-foreground hover:bg-accent hover:text-foreground">Cancelar</Button>
            <Button onClick={doSave} className="bg-primary hover:bg-primary/90 text-white border-none font-bold shadow-lg rounded-md">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir freteiro?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doRemove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
