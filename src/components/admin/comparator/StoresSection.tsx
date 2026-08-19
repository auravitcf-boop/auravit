import { useMemo, useState } from "react";
import { ExternalLink, MessageCircle, Pencil, Plus, Search, Store as StoreIcon, Trash2 } from "lucide-react";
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
  useCompCities, useCompStores, useCompStoreMutations,
} from "@/hooks/useComparator";
import { QueryStatusBanner } from "./QueryStatusBanner";

import type { CompStore } from "@/services/comparator";
import { waLink } from "@/utils/format";

function normalizeUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  const t = u.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

type Form = { id?: string; name: string; city_id: string; notes: string; whatsapp: string; website: string; active: boolean };
const emptyForm: Form = { name: "", city_id: "", notes: "", whatsapp: "", website: "", active: true };

export function StoresSection() {
  const citiesQ = useCompCities();
  const storesQ = useCompStores();
  const cities = citiesQ.data ?? [];
  const stores = storesQ.data ?? [];
  const { upsert, remove } = useCompStoreMutations();


  const [q, setQ] = useState("");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [form, setForm] = useState<Form | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);

  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c.name])), [cities]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return stores
      .filter((st) => (cityFilter === "all" ? true : st.city_id === cityFilter))
      .filter((st) => (s ? st.name.toLowerCase().includes(s) : true));
  }, [stores, q, cityFilter]);

  const openNew = () => {
    if (cities.length === 0) return toast.error("Cadastre uma cidade antes");
    setForm({ ...emptyForm, city_id: cities[0].id });
  };
  const openEdit = (st: CompStore) => setForm({
    id: st.id, name: st.name, city_id: st.city_id, notes: st.notes ?? "",
    whatsapp: st.whatsapp ?? "", website: st.website ?? "", active: st.active,
  });

  const doSave = async () => {
    if (!form) return;
    if (form.name.trim().length < 2) return toast.error("Nome muito curto");
    if (!form.city_id) return toast.error("Selecione a cidade");
    await upsert.mutateAsync({
      id: form.id, name: form.name.trim(), city_id: form.city_id,
      notes: form.notes.trim() || null,
      whatsapp: form.whatsapp.trim() || null,
      website: form.website.trim() || null,
      active: form.active,
    });
    toast.success(form.id ? "Loja atualizada" : "Loja criada");
    setForm(null);
  };
  const doRemove = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete);
    toast.success("Loja excluída");
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <QueryStatusBanner
        queries={[
          { label: "Cidades", query: citiesQ },
          { label: "Lojas", query: storesQ },
        ]}
      />

      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar lojas..." className="h-9 border-white/10 bg-white/5 text-[#f1f3f5] placeholder:text-[#8b9198] focus:bg-white/10 pl-9 text-sm" />
        </div>
        <Select value={cityFilter} onValueChange={setCityFilter}>
          <SelectTrigger className="h-9 w-40 border-white/10 bg-white/5 text-sm text-white">
            <SelectValue placeholder="Cidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as cidades</SelectItem>
            {cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{rows.length} lojas</span>
          <Button onClick={openNew} className="h-9 bg-white/10 hover:bg-white/15 text-white border border-white/10 shadow-lg">
            <Plus className="mr-1.5 h-4 w-4" /> Nova loja
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden">
        {storesQ.isLoading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Carregando lojas…</div>
        ) : storesQ.isError ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Erro ao carregar. Tente novamente acima.</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            {q.trim() || cityFilter !== "all" ? "Nenhuma loja para os filtros atuais." : "Nenhuma loja cadastrada."}
          </div>

        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((st) => (
              <li key={st.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-secondary/40">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${st.active ? "bg-white/10 text-white" : "bg-white/5 text-white/40"}`}>
                    <StoreIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="truncate text-sm font-semibold text-foreground">{st.name}</div>
                      {!st.active && <span className="chip text-[10px]">Inativa</span>}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {cityMap.get(st.city_id) ?? "—"} {st.notes ? `· ${st.notes}` : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  {(() => { const wa = waLink(st.whatsapp); return wa ? (
                    <a href={wa} target="_blank" rel="noreferrer"
                      className="rounded-lg p-2 text-muted-foreground transition hover:bg-emerald-50 hover:text-emerald-600"
                      aria-label="WhatsApp"><MessageCircle className="h-4 w-4" /></a>
                  ) : null; })()}
                  {(() => { const site = normalizeUrl(st.website); return site ? (
                    <a href={site} target="_blank" rel="noreferrer"
                      className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-primary"
                      aria-label="Site"><ExternalLink className="h-4 w-4" /></a>
                  ) : null; })()}
                  <button onClick={() => openEdit(st)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-primary"
                    aria-label="Editar"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setToDelete(st.id)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-red-50 hover:text-destructive"
                    aria-label="Excluir"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="p-6 border-b border-[#282D33] bg-[#0D0F12]">
            <DialogTitle className="text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <StoreIcon className="h-5 w-5 text-[#3B82F6]" />
              {form?.id ? "Editar loja" : "Nova loja"}
            </DialogTitle>
          </DialogHeader>
          {form && (
            <div className="p-6 space-y-5 bg-[#0D0F12]">
              <div className="space-y-1.5"><Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519]" /></div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Cidade</Label>
                <Select value={form.city_id} onValueChange={(v) => setForm({ ...form, city_id: v })}>
                  <SelectTrigger className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519]"><SelectValue placeholder="Selecione…" /></SelectTrigger>
                  <SelectContent className="bg-[#191D22] border-[#282D33] rounded-md p-1 shadow-2xl">
                    {cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5"><Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">WhatsApp (opcional)</Label><Input placeholder="(00) 00000-0000" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519]" /></div>
                <div className="space-y-1.5"><Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Site (opcional)</Label><Input placeholder="https://…" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519]" /></div>
              </div>
              <div className="space-y-1.5"><Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Observações</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519]" /></div>
              <div className="flex items-center justify-between rounded-md border border-[#282D33] bg-[#121519] px-4 py-3">
                <div>
                  <div className="text-sm font-bold text-[#F1F3F5]">Ativa</div>
                  <div className="text-[10px] text-[#737A84]">Só lojas ativas aparecem no comparador.</div>
                </div>
                <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              </div>
            </div>
          )}
          <DialogFooter className="bg-[#0D0F12] border-t border-[#282D33] p-6 flex justify-between items-center gap-3">
            <Button variant="ghost" onClick={() => setForm(null)} className="h-10 rounded-md text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22]">Cancelar</Button>
            <Button onClick={doSave} className="h-10 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md px-10 transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20">Salvar loja</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir loja?</AlertDialogTitle>
            <AlertDialogDescription>Todos os preços cadastrados nessa loja serão apagados.</AlertDialogDescription>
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
