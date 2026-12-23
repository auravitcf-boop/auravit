import { ConfirmDeleteButton } from "@/components/admin/ConfirmDeleteButton";
import { friendlyError } from "@/utils/validation";
import { useState } from "react";
import { toast } from "sonner";
import { Merge, EyeOff } from "lucide-react";
import type { Client } from "@/types";
import { digitsOnly, formatPersonName, maskPhone } from "@/utils/format";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useClientMutations, useDuplicateMutations } from "@/hooks/useDb";

export type DuplicateGroup = { key: string; reason: string; clients: Client[] };

/** Agrupa clientes com o mesmo WhatsApp (últimos 8 dígitos) ou mesmo nome padronizado. */
export function findDuplicateGroups(clients: Client[], ignored: string[]): DuplicateGroup[] {
  const ignoredSet = new Set(ignored);
  const groups: DuplicateGroup[] = [];
  const seen = new Set<string>();
  const add = (map: Map<string, Client[]>, prefix: string, reason: string) => {
    for (const [k, list] of map) {
      if (list.length < 2) continue;
      const ids = list.map((c) => c.id).sort();
      const key = `${prefix}:${k}:${ids.join(",")}`;
      const sig = ids.join(",");
      if (ignoredSet.has(key) || seen.has(sig)) continue;
      seen.add(sig);
      groups.push({ key, reason, clients: list });
    }
  };
  const byPhone = new Map<string, Client[]>();
  const byName = new Map<string, Client[]>();
  for (const c of clients) {
    const d = digitsOnly(c.whatsapp || "");
    if (d.length >= 8) {
      const t = d.slice(-8);
      byPhone.set(t, [...(byPhone.get(t) ?? []), c]);
    }
    const n = formatPersonName(c.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (n.length >= 3) byName.set(n, [...(byName.get(n) ?? []), c]);
  }
  add(byPhone, "phone", "Mesmo WhatsApp");
  add(byName, "name", "Mesmo nome");
  return groups;
}

export function DuplicateClientsDialog({ open, onClose, groups }: { open: boolean; onClose: () => void; groups: DuplicateGroup[] }) {
  const { ignore, merge } = useDuplicateMutations();
  const { remove } = useClientMutations();
  const [primary, setPrimary] = useState<Record<string, string>>({});

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Clientes duplicados ({groups.length})</DialogTitle>
        </DialogHeader>
        {groups.length === 0 && <p className="text-sm text-muted-foreground">Nenhum cliente duplicado.</p>}
        <div className="space-y-4">
          {groups.map((g) => {
            const primaryId = primary[g.key] ?? g.clients[0].id;
            return (
              <div key={g.key} className="rounded-xl border border-border bg-card p-4">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-amber-500">{g.reason}</p>
                <div className="space-y-2">
                  {g.clients.map((c) => (
                    <label key={c.id} className="flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2">
                      <input type="radio" name={g.key} checked={primaryId === c.id} onChange={() => setPrimary((p) => ({ ...p, [g.key]: c.id }))} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{c.name}</p>
                        <p className="text-xs text-muted-foreground">{maskPhone(c.whatsapp)} {c.city ? `· ${c.city}` : ""} {c.email ? `· ${c.email}` : ""}</p>
                      </div>
                      {primaryId === c.id && <span className="text-[10px] font-bold uppercase text-primary">Principal</span>}
                      <ConfirmDeleteButton
                        label={`Excluir ${c.name}`}
                        onConfirm={() => remove.mutate(c.id, { onSuccess: () => toast.success("Cliente excluído"), onError: (err: any) => toast.error(friendlyError(err, "Falha ao excluir")) })}
                        className="tap grid h-8 w-8 shrink-0 place-items-center rounded-md text-destructive transition hover:bg-destructive/10"
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <Button variant="outline" size="sm" disabled={ignore.isPending}
                    onClick={() => ignore.mutate(g.key, { onSuccess: () => toast.success("Grupo ignorado") })}>
                    <EyeOff className="mr-2 h-4 w-4" /> Ignorar
                  </Button>
                  <Button size="sm" disabled={merge.isPending}
                    onClick={() => {
                      const p = g.clients.find((c) => c.id === primaryId)!;
                      merge.mutate({ primary: p, others: g.clients.filter((c) => c.id !== primaryId) }, {
                        onSuccess: () => toast.success(`Clientes combinados em ${p.name}`),
                        onError: (err: any) => toast.error(friendlyError(err, "Falha ao combinar")),
                      });
                    }}>
                    <Merge className="mr-2 h-4 w-4" /> Combinar
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
