import { useEffect, useMemo, useState } from "react";
import { GalleryHorizontal, LayoutList, Package } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";
import type { Product } from "@/types";

/**
 * Onde cada categoria aparece na loja. São duas chaves independentes:
 * o carrossel da categoria em "Todos" e a aba dela no menu de categorias.
 * Esconder uma não mexe na outra, e nenhuma esconde os produtos (busca e página continuam).
 */
export function CatalogCategoriesDialog({
  open,
  onOpenChange,
  products,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  products: Product[];
}) {
  const { data: settings } = useAppSettings();
  const { update } = useSettingsMutations();
  const [hiddenRows, setHiddenRows] = useState<string[]>([]);
  const [hiddenTabs, setHiddenTabs] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setHiddenRows(settings?.catalogHiddenRows ?? []);
    setHiddenTabs(settings?.catalogHiddenTabs ?? []);
    // só ao abrir: enquanto o admin escolhe, nada muda por baixo dele
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Categorias com produto visível na loja, com quantos produtos cada uma tem. */
  const categories = useMemo(() => {
    const count = new Map<string, number>();
    for (const p of products) {
      if (!p.publicVisible || !p.category) continue;
      count.set(p.category, (count.get(p.category) ?? 0) + 1);
    }
    return [...count.entries()];
  }, [products]);

  const same = (a: string[], b: string[] = []) => [...a].sort().join("|") === [...b].sort().join("|");
  const changed = !same(hiddenRows, settings?.catalogHiddenRows) || !same(hiddenTabs, settings?.catalogHiddenTabs);

  const toggle = (set: React.Dispatch<React.SetStateAction<string[]>>, cat: string, show: boolean) =>
    set((l) => (show ? l.filter((c) => c !== cat) : [...l.filter((c) => c !== cat), cat]));

  const save = () =>
    update.mutate(
      { catalogHiddenRows: hiddenRows, catalogHiddenTabs: hiddenTabs },
      {
        onSuccess: () => {
          toast.success("Categorias da loja salvas");
          onOpenChange(false);
        },
        onError: () => toast.error("Não foi possível salvar. Tente de novo."),
      },
    );

  return (
    <Dialog open={open} onOpenChange={(v) => !update.isPending && onOpenChange(v)}>
      <DialogContent className="flex max-h-[90vh] max-w-lg flex-col gap-0 rounded-xl border-border bg-popover p-0">
        <DialogHeader className="border-b border-border px-5 pb-3 pt-5">
          <DialogTitle className="text-left text-lg font-extrabold">Categorias na loja</DialogTitle>
          <p className="text-left text-[13px] leading-relaxed text-muted-foreground">
            Escolha onde cada categoria aparece. As duas chaves são independentes, e os produtos continuam na busca e
            na página deles.
          </p>
          <div className="grid gap-1.5 pt-2 text-[12.5px] text-muted-foreground">
            <span className="flex items-center gap-2">
              <GalleryHorizontal className="h-4 w-4 shrink-0 text-primary" />
              <span>
                <b className="font-bold text-foreground">Carrossel</b> — a linha da categoria em “Todos”.
              </span>
            </span>
            <span className="flex items-center gap-2">
              <LayoutList className="h-4 w-4 shrink-0 text-primary" />
              <span>
                <b className="font-bold text-foreground">Menu</b> — a aba da categoria na barra de categorias.
              </span>
            </span>
          </div>
        </DialogHeader>

        <div className="custom-scrollbar min-h-0 flex-1 overflow-auto px-3 py-2">
          {categories.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-muted-foreground">Nenhuma categoria com produto na loja.</p>
          ) : (
            <>
              <div className="grid grid-cols-[1fr_64px_64px] items-center gap-2 px-2 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                <span>Categoria</span>
                <span className="text-center">Carrossel</span>
                <span className="text-center">Menu</span>
              </div>
              <ul className="space-y-1">
                {categories.map(([cat, n]) => {
                  const inRows = !hiddenRows.includes(cat);
                  const inTabs = !hiddenTabs.includes(cat);
                  return (
                    <li
                      key={cat}
                      className="grid grid-cols-[1fr_64px_64px] items-center gap-2 rounded-[10px] px-2 py-2.5 transition-colors hover:bg-white/[0.03]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                          <Package className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-foreground">{cat}</span>
                          <span className="block text-xs text-muted-foreground">
                            {n} {n === 1 ? "produto" : "produtos"}
                            {!inRows && !inTabs ? " · escondida nos dois" : ""}
                          </span>
                        </span>
                      </span>
                      <span className="grid place-items-center">
                        <Switch
                          checked={inRows}
                          onCheckedChange={(v) => toggle(setHiddenRows, cat, v)}
                          aria-label={`Mostrar ${cat} como carrossel em Todos`}
                        />
                      </span>
                      <span className="grid place-items-center">
                        <Switch
                          checked={inTabs}
                          onCheckedChange={(v) => toggle(setHiddenTabs, cat, v)}
                          aria-label={`Mostrar ${cat} no menu de categorias`}
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={update.isPending}
            className="rounded-[10px]"
          >
            Cancelar
          </Button>
          <Button onClick={save} disabled={!changed || update.isPending || !settings} className="rounded-[10px] font-bold">
            {update.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
