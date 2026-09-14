import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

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
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { brl } from "@/utils/format";
import type { Expense, PaymentMethod } from "@/types";
import { PAYMENT_LABELS } from "@/types";
import { useExpenses, useExpenseMutations } from "@/hooks/useDb";

import { Textarea } from "@/components/ui/textarea";

const METHODS: PaymentMethod[] = ["pix", "cartao"];

const schema = z.object({
  item: z.string().trim().min(2, "Descreva o item").max(120),
  quantity: z.number().positive("Quantidade inválida"),
  unitValue: z.number().nonnegative("Valor inválido"),
  supplier: z.string().trim().max(120).optional().transform((v) => v ?? ""),
  paymentMethod: z.enum(["pix", "cartao", "dinheiro"]),
  purchasedAt: z.string().min(1),
  notes: z.string().max(400).optional().transform((v) => v ?? ""),
});

type Form = {
  item: string; quantity: string; unitValue: string;
  supplier: string; paymentMethod: PaymentMethod;
  purchasedAt: string; notes: string;
};

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = (): Form => ({
  item: "", quantity: "1", unitValue: "",
  supplier: "", paymentMethod: "pix",
  purchasedAt: today(), notes: "",
});

export function ExpensesTab() {

  const { data: expenses = [] } = useExpenses();
  const { upsert, remove } = useExpenseMutations();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [toDelete, setToDelete] = useState<Expense | null>(null);
  const [form, setForm] = useState<Form>(emptyForm());

  const filtered = useMemo(() => {
    if (!q.trim()) return expenses;
    return expenses.filter((e) =>
      `${e.item} ${e.supplier}`.toLowerCase().includes(q.toLowerCase()));
  }, [expenses, q]);

  const totalPeriod = filtered.reduce((s, e) => s + e.totalValue, 0);
  const monthTotal = useMemo(() => {
    const prefix = today().slice(0, 7);
    return expenses.filter((e) => e.purchasedAt?.startsWith(prefix)).reduce((s, e) => s + e.totalValue, 0);
  }, [expenses]);


  const openNew = () => { setEditing(null); setForm(emptyForm()); setOpen(true); };
  const openEdit = (e: Expense) => {
    setEditing(e);
    setForm({
      item: e.item, quantity: String(e.quantity), unitValue: String(e.unitValue),
      supplier: e.supplier, paymentMethod: e.paymentMethod,
      purchasedAt: e.purchasedAt, notes: e.notes ?? "",
    });
    setOpen(true);
  };

  const save = async () => {
    const parsed = schema.safeParse({
      ...form,
      quantity: Number(form.quantity.replace(",", ".")),
      unitValue: Number(form.unitValue.replace(",", ".")),
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Verifique");
    try {
      await upsert.mutateAsync({ id: editing?.id, ...parsed.data });
      toast.success(editing ? "Despesa atualizada" : "Despesa lançada");
      setOpen(false);
    } catch (err: any) { toast.error(err?.message ?? "Falha ao salvar"); }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Despesa excluída");
    setToDelete(null);
  };

  const totalPreview = (Number(form.quantity.replace(",", ".")) || 0) * (Number(form.unitValue.replace(",", ".")) || 0);

  return (
    <div className="space-y-6">
      {/* Resumo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total filtrado" value={brl(totalPeriod)} />
        <StatCard label="Lançamentos" value={String(filtered.length)} />
        <StatCard label="Ticket médio" value={brl(filtered.length ? totalPeriod / filtered.length : 0)} />
        <StatCard label="Mês atual" value={brl(monthTotal)} />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 sm:flex sm:flex-wrap sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <Wallet className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate text-sm font-semibold text-foreground">Despesas</span>
            <span className="chip shrink-0 text-[10px]">{filtered.length}</span>
          </div>
          <Button onClick={openNew} className="h-9 shrink-0 rounded-md border-none bg-primary px-4 font-semibold text-primary-foreground transition-all hover:bg-primary/90">
            <Plus className="mr-1.5 h-4 w-4" /> <span className="hidden sm:inline">Nova despesa</span><span className="sm:hidden">Nova</span>
          </Button>
        </div>

        <div className="border-b border-border/60 px-4 py-3">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por item ou fornecedor..."
              className="h-9 rounded-md border-border bg-muted/30 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:bg-muted/50" />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground sm:p-12">Nenhuma despesa cadastrada.</div>
        ) : (
          <>
            {/* Mobile: cards */}
            <ul className="divide-y divide-border/20 lg:hidden">
              {filtered.map((e) => (
                <li key={e.id} className="space-y-2 px-4 py-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{e.item}</div>
                      <div className="num text-[11px] text-muted-foreground">
                        {formatDate(e.purchasedAt)} · {e.quantity} un · {brl(e.unitValue)}
                      </div>
                    </div>
                    <div className="num shrink-0 text-sm font-bold text-foreground">{brl(e.totalValue)}</div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="rounded-md border border-border/50 bg-muted/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {PAYMENT_LABELS[e.paymentMethod]}
                      </span>
                      <span className="truncate text-[11px] text-muted-foreground">{e.supplier || "Sem fornecedor"}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button onClick={() => openEdit(e)} aria-label="Editar"
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setToDelete(e)} aria-label="Excluir"
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop: tabela */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3 text-right">Qtd</th>
                    <th className="px-4 py-3 text-right">Valor un.</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Fornecedor</th>
                    <th className="px-4 py-3">Pagamento</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((e) => (
                    <tr key={e.id} className="border-b border-border/20 transition-all last:border-b-0 hover:bg-accent/20">
                      <td className="num whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{formatDate(e.purchasedAt)}</td>
                      <td className="max-w-[260px] truncate px-4 py-3 font-medium">{e.item}</td>
                      <td className="num px-4 py-3 text-right">{e.quantity}</td>
                      <td className="num px-4 py-3 text-right">{brl(e.unitValue)}</td>
                      <td className="num px-4 py-3 text-right font-semibold">{brl(e.totalValue)}</td>
                      <td className="max-w-[180px] truncate px-4 py-3 text-xs">{e.supplier || "—"}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className="rounded-md border border-border/50 bg-muted/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          {PAYMENT_LABELS[e.paymentMethod]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-0.5">
                          <button onClick={() => openEdit(e)} aria-label="Editar"
                            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button onClick={() => setToDelete(e)} aria-label="Excluir"
                            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-muted/10">
                    <td colSpan={4} className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total</td>
                    <td className="num px-4 py-3 text-right font-bold text-foreground">{brl(totalPeriod)}</td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>


      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-shell-content max-w-lg overflow-hidden border border-border bg-card p-0 shadow-2xl">
          <DialogHeader className="border-b border-border bg-card p-6">
            <DialogTitle className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Wallet className="h-5 w-5" />
              </div>
              {editing ? "Editar Despesa" : "Nova Despesa"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="max-h-[70vh] overflow-y-auto px-6 py-6 space-y-6">
            {/* Seção Principal: Item e Valores */}
            <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm">


              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Descrição do Item</Label>
                <Input 
                  value={form.item} 
                  onChange={(e) => setForm({ ...form, item: e.target.value })} 
                  placeholder="Ex.: Tirzepatida 15mg"
                  className="h-11 bg-muted/30 border-border text-foreground focus:border-primary rounded-md transition-all" 


                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Quantidade</Label>
                  <Input 
                    value={form.quantity} 
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })} 
                    inputMode="decimal"
                    className="h-11 bg-muted/30 border-border text-foreground focus:border-primary rounded-md transition-all" 


                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Valor Unitário (R$)</Label>
                  <Input 
                    value={form.unitValue} 
                    onChange={(e) => setForm({ ...form, unitValue: e.target.value })} 
                    inputMode="decimal" 
                    placeholder="0,00"
                    className="h-11 bg-muted/30 border-border text-foreground focus:border-primary rounded-md transition-all" 


                  />
                </div>
              </div>

              <div className="mt-2 rounded-md bg-muted/30 p-4 flex justify-between items-center border border-border">
                <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Total da Despesa</span>
                <span className="num text-xl font-bold text-foreground tracking-tight">{brl(totalPreview)}</span>
              </div>
            </div>

            {/* Seção de Fornecedor e Pagamento */}
            <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Fornecedor</Label>
                <Input 
                  value={form.supplier} 
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })} 
                  placeholder="Nome do fornecedor ou loja"
                  className="h-11 bg-muted/30 border-border text-foreground focus:border-primary rounded-md transition-all" 


                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Pagamento</Label>
                  <Select value={form.paymentMethod} onValueChange={(v) => setForm({ ...form, paymentMethod: v as PaymentMethod })}>
                    <SelectTrigger className="h-11 bg-muted/30 border-border text-foreground focus:border-primary rounded-md transition-all">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-foreground">
                      {METHODS.map((m) => (<SelectItem key={m} value={m} className="focus:bg-accent focus:text-foreground">{PAYMENT_LABELS[m]}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Data da Compra</Label>
                  <Input 
                    type="date" 
                    value={form.purchasedAt} 
                    onChange={(e) => setForm({ ...form, purchasedAt: e.target.value })} 
                    className="h-11 bg-muted/30 border-border text-foreground focus:border-primary rounded-md transition-all [color-scheme:dark]" 
                  />
                </div>
              </div>
            </div>

            {/* Observações */}
            <div className="space-y-1.5 rounded-xl border border-border bg-card p-4 shadow-sm">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Observações Adicionais</Label>
              <Textarea 
                value={form.notes} 
                onChange={(e) => setForm({ ...form, notes: e.target.value })} 
                placeholder="Detalhes opcionais sobre a despesa..."
                className="bg-muted/30 border-border text-foreground focus:border-primary rounded-md resize-none min-h-[80px] leading-relaxed transition-all" 
              />
            </div>
          </div>

          <DialogFooter className="flex items-center justify-between gap-3 border-t border-border bg-card p-4 sm:p-6">
            <Button 
              variant="ghost" 
              className="h-11 flex-1 text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg border border-border" 
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button 
              onClick={save} 
              className="h-11 flex-[2] bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-lg shadow-lg shadow-primary/20 transition-all active:scale-[0.98] border-none"
            >
              Salvar Lançamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir despesa?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação é permanente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
      <div className="truncate text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="num mt-0.5 truncate text-base font-bold text-foreground sm:text-lg">{value}</div>
    </div>
  );
}
