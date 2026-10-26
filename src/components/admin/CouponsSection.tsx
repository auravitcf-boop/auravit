import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCoupons, useCouponMutations } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import type { Coupon } from "@/services/db";

const TYPES: { id: Coupon["type"]; label: string }[] = [
  { id: "percent", label: "Desconto %" },
  { id: "amount", label: "Desconto R$" },
  { id: "free_shipping", label: "Frete grátis" },
];

const SCOPES: { id: Coupon["deliveryScope"]; label: string }[] = [
  { id: "any", label: "Qualquer entrega" },
  { id: "motoboy", label: "Só motoboy" },
  { id: "carrier", label: "Só transportadora" },
];

const describe = (c: Coupon) => {
  const base = c.type === "free_shipping" ? "Frete grátis" : c.type === "amount" ? `${brl(c.value)} de desconto` : `${c.value}% de desconto`;
  const extra = [
    c.minSubtotal ? `mín. ${brl(c.minSubtotal)}` : null,
    c.deliveryScope === "motoboy" ? "só motoboy" : c.deliveryScope === "carrier" ? "só transportadora" : null,
  ].filter(Boolean);
  return [base, ...extra].join(" · ");
};

export function CouponsSection() {
  const { data: coupons = [], isLoading } = useCoupons();
  const { upsert, remove } = useCouponMutations();
  const [code, setCode] = useState("");
  const [type, setType] = useState<Coupon["type"]>("percent");
  const [value, setValue] = useState("");
  const [unlimited, setUnlimited] = useState(true);
  const [maxUses, setMaxUses] = useState("");
  const [minSubtotal, setMinSubtotal] = useState("");
  const [scope, setScope] = useState<Coupon["deliveryScope"]>("any");

  const add = async () => {
    const c = code.trim();
    const v = Number(value.replace(",", ".")) || 0;
    if (c.length < 3) return toast.error("Informe um código com pelo menos 3 caracteres.");
    if (type !== "free_shipping" && v <= 0) return toast.error("Informe o valor do desconto.");
    if (type === "percent" && v > 100) return toast.error("A porcentagem máxima é 100%.");
    const m = unlimited ? null : Math.floor(Number(maxUses));
    if (!unlimited && (!m || m < 1)) return toast.error("Informe a quantidade de usos.");
    const min = Number(minSubtotal.replace(/\./g, "").replace(",", ".")) || 0;
    try {
      await upsert.mutateAsync({ code: c, type, value: type === "free_shipping" ? 0 : v, maxUses: m, active: true, minSubtotal: min > 0 ? min : null, deliveryScope: scope });
      setCode(""); setValue(""); setMaxUses(""); setMinSubtotal(""); setScope("any");
      toast.success("Cupom criado!");
    } catch (e: any) {
      toast.error(String(e?.message ?? "").includes("duplicate") ? "Já existe um cupom com esse código." : "Não foi possível criar o cupom.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-lg border border-border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Código</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Ex: BEMVINDO10" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Tipo</Label>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-border p-1">
              {TYPES.map((t) => (
                <button key={t.id} type="button" onClick={() => setType(t.id)}
                  className={`rounded-md px-2 py-1.5 text-xs font-semibold ${type === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {type !== "free_shipping" && (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Valor ({type === "percent" ? "%" : "R$"})</Label>
              <Input type="number" value={value} onChange={(e) => setValue(e.target.value)} placeholder={type === "percent" ? "10" : "20,00"} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Quantidade de uso</Label>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Switch checked={unlimited} onCheckedChange={setUnlimited} />
                <span className="text-xs text-foreground">Ilimitado</span>
              </div>
              {!unlimited && <Input type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Ex: 50" className="h-9" />}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Valor mínimo da compra (opcional)</Label>
            <Input inputMode="decimal" value={minSubtotal} onChange={(e) => setMinSubtotal(e.target.value)} placeholder="Ex: 500,00" />
            <p className="text-[11px] text-muted-foreground">Conta só os produtos, sem o frete.</p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Vale para</Label>
            <div className="grid grid-cols-1 gap-1 rounded-lg border border-border p-1 sm:grid-cols-3">
              {SCOPES.map((t) => (
                <button key={t.id} type="button" aria-pressed={scope === t.id} onClick={() => setScope(t.id)}
                  className={`rounded-md px-2 py-1.5 text-xs font-semibold ${scope === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={add} disabled={upsert.isPending} className="gap-2 font-bold">
            {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Criar cupom
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : coupons.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">Nenhum cupom criado.</p>
        ) : coupons.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="font-mono text-sm font-bold text-foreground">{c.code}</div>
              <div className="text-xs text-muted-foreground">
                {describe(c)} · {c.maxUses ? `${c.usedCount} de ${c.maxUses} usos` : `${c.usedCount} usos · ilimitado`}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={c.active} onCheckedChange={(v) => upsert.mutate({ id: c.id, active: v })} />
              <span className="w-12 text-[10px] font-bold uppercase text-muted-foreground">{c.active ? "Ativo" : "Pausado"}</span>
            </div>
            <Button variant="ghost" size="icon" aria-label="Excluir cupom"
              onClick={() => { if (confirm(`Excluir o cupom ${c.code}?`)) remove.mutate(c.id); }}
              className="h-8 w-8 text-destructive/70 hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
