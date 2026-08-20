import { useMemo, useState } from "react";
import { MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useCompCities, useCompCityMutations, useCompStores, useCompFreighters,
} from "@/hooks/useComparator";
import { QueryStatusBanner } from "./QueryStatusBanner";

export function CitiesSection() {
  const citiesQ = useCompCities();
  const storesQ = useCompStores();
  const freightersQ = useCompFreighters();
  const cities = citiesQ.data ?? [];
  const stores = storesQ.data ?? [];
  const freighters = freightersQ.data ?? [];
  const { create, update, remove } = useCompCityMutations();


  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const storeCount = new Map<string, number>();
    for (const st of stores) storeCount.set(st.city_id, (storeCount.get(st.city_id) ?? 0) + 1);
    const freCount = new Map<string, number>();
    for (const f of freighters) freCount.set(f.city_id, (freCount.get(f.city_id) ?? 0) + 1);
    return cities
      .filter((c) => (s ? c.name.toLowerCase().includes(s) : true))
      .map((c) => ({ ...c, stores: storeCount.get(c.id) ?? 0, freighters: freCount.get(c.id) ?? 0 }));
  }, [cities, stores, freighters, q]);

  const doCreate = async () => {
    const v = name.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    if (cities.some((c) => c.name.toLowerCase() === v.toLowerCase())) return toast.error("Já existe");
    await create.mutateAsync(v);
    toast.success("Cidade criada");
    setCreating(false); setName("");
  };

  const doUpdate = async () => {
    if (!editing) return;
    const v = editing.name.trim();
    if (v.length < 2) return toast.error("Nome muito curto");
    await update.mutateAsync({ id: editing.id, name: v });
    toast.success("Cidade atualizada");
    setEditing(null);
  };

  const doRemove = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete);
    toast.success("Cidade excluída");
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <QueryStatusBanner
        queries={[
          { label: "Cidades", query: citiesQ },
          { label: "Lojas", query: storesQ },
          { label: "Freteiros", query: freightersQ },
        ]}
      />

      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar cidades..." className="h-9 border-border bg-muted/20 text-foreground placeholder:text-muted-foreground focus:bg-muted/30 pl-9 text-sm rounded-lg" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{rows.length} cidades</span>
          <Button onClick={() => { setCreating(true); setName(""); }} className="h-9 bg-primary hover:bg-primary/90 text-white border-none shadow-lg font-bold rounded-md">
            <Plus className="mr-1.5 h-4 w-4" /> Nova cidade
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden !bg-card !border-border !rounded-lg">
        {citiesQ.isLoading ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">Carregando cidades…</div>
        ) : citiesQ.isError ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">Erro ao carregar. Tente novamente acima.</div>
        ) : rows.length === 0 ? (
          <div className="p-6 sm:p-12 text-center text-sm text-muted-foreground">
            {q.trim() ? "Nenhuma cidade encontrada para a busca." : "Nenhuma cidade cadastrada."}
          </div>

        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-secondary/40">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted/20 text-muted-foreground border border-border shadow-sm">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">{r.name}</div>
                    <div className="num mt-0.5 text-[11px] text-muted-foreground">
                      {r.stores} {r.stores === 1 ? "loja" : "lojas"} · {r.freighters} {r.freighters === 1 ? "freteiro" : "freteiros"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <button onClick={() => setEditing({ id: r.id, name: r.name })}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    aria-label="Renomear"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setToDelete(r.id)}
                    className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Excluir"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl">

          <DialogHeader><DialogTitle className="font-display text-xl">Nova cidade</DialogTitle></DialogHeader>
          <div><Label>Nome</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Guaíra" className="bg-muted/20 border-border text-foreground rounded-lg" /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)} className="rounded-md border-border text-muted-foreground hover:bg-accent hover:text-foreground">Cancelar</Button>
            <Button onClick={doCreate} className="bg-primary hover:bg-primary/90 text-white border-none font-bold shadow-lg rounded-md">Criar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="admin-shell-content bg-card border-border rounded-lg shadow-2xl">
          <DialogHeader><DialogTitle className="font-display text-xl">Editar cidade</DialogTitle></DialogHeader>
          <div>
            <Label>Nome</Label>
            <Input value={editing?.name ?? ""} onChange={(e) => setEditing(editing ? { ...editing, name: e.target.value } : null)} className="bg-muted/20 border-border text-foreground rounded-lg" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} className="rounded-md border-border text-muted-foreground hover:bg-accent hover:text-foreground">Cancelar</Button>
            <Button onClick={doUpdate} className="bg-primary hover:bg-primary/90 text-white border-none font-bold shadow-lg rounded-md">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cidade?</AlertDialogTitle>
            <AlertDialogDescription>Todas as lojas e freteiros vinculados serão excluídos junto.</AlertDialogDescription>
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
