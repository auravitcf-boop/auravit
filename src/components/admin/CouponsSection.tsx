import { useState } from "react";
import type React from "react";
import { Bike, DollarSign, FileText, Globe, Loader2, Percent, Plus, Repeat, ShoppingCart, Ticket, Trash2, Truck } from "lucide-react";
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

  const v = Number(value.replace(",", ".")) || 0;
  const min = Number(minSubtotal.replace(/\./g, "").replace(",", ".")) || 0;
  const typeText = type === "free_shipping" ? "Frete grátis" : type === "amount" ? `${v > 0 ? brl(v) : "R$ —"} de desconto` : `${v > 0 ? v : "—"}% de desconto`;
  const scopeText = scope === "motoboy" ? "só motoboy" : scope === "carrier" ? "só transportadora" : "qualquer entrega";
  const limitText = unlimited ? "uso ilimitado" : `${Number(maxUses) || "—"} usos`;
  const sentence = `${typeText}${min > 0 ? ` em compras a partir de ${brl(min)}` : ""}, ${scopeText}, ${limitText}.`;

  const choice = (active: boolean) =>
    `flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${active ? "border-primary bg-primary/15 text-primary" : "border-border bg-muted/20 text-muted-foreground hover:text-foreground"}`;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <Step n={1} title="Código e tipo" subtitle="Defina o código e o tipo de desconto.">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Código do cupom</Label>
              <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="Ex: BEMVINDO10" className="h-11 rounded-xl font-mono" />
              <p className="text-[11px] text-muted-foreground">Letras maiúsculas e números, sem espaços.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Tipo de desconto</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {TYPES.map((t) => {
                  const Icon = t.id === "percent" ? Percent : t.id === "amount" ? DollarSign : Truck;
                  return (
                    <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)} className={choice(type === t.id)}>
                      <Icon className="h-4 w-4 shrink-0" /> {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Step>

          <Step n={2} title="Valor e limite" subtitle="Quanto vale e quantas vezes pode ser usado.">
            <div className="grid gap-4 sm:grid-cols-2">
              {type !== "free_shipping" ? (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Valor do desconto ({type === "percent" ? "%" : "R$"})</Label>
                  <Input type="number" value={value} onChange={(e) => setValue(e.target.value)} placeholder={type === "percent" ? "10" : "20,00"} className="h-11 rounded-xl" />
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-muted/30 p-3 text-xs text-muted-foreground">
                  <Truck className="h-4 w-4 shrink-0 text-primary" /> O frete sai de graça para o cliente.
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Limite de uso</Label>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <Switch checked={unlimited} onCheckedChange={setUnlimited} />
                  <span className="text-sm font-medium text-foreground">Uso ilimitado</span>
                </label>
                {!unlimited && <Input type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Quantos usos? Ex: 50" className="h-11 rounded-xl" />}
              </div>
            </div>
          </Step>

          <Step n={3} title="Regras" subtitle="Quando o cupom pode ser usado.">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Compra mínima (opcional)</Label>
              <Input inputMode="decimal" value={minSubtotal} onChange={(e) => setMinSubtotal(e.target.value)} placeholder="Ex: 500,00" className="h-11 rounded-xl" />
              <p className="text-[11px] text-muted-foreground">Conta só os produtos, sem o frete.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Vale para</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SCOPES.map((t) => {
                  const Icon = t.id === "motoboy" ? Bike : t.id === "carrier" ? Truck : Globe;
                  return (
                    <button key={t.id} type="button" aria-pressed={scope === t.id} onClick={() => setScope(t.id)} className={choice(scope === t.id)}>
                      <Icon className="h-4 w-4 shrink-0" /> {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Step>
        </div>

        <aside className="space-y-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-0">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><FileText className="h-5 w-5" /></div>
            <div>
              <h3 className="font-bold text-foreground">Resumo do cupom</h3>
              <p className="text-xs text-muted-foreground">Como ele será aplicado.</p>
            </div>
          </div>
          <div className="flex gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4">
            <Ticket className="h-5 w-5 shrink-0 text-primary" />
            <p className="text-sm font-semibold leading-relaxed text-foreground">
              {code && <span className="font-mono text-primary">{code}: </span>}{sentence}
            </p>
          </div>
          <dl className="space-y-2.5 text-sm">
            <Row icon={Percent} label="Tipo" value={TYPES.find((t) => t.id === type)?.label ?? ""} />
            {type !== "free_shipping" && <Row icon={DollarSign} label="Valor" value={v > 0 ? (type === "percent" ? `${v}%` : brl(v)) : "—"} />}
            <Row icon={ShoppingCart} label="Compra mínima" value={min > 0 ? brl(min) : "Sem mínimo"} />
            <Row icon={Truck} label="Entrega" value={SCOPES.find((s) => s.id === scope)?.label ?? ""} />
            <Row icon={Repeat} label="Limite" value={unlimited ? "Ilimitado" : `${Number(maxUses) || "—"} usos`} />
          </dl>
          <Button onClick={add} disabled={upsert.isPending} className="h-12 w-full gap-2 rounded-xl font-bold">
            {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Criar cupom
          </Button>
        </aside>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-foreground">Cupons criados</h3>
        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : coupons.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">Nenhum cupom criado.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((c) => (
              <div key={c.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 break-all rounded-lg bg-muted/40 px-2.5 py-1 font-mono text-sm font-bold text-foreground">{c.code}</span>
                  <Button variant="ghost" size="icon" aria-label="Excluir cupom"
                    onClick={() => { if (confirm(`Excluir o cupom ${c.code}?`)) remove.mutate(c.id); }}
                    className="h-8 w-8 shrink-0 text-destructive/70 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{describe(c)}</p>
                <div className="mt-auto flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{c.maxUses ? `${c.usedCount} de ${c.maxUses} usos` : `${c.usedCount} usos · ilimitado`}</span>
                  <label className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">{c.active ? "Ativo" : "Pausado"}</span>
                    <Switch checked={c.active} onCheckedChange={(on) => upsert.mutate({ id: c.id, active: on })} />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Step({ n, title, subtitle, children }: { n: number; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</div>
        <div className="min-w-0">
          <h3 className="font-bold text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Row({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-muted-foreground"><Icon className="h-4 w-4 text-primary" /> {label}</dt>
      <dd className="text-right font-semibold text-foreground">{value}</dd>
    </div>
  );
}
