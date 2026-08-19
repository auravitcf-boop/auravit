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

const METHODS: PaymentMethod[] = ["pix", "cartao", "dinheiro", "debito"];

const schema = z.object({
  item: z.string().trim().min(2, "Descreva o item").max(120),
  quantity: z.number().positive("Quantidade inválida"),
  unitValue: z.number().nonnegative("Valor inválido"),
  supplier: z.string().trim().max(120).optional().transform((v) => v ?? ""),
  paymentMethod: z.enum(["pix", "cartao", "dinheiro", "debito"]),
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
      <div className="toolbar-rail">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por item ou fornecedor..."
            className="h-9 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] focus:bg-[#121519] pl-9 text-sm" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip hidden sm:inline-flex">{filtered.length} lançamentos · {brl(totalPeriod)}</span>
          <Button 
            onClick={openNew} 
            className="h-9 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-semibold rounded-md px-4 transition-all"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Nova despesa
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden !bg-[#15181C] !border-[#282D33] !rounded-lg">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Nenhuma despesa cadastrada.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#282D33] text-left text-[10.5px] uppercase tracking-[0.14em] text-[#737A84]">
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
                  <tr key={e.id} className="border-b border-[#282D33]/40 last:border-b-0 hover:bg-[#191D22] transition-colors">
                    <td className="px-4 py-3 num text-xs text-muted-foreground">{formatDate(e.purchasedAt)}</td>
                    <td className="px-4 py-3 font-medium">{e.item}</td>
                    <td className="px-4 py-3 num text-right">{e.quantity}</td>
                    <td className="px-4 py-3 num text-right">{brl(e.unitValue)}</td>
                    <td className="px-4 py-3 num text-right font-semibold">{brl(e.totalValue)}</td>
                    <td className="px-4 py-3 text-xs">{e.supplier || "—"}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className="rounded-md bg-[#121519] border border-[#282D33] px-2 py-0.5 text-[10.5px] font-semibold text-[#A7ADB5]">
                        {PAYMENT_LABELS[e.paymentMethod]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-0.5">
                        <button onClick={() => openEdit(e)} aria-label="Editar"
                          className="rounded-lg p-1.5 text-white/40 transition hover:bg-white/10 hover:text-white">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button onClick={() => setToDelete(e)} aria-label="Excluir"
                          className="rounded-lg p-1.5 text-white/40 transition hover:bg-red-400/10 hover:text-red-400">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl sm:max-w-lg p-0 overflow-hidden">
          <DialogHeader className="p-6 border-b border-[#282D33] bg-[#0D0F12]">
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-[#F1F3F5]">
              <Wallet className="h-5 w-5 text-[#3B82F6]" />
              {editing ? "Editar despesa" : "Nova despesa"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="p-6 space-y-5 bg-[#0D0F12]">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Item</Label>
              <Input 
                value={form.item} 
                onChange={(e) => setForm({ ...form, item: e.target.value })} 
                placeholder="Ex.: Tirzepatida 15mg"
                className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] focus:bg-[#121519] rounded-md transition-all" 
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Quantidade</Label>
                <Input 
                  value={form.quantity} 
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })} 
                  inputMode="decimal"
                  className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519] transition-all" 
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Valor unitário (R$)</Label>
                <Input 
                  value={form.unitValue} 
                  onChange={(e) => setForm({ ...form, unitValue: e.target.value })} 
                  inputMode="decimal" 
                  placeholder="0,00"
                  className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519] transition-all" 
                />
              </div>
            </div>

            <div className="rounded-md bg-[#121519] p-4 flex justify-between items-center border border-[#282D33] shadow-sm">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#737A84]">Valor total</span>
              <span className="num text-xl font-bold text-[#3B82F6]">{brl(totalPreview)}</span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Fornecedor</Label>
              <Input 
                value={form.supplier} 
                onChange={(e) => setForm({ ...form, supplier: e.target.value })} 
                className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519] transition-all" 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Forma de pagamento</Label>
                <Select value={form.paymentMethod} onValueChange={(v) => setForm({ ...form, paymentMethod: v as PaymentMethod })}>
                  <SelectTrigger className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519] transition-all">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#191D22] border-[#282D33]">
                    {METHODS.map((m) => (<SelectItem key={m} value={m} className="text-[#F1F3F5] focus:bg-[#20252B] focus:text-white">{PAYMENT_LABELS[m]}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Data</Label>
                <Input 
                  type="date" 
                  value={form.purchasedAt} 
                  onChange={(e) => setForm({ ...form, purchasedAt: e.target.value })} 
                  className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519] transition-all [color-scheme:dark]" 
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Observações</Label>
              <Input 
                value={form.notes} 
                onChange={(e) => setForm({ ...form, notes: e.target.value })} 
                className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519] transition-all" 
              />
            </div>
          </div>

          <DialogFooter className="bg-[#0D0F12] border-t border-[#282D33] p-6 flex justify-between items-center gap-3">
            <Button variant="ghost" className="h-10 rounded-md text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22]" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={save} 
              className="h-10 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md px-10 transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20"
            >
              Salvar despesa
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
