import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronsUp, GripVertical, Package } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setProductOrder } from "@/services/db";
import type { Product } from "@/types";
import { cn } from "@/lib/utils";

/**
 * Ordem da vitrine: o admin arrasta (pela alça, funciona no celular) ou usa as setas.
 * Lista só o que aparece na loja; os ocultos mantêm a posição deles depois dos visíveis.
 */
export function CatalogOrderDialog({
  open,
  onOpenChange,
  products,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Todos os produtos, já na ordem atual da loja. */
  products: Product[];
}) {
  const qc = useQueryClient();
  const [list, setList] = useState<Product[]>([]);
  const [saving, setSaving] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());

  useEffect(() => {
    if (open) setList(products.filter((p) => p.publicVisible));
    // só ao abrir: enquanto o admin arruma, a lista não muda por baixo dele
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const original = products.filter((p) => p.publicVisible).map((p) => p.id).join();
  const changed = list.map((p) => p.id).join() !== original;

  const move = (from: number, to: number) =>
    setList((l) => {
      if (to < 0 || to >= l.length || from === to) return l;
      const next = [...l];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  const onPointerDown = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragId(id);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragId) return;
    const from = list.findIndex((p) => p.id === dragId);
    // posição de destino: quantas linhas (sem contar a arrastada) têm o meio acima do dedo
    let to = 0;
    list.forEach((p) => {
      if (p.id === dragId) return;
      const r = rows.current.get(p.id)?.getBoundingClientRect();
      if (r && e.clientY > r.top + r.height / 2) to++;
    });
    if (to !== from) move(from, to);
  };
  const endDrag = () => setDragId(null);

  const save = async () => {
    setSaving(true);
    try {
      const visibleIds = list.map((p) => p.id);
      const hiddenIds = products.filter((p) => !p.publicVisible).map((p) => p.id);
      await setProductOrder([...visibleIds, ...hiddenIds]);
      await qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Ordem da loja salva");
      onOpenChange(false);
    } catch {
      toast.error("Não foi possível salvar a ordem. Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="flex max-h-[90vh] max-w-lg flex-col gap-0 rounded-xl border-border bg-popover p-0">
        <DialogHeader className="border-b border-border px-5 pb-3 pt-5">
          <DialogTitle className="text-left text-lg font-extrabold">Ordem na loja</DialogTitle>
          <p className="text-left text-[13px] text-muted-foreground">
            Arraste pela alça <GripVertical className="inline h-3.5 w-3.5 align-[-2px]" /> ou use as setas. O
            primeiro aparece primeiro no catálogo.
          </p>
        </DialogHeader>

        <ol className="custom-scrollbar min-h-0 flex-1 overflow-auto px-3 py-2" onPointerMove={onPointerMove}>
          {list.length === 0 && (
            <li className="px-2 py-8 text-center text-sm text-muted-foreground">Nenhum produto visível na loja.</li>
          )}
          {list.map((p, i) => (
            <li
              key={p.id}
              ref={(el) => {
                if (el) rows.current.set(p.id, el);
                else rows.current.delete(p.id);
              }}
              className={cn(
                "flex select-none items-center gap-2.5 rounded-[10px] px-1.5 py-1.5 transition-colors",
                dragId === p.id ? "bg-primary/15 ring-1 ring-primary/40" : "hover:bg-white/[0.03]",
              )}
            >
              <button
                type="button"
                aria-label={`Arrastar ${p.name}`}
                onPointerDown={(e) => onPointerDown(e, p.id)}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className="grid h-10 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:text-foreground active:cursor-grabbing"
              >
                <GripVertical className="h-5 w-5" />
              </button>
              <span className="num w-6 shrink-0 text-right text-xs font-bold text-muted-foreground">{i + 1}</span>
              {p.image ? (
                <img src={p.image} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-0.5" />
              ) : (
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                  <Package className="h-4 w-4" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-foreground">{p.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{p.category || "Sem categoria"}</span>
              </span>
              <span className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={() => move(i, 0)}
                  disabled={i === 0}
                  aria-label={`Levar ${p.name} para o topo`}
                  title="Levar para o topo"
                  className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25"
                >
                  <ChevronsUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  aria-label={`Subir ${p.name}`}
                  className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, i + 1)}
                  disabled={i === list.length - 1}
                  aria-label={`Descer ${p.name}`}
                  className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </span>
            </li>
          ))}
        </ol>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving} className="rounded-[10px]">
            Cancelar
          </Button>
          <Button onClick={save} disabled={!changed || saving} className="rounded-[10px] font-bold">
            {saving ? "Salvando..." : "Salvar ordem"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
