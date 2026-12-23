import { ConfirmDeleteButton } from "@/components/admin/ConfirmDeleteButton";
import { friendlyError } from "@/utils/validation";
import { useState } from "react";
import { Package, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useCarriers, useCarrierMutations } from "@/hooks/useDb";
import type { Carrier } from "@/services/db";

const FIELD = "bg-input border-border text-foreground placeholder:text-muted-foreground/50";

function CarrierRow({ c }: { c: Carrier }) {
  const { upsert, remove } = useCarrierMutations();
  const [name, setName] = useState(c.name);
  const [fee, setFee] = useState(String(c.fee));
  const dirty = name !== c.name || Number(fee) !== c.fee;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
      <Input value={name} onChange={(e) => setName(e.target.value)} className={`${FIELD} h-9 flex-1 min-w-[140px]`} aria-label="Nome da transportadora" />
      <div className="relative w-32">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
        <Input type="number" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} className={`${FIELD} h-9 pl-9 text-right`} aria-label="Valor fixo" />
      </div>
      <Switch checked={c.active} onCheckedChange={(v) => upsert.mutate({ ...c, active: v })} aria-label="Ativa" />
      <Button size="icon" variant="ghost" className="h-9 w-9" disabled={!dirty || upsert.isPending} aria-label="Salvar"
        onClick={() => upsert.mutate({ ...c, name, fee: Number(fee) || 0 }, { onSuccess: () => toast.success("Transportadora atualizada") })}>
        <Save className="h-4 w-4" />
      </Button>
      <ConfirmDeleteButton
        label={`Excluir ${c.name}`}
        onConfirm={() => remove.mutate(c.id, { onSuccess: () => toast.success("Transportadora excluída"), onError: (e) => toast.error(friendlyError(e, "Não foi possível excluir.")) })}
        className="tap grid h-9 w-9 shrink-0 place-items-center rounded-md text-destructive transition hover:bg-destructive/10"
      />
    </div>
  );
}

export function CarriersSection() {
  const { data: carriers = [] } = useCarriers();
  const { upsert } = useCarrierMutations();
  const [name, setName] = useState("");
  const [fee, setFee] = useState("");

  const add = () => {
    if (!name.trim()) return toast.error("Informe o nome da transportadora");
    upsert.mutate({ name, fee: Number(fee) || 0 }, {
      onSuccess: () => { setName(""); setFee(""); toast.success("Transportadora adicionada"); },
      onError: (e: any) => toast.error(friendlyError(e, "Falha ao salvar")),
    });
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card/50 p-6">
      <div className="flex items-center gap-2">
        <Package className="h-4 w-4 text-primary" />
        <h4 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Transportadoras · valor fixo</h4>
      </div>
      <p className="text-xs text-muted-foreground">Cada transportadora tem um valor fixo, independente da cidade.</p>
      <div className="flex flex-wrap gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da transportadora" className={`${FIELD} h-10 flex-1 min-w-[160px]`} />
        <Input type="number" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="Valor (R$)" className={`${FIELD} h-10 w-32`} />
        <Button onClick={add} disabled={upsert.isPending} className="h-10"><Plus className="mr-2 h-4 w-4" />Adicionar</Button>
      </div>
      <div className="space-y-2">
        {carriers.length === 0 ? <p className="text-xs text-muted-foreground">Nenhuma transportadora cadastrada.</p> : carriers.map((c) => <CarrierRow key={c.id + c.fee + c.name} c={c} />)}
      </div>
    </div>
  );
}
