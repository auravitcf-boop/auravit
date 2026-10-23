import { useMemo, useState } from "react";
import {
  AlarmClock, CheckCircle2, ChevronDown, MessageCircle, Pencil,
  Plus, Settings2, Trash2, UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { brl, digitsOnly, formatDate, maskPhone, waLink } from "@/utils/format";
import type { Order, OrderItem } from "@/types";
import {
  daysUntil, followUpStatus, itemDurationDays, orderFollowUpAt,
} from "@/utils/followup";
import { useOrders, useOrderMutations, useClients, useCustomFollowUps } from "@/hooks/useDb";
import {
  useFollowUpTemplates, renderTemplate, newTemplateId,
  TEMPLATE_VARS, type FollowUpTemplate,
} from "@/utils/followupTemplates";
import { newCustomFollowUpId, type CustomFollowUp } from "@/utils/customFollowUps";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const DAY = 24 * 60 * 60 * 1000;

type StatusKind = "upcoming" | "due" | "overdue" | "done";


type OrderRow = {
  kind: "order";
  id: string;
  o: Order;
  status: StatusKind;
  at: number;
};
type CustomRow = {
  kind: "custom";
  id: string;
  c: CustomFollowUp;
  status: StatusKind;
  at: number;
};
type Row = OrderRow | CustomRow;

function customStatus(c: CustomFollowUp, now = Date.now()): StatusKind {
  if (c.done) return "done";
  const diff = c.dueAt - now;
  if (diff <= -DAY) return "overdue";
  if (diff <= DAY) return "due";
  return "upcoming";
}


export function FollowUpsTab() {
  const { data: orders = [] } = useOrders();
  const { setFollowUp } = useOrderMutations();
  const { templates, save: saveTpl, remove: removeTpl, reset: resetTpl } = useFollowUpTemplates();
  const { customFollowUps, save: saveCF, remove: removeCF, setDone: setCFDone } = useCustomFollowUps();

  const [manageOpen, setManageOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<FollowUpTemplate | null>(null);
  const [newFuOpen, setNewFuOpen] = useState(false);
  const [editingFu, setEditingFu] = useState<CustomFollowUp | null>(null);

  const rows = useMemo<Row[]>(() => {
    const fromOrders: Row[] = orders
      .map((o) => {
        const status = followUpStatus(o);
        const at = orderFollowUpAt(o);
        return status && at != null ? { kind: "order" as const, id: o.id, o, status, at } : null;
      })
      .filter((r): r is OrderRow => !!r);
    const fromCustom: Row[] = customFollowUps.map((c) => ({
      kind: "custom" as const,
      id: c.id,
      c,
      status: customStatus(c),
      at: c.dueAt,
    }));
    return [...fromOrders, ...fromCustom].sort((a, b) => a.at - b.at);
  }, [orders, customFollowUps]);

  const buckets = {
    overdue: rows.filter((r) => r.status === "overdue"),
    due: rows.filter((r) => r.status === "due"),
    upcoming: rows.filter((r) => r.status === "upcoming"),
    done: rows.filter((r) => r.status === "done"),
  };

  const markDone = async (r: Row) => {
    if (r.kind === "order") {
      await setFollowUp.mutateAsync({ id: r.id, done: true });
    } else {
      await setCFDone.mutateAsync({ id: r.id, done: true });
    }
    toast.success("Follow-up concluído");
  };
  const reopen = async (r: Row) => {
    if (r.kind === "order") {
      await setFollowUp.mutateAsync({ id: r.id, done: false });
    } else {
      await setCFDone.mutateAsync({ id: r.id, done: false });
    }
  };

  return (
    <div className="space-y-6 text-muted-foreground">
      <div className="toolbar-rail">
        <div className="grid flex-1 gap-3 sm:grid-cols-4">
          <MiniStat label="Atrasados" value={buckets.overdue.length} tone="danger" />
          <MiniStat label="Para hoje" value={buckets.due.length} tone="warn" />
          <MiniStat label="Próximos" value={buckets.upcoming.length} tone="brand" />
          <MiniStat label="Concluídos" value={buckets.done.length} tone="leaf" />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-foreground">Gestão de Contatos</h2>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setManageOpen(true)} className="h-9 border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground rounded-md">
            <Settings2 className="mr-1.5 h-4 w-4" /> Modelos
          </Button>
          <Button size="sm" onClick={() => { setEditingFu(null); setNewFuOpen(true); }} className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-4 rounded-md shadow-lg shadow-primary/10 transition-all border-none">
            <Plus className="mr-1.5 h-4 w-4" /> Novo follow-up
          </Button>
        </div>
      </div>

      <div className="grid gap-8">
        <Section
          title="Precisam de contato agora"
          items={[...buckets.overdue, ...buckets.due]}
          templates={templates}
          onDone={markDone} onReopen={reopen}
          onEditCustom={(c) => { setEditingFu(c); setNewFuOpen(true); }}
           onDeleteCustom={(id) => { removeCF.mutate(id, { onSuccess: () => toast.success("Follow-up removido") }); }}
          emptyLabel="Nenhum follow-up pendente 🎉"
        />
        <Section
          title="Próximos follow-ups" items={buckets.upcoming} templates={templates}
          onDone={markDone} onReopen={reopen}
          onEditCustom={(c) => { setEditingFu(c); setNewFuOpen(true); }}
           onDeleteCustom={(id) => { removeCF.mutate(id, { onSuccess: () => toast.success("Follow-up removido") }); }}
          emptyLabel="Nada agendado por enquanto."
        />
        <Section
          title="Concluídos" items={buckets.done} templates={templates}
          onDone={markDone} onReopen={reopen}
          onEditCustom={(c) => { setEditingFu(c); setNewFuOpen(true); }}
           onDeleteCustom={(id) => { removeCF.mutate(id, { onSuccess: () => toast.success("Follow-up removido") }); }}
          emptyLabel="—" muted
        />
      </div>

      <ManageTemplatesDialog
        open={manageOpen} onOpenChange={setManageOpen}
        templates={templates}
        onEdit={(t) => setEditingTpl(t)}
        onNew={() => setEditingTpl({ id: newTemplateId(), name: "", message: "" })}
        onDelete={(id) => { removeTpl(id); toast.success("Modelo removido"); }}
        onReset={() => { resetTpl(); toast.success("Modelos restaurados"); }}
      />
      <TemplateEditorDialog
        template={editingTpl}
        onClose={() => setEditingTpl(null)}
        onSave={(t) => {
          if (!t.name.trim() || !t.message.trim()) {
            toast.error("Preencha nome e mensagem");
            return;
          }
          saveTpl(t);
          setEditingTpl(null);
          toast.success("Modelo salvo");
        }}
      />
      <CustomFollowUpDialog
        open={newFuOpen}
        onOpenChange={(v) => { setNewFuOpen(v); if (!v) setEditingFu(null); }}
        initial={editingFu}
        templates={templates}
         onSave={async (f) => {
           await saveCF.mutateAsync(f);
          setNewFuOpen(false);
          setEditingFu(null);
          toast.success(editingFu ? "Follow-up atualizado" : "Follow-up criado");
        }}
      />
    </div>
  );
}

function Section({
  title, items, templates, onDone, onReopen, onEditCustom, onDeleteCustom,
  emptyLabel, muted,
}: {
  title: string; items: Row[];
  templates: FollowUpTemplate[];
  onDone: (r: Row) => void; onReopen: (r: Row) => void;
  onEditCustom: (c: CustomFollowUp) => void;
  onDeleteCustom: (id: string) => void;
  emptyLabel: string; muted?: boolean;
}) {
  return (
    <div className="space-y-3">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{title}</h3>
      {items.length === 0 ? (
        <div className="surface p-6 sm:p-12 text-center text-sm text-muted-foreground border border-dashed border-border !bg-muted/10 rounded-lg">{emptyLabel}</div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((r) => (
            <RowItem
              key={`${r.kind}-${r.id}`} row={r} templates={templates}
              onDone={onDone} onReopen={onReopen}
              onEditCustom={onEditCustom} onDeleteCustom={onDeleteCustom}
              muted={muted}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RowItem({
  row, templates, onDone, onReopen, onEditCustom, onDeleteCustom, muted,
}: {
  row: Row; templates: FollowUpTemplate[];
  onDone: (r: Row) => void; onReopen: (r: Row) => void;
  onEditCustom: (c: CustomFollowUp) => void;
  onDeleteCustom: (id: string) => void;
  muted?: boolean;
}) {
  const isOrder = row.kind === "order";
  const name = isOrder ? row.o.clientName : row.c.clientName;
  const phone = isOrder ? row.o.clientPhone : row.c.clientPhone;
  const phoneRaw = phone;
  const d = daysUntil(row.at);
  const status = row.status;
  const label =
    status === "overdue" ? "Atrasado" :
    status === "due" ? "Hoje" :
    status === "done" ? "Concluído" :
    d === 1 ? "Amanhã" : `Em ${d} dias`;
  const tone =
    status === "overdue" ? "danger" :
    status === "due" ? "warn" :
    status === "done" ? "success" :
    "brand";


  const vars = buildVars(row);
  const preferredTplId = isOrder ? undefined : row.c.templateId;
  const primaryTpl =
    templates.find((t) => t.id === preferredTplId) ?? templates[0];
  const primaryHref = primaryTpl
    ? waLink(phoneRaw, renderTemplate(primaryTpl.message, vars))
    : waLink(phoneRaw);
  const emptyHref = waLink(phoneRaw);
  const waDisabled = !emptyHref;


  return (
    <li className={`group relative rounded-xl border border-border/40 bg-card p-5 transition-all duration-300 hover:border-border hover:shadow-md ${muted ? "opacity-50 grayscale" : ""}`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
              <span className={`status-pill inline-flex min-h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[10px] leading-none font-bold uppercase tracking-wider ${
              status === 'overdue' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
              status === 'due' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
              status === 'done' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
              'bg-muted/30 text-muted-foreground border border-border'
            }`}>
              <AlarmClock className="h-3 w-3" /> {label}
            </span>

            <span className="truncate text-sm font-bold text-foreground">{name}</span>
            {!isOrder && (
              <span className="rounded-md bg-muted/30 border border-border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                manual
              </span>
            )}
          </div>
          {isOrder ? (
            <>
              <div className="num mt-2.5 text-[11px] leading-relaxed text-muted-foreground/80">
                Pedido {formatDate(row.o.createdAt)} · fim {formatDate(orderEnd(row.o))} · <span className="font-bold text-foreground">{brl(row.o.total)}</span>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {row.o.items.map((it, idx) => (
                  <li key={it.id ?? idx} className="rounded-md border border-border bg-muted/30 px-2 py-0.5 text-[10px] text-muted-foreground">
                    <span className="num font-bold text-foreground">{it.quantity}×</span> {it.name}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <div className="num mt-2.5 text-[11px] leading-relaxed text-muted-foreground/80">
                Agendado para {formatDate(row.c.dueAt)} · {maskPhone(row.c.clientPhone)}
              </div>
              {row.c.note && (
                <p className="mt-2 text-[12px] text-muted-foreground/80 leading-relaxed">{row.c.note}</p>
              )}
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {waDisabled ? (
            <span
              title="Cliente sem WhatsApp válido"
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Sem WhatsApp
            </span>
          ) : (
              <div className="flex overflow-hidden rounded-md shadow-lg border border-border">
              <a
                href={primaryHref ?? emptyHref!} target="_blank" rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 bg-primary px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-foreground hover:bg-primary/90 transition-colors border-none"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="Escolher modelo"
                    className="inline-flex h-9 items-center border-l border-border bg-accent px-2 text-foreground hover:bg-accent/80 transition-colors"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 border border-border bg-popover rounded-md p-1">
                  <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 py-1.5">Enviar com modelo</DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-border mx-1" />

                  {templates.map((t) => {
                    const href = waLink(phoneRaw, renderTemplate(t.message, vars));
                    if (!href) return null;
                    return (
                      <DropdownMenuItem key={t.id} asChild className="focus:bg-accent focus:text-foreground rounded-lg text-xs cursor-pointer">
                        <a href={href} target="_blank" rel="noopener noreferrer" className="w-full">
                          {t.name}
                        </a>
                      </DropdownMenuItem>
                    );
                  })}
                  <DropdownMenuSeparator className="bg-border mx-1" />
                  <DropdownMenuItem asChild className="focus:bg-accent focus:text-foreground rounded-lg text-xs cursor-pointer">
                    <a href={emptyHref!} target="_blank" rel="noopener noreferrer" className="w-full">
                      Sem modelo (vazia)
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {status === "done" ? (
            <button onClick={() => onReopen(row)}
              className="h-9 rounded-md border border-border bg-muted/30 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition hover:bg-muted/50 hover:text-foreground">
              Reabrir
            </button>
          ) : (
            <button onClick={() => onDone(row)}
              className="h-9 flex items-center gap-1.5 rounded-md border border-border bg-muted/30 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors">
              <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
            </button>
          )}

          {!isOrder && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="Mais opções"
                  className="h-9 w-9 flex items-center justify-center rounded-md border border-border bg-muted/30 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="border border-border bg-popover rounded-md p-1">
                <DropdownMenuItem onClick={() => onEditCustom(row.c)} className="focus:bg-accent focus:text-foreground rounded-lg text-xs cursor-pointer">
                  <Pencil className="mr-2 h-3.5 w-3.5" /> Editar
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-rose-400 focus:bg-rose-500/10 focus:text-rose-400 rounded-md text-xs cursor-pointer"
                  onClick={() => onDeleteCustom(row.c.id)}
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" /> Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </li>
  );
}

function orderEnd(o: Order) {
  const maxDur = Math.max(...o.items.map((it) => itemDurationDays(it as OrderItem)));
  return o.createdAt + maxDur * DAY;
}

function buildVars(row: Row): Record<string, string> {
  if (row.kind === "order") {
    const o = row.o;
    const end = orderEnd(o);
    return {
      nome: o.clientName,
      primeiro_nome: o.clientName.split(" ")[0] ?? o.clientName,
      itens: o.items.map((it) => it.name).join(", "),
      total: brl(o.total),
      data_pedido: formatDate(o.createdAt),
      fim_tratamento: formatDate(end),
      dias_restantes: String(Math.max(0, daysUntil(end))),
      nota: "",
    };
  }
  const c = row.c;
  return {
    nome: c.clientName,
    primeiro_nome: c.clientName.split(" ")[0] ?? c.clientName,
    itens: "",
    total: "",
    data_pedido: "",
    fim_tratamento: formatDate(c.dueAt),
    dias_restantes: String(Math.max(0, daysUntil(c.dueAt))),
    nota: c.note ?? "",
  };
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone: "danger" | "warn" | "brand" | "leaf" }) {
  const cls = { 
    danger: "text-rose-500", 
    warn: "text-amber-500", 
    brand: "text-primary", 
    leaf: "text-emerald-500" 
  }[tone];
  
  return (
    <div className="surface !bg-muted/10 p-4 flex flex-col items-center justify-center text-center">
      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
      <div className={`num mt-2 text-2xl font-bold leading-none ${cls}`}>{value}</div>
    </div>
  );
}

/* ---------------- Dialogs ---------------- */

function ManageTemplatesDialog({
  open, onOpenChange, templates, onEdit, onNew, onDelete, onReset,
}: {
  open: boolean; onOpenChange: (v: boolean) => void;
  templates: FollowUpTemplate[];
  onEdit: (t: FollowUpTemplate) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onReset: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="admin-shell-content max-w-lg overflow-hidden border border-border bg-card p-0 shadow-2xl">
        <DialogHeader className="border-b border-border bg-card p-6">

          <DialogTitle className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Settings2 className="h-5 w-5" />
            </div>
            Modelos de Mensagem
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto px-6 py-6 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[var(--border)]">
          {templates.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-accent/20 border border-dashed border-border">
                <MessageCircle className="h-8 w-8 text-muted-foreground/20" />
              </div>
              <p className="text-sm text-muted-foreground">Nenhum modelo cadastrado.</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {templates.map((t) => (
                <div 
                  key={t.id} 
                  className="group relative rounded-xl border border-border bg-muted/5 p-4 transition-all hover:bg-accent/40"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold text-white transition-colors group-hover:text-primary">
                        {t.name}
                      </h4>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {t.message}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <Button 
                        size="sm" 
                        variant="ghost" 
                        className="h-8 w-8 p-0 text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={() => onEdit(t)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-rose-500 hover:bg-rose-500/10 hover:text-rose-400"
                        onClick={() => onDelete(t.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between gap-3 border-t border-border bg-card p-4 sm:p-6">

          <Button 
            variant="ghost" 
            className="h-10 text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg border border-border" 
            onClick={onReset}
          >
            Restaurar Padrões
          </Button>
          <Button 
            className="h-10 bg-primary hover:bg-primary/90 text-white font-bold rounded-lg shadow-lg shadow-primary/20 transition-all active:scale-[0.98] border-none" 
            onClick={onNew}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Novo Modelo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TemplateEditorDialog({
  template, onClose, onSave,
}: {
  template: FollowUpTemplate | null;
  onClose: () => void;
  onSave: (t: FollowUpTemplate) => void;
}) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  useMemoSync(() => {
    setName(template?.name ?? "");
    setMessage(template?.message ?? "");
  }, [template?.id]);

  const insertVar = (v: string) => setMessage((m) => `${m}{${v}}`);

  return (
    <Dialog open={!!template} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="admin-shell-content max-w-lg overflow-hidden border border-border bg-background p-0 shadow-2xl">

        <DialogHeader className="border-b border-border bg-background p-6">

          <DialogTitle className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Pencil className="h-5 w-5" />
            </div>
            {template && templateIsExisting(template) ? "Editar Modelo" : "Novo Modelo"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 px-6 py-6">
          <div className="space-y-4 rounded-xl border border-border bg-muted/5 p-4">

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground/60">Identificação do Modelo</Label>
              <Input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="Ex.: Reposição de tratamento" 
                className="h-11 bg-muted/20 border-border text-foreground focus:border-primary rounded-lg transition-all"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-muted/5 p-4">

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground/60">Corpo da Mensagem</Label>
                <div className="text-[10px] font-medium text-muted-foreground/40">Use variáveis para personalizar</div>
              </div>
              <Textarea 
                rows={6} 
                value={message} 
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Olá {primeiro_nome}, como está o seu tratamento?" 
                className="bg-muted/20 border-border text-foreground focus:border-primary rounded-lg resize-none min-h-[120px] leading-relaxed transition-all"
              />
            </div>
            
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Variáveis Disponíveis</p>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_VARS.map((v) => (
                  <button
                    key={v.key} 
                    type="button" 
                    onClick={() => insertVar(v.key)}
                    className="flex items-center gap-1 rounded-md border border-border bg-muted/20 px-2.5 py-1 text-[10px] font-bold text-muted-foreground hover:border-primary/50 hover:text-foreground hover:bg-accent transition-all active:scale-95"
                    title={v.label}
                  >
                    <Plus className="h-2.5 w-2.5" />
                    {`{${v.key}}`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between gap-3 border-t border-border bg-background p-6">

          <Button 
            variant="ghost" 
            className="h-11 flex-1 text-muted-foreground hover:bg-accent hover:text-foreground rounded-xl border border-border" 

            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button 
            className="h-11 flex-[2] bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98] border-none" 
            onClick={() => template && onSave({ ...template, name, message })}
          >
            Salvar Modelo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function templateIsExisting(t: FollowUpTemplate) {
  return !!t.name || !!t.message;
}

// Small helper to reset form state when template id changes.
function useMemoSync(fn: () => void, deps: unknown[]) {
  useMemo(fn, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

function CustomFollowUpDialog({
  open, onOpenChange, initial, templates, onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: CustomFollowUp | null;
  templates: FollowUpTemplate[];
  onSave: (f: CustomFollowUp) => void;
}) {
  const { data: clients = [] } = useClients();
  const [clientId, setClientId] = useState<string>("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dueAt, setDueAt] = useState<string>(() => toDateInput(Date.now() + DAY));
  const [note, setNote] = useState("");
  const [templateId, setTemplateId] = useState<string>("");

  useMemoSync(() => {
    if (initial) {
      setClientId(initial.clientId ?? "");
      setName(initial.clientName);
      setPhone(initial.clientPhone);
      setDueAt(toDateInput(initial.dueAt));
      setNote(initial.note ?? "");
      setTemplateId(initial.templateId ?? "");
    } else {
      setClientId(""); setName(""); setPhone("");
      setDueAt(toDateInput(Date.now() + DAY));
      setNote(""); setTemplateId("");
    }
  }, [initial?.id, open]);

  const pickClient = (id: string) => {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    if (c) { setName(c.name); setPhone(c.whatsapp); }
  };

  const handleSave = () => {
    if (!name.trim()) { toast.error("Informe o nome do contato"); return; }
    if (digitsOnly(phone).length < 10) { toast.error("Informe um WhatsApp válido"); return; }
    const ts = fromDateInput(dueAt);
    if (!ts) { toast.error("Informe uma data válida"); return; }
    onSave({
      id: initial?.id ?? newCustomFollowUpId(),
      clientId: clientId || null,
      clientName: name.trim(),
      clientPhone: phone.trim(),
      dueAt: ts,
      note: note.trim() || undefined,
      templateId: templateId || undefined,
      done: initial?.done ?? false,
      createdAt: initial?.createdAt ?? Date.now(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="admin-shell-content max-w-lg overflow-hidden border border-border bg-background p-0 shadow-2xl">

        <DialogHeader className="border-b border-border bg-background p-6">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Plus className="h-5 w-5" />
            </div>
            {initial ? "Editar follow-up" : "Novo follow-up"}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-6 scrollbar-none">
          <div className="space-y-6">
            {/* Cliente Section */}
            <div className="space-y-4 rounded-xl border border-border bg-muted/5 p-4">

              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground/60">
                <UserRound className="h-3 w-3" /> Identificação do Cliente
              </div>
              
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-muted-foreground/80">Selecionar Cliente Existente</Label>
                  <select
                    value={clientId}
                    onChange={(e) => pickClient(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-muted/20 px-3 text-sm text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"

                  >
                    <option value="" className="bg-popover">— Novo contato manual —</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id} className="bg-popover">{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-muted-foreground/80">Nome do Contato</Label>
                    <Input 
                      value={name} 
                      onChange={(e) => setName(e.target.value)} 
                      placeholder="Nome completo"
                      className="h-10 bg-muted/20 border-border text-foreground focus:border-primary rounded-lg"

                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-muted-foreground/80">WhatsApp</Label>
                    <Input 
                      value={phone} 
                      onChange={(e) => setPhone(maskPhone(e.target.value))} 
                      placeholder="(00) 00000-0000" 
                      className="h-10 bg-muted/20 border-border text-foreground focus:border-primary rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Agendamento Section */}
            <div className="space-y-4 rounded-xl border border-border bg-muted/5 p-4">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground/60">
                <AlarmClock className="h-3 w-3" /> Agendamento e Mensagem
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-muted-foreground/80">Data do Follow-up</Label>
                  <Input 
                    type="date" 
                    value={dueAt} 
                    onChange={(e) => setDueAt(e.target.value)} 
                    className="h-10 bg-muted/20 border-border text-foreground focus:border-primary rounded-lg [color-scheme:dark]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-muted-foreground/80">Modelo de Mensagem</Label>
                  <select
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-muted/20 px-3 text-sm text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                  >
                    <option value="" className="bg-popover">— Sem modelo padrão —</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id} className="bg-popover">{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-muted-foreground/80">Observações Internas</Label>
                <Textarea 
                  rows={3} 
                  value={note} 
                  onChange={(e) => setNote(e.target.value)} 
                  placeholder="Detalhes sobre este contato..."
                  className="bg-muted/20 border-border text-foreground focus:border-primary rounded-lg resize-none min-h-[80px]"
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between gap-3 border-t border-border bg-background p-6">
          <Button 
            variant="ghost" 
            className="h-11 flex-1 text-muted-foreground hover:bg-accent hover:text-foreground rounded-xl border border-border" 
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button 
            className="h-11 flex-[2] bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98] border-none" 

            onClick={handleSave}
          >
            {initial ? "Atualizar Agendamento" : "Criar Follow-up"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function toDateInput(ts: number) {
  const d = new Date(ts);
  const off = d.getTimezoneOffset();
  const local = new Date(ts - off * 60000);
  return local.toISOString().slice(0, 10);
}
function fromDateInput(s: string): number | null {
  if (!s) return null;
  const [y, m, day] = s.split("-").map(Number);
  if (!y || !m || !day) return null;
  return new Date(y, m - 1, day, 9, 0, 0).getTime();
}
