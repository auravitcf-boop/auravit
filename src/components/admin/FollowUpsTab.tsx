import { useMemo, useState } from "react";
import {
  AlarmClock, CheckCircle2, ChevronDown, MessageCircle, Pencil,
  Plus, Settings2, Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { brl, digitsOnly, formatDate, maskPhone, waLink } from "@/utils/format";
import type { Order, OrderItem } from "@/types";
import {
  daysUntil, followUpStatus, itemDurationDays, orderFollowUpAt,
} from "@/utils/followup";
import { useOrders, useOrderMutations, useClients } from "@/hooks/useDb";
import {
  useFollowUpTemplates, renderTemplate, newTemplateId,
  TEMPLATE_VARS, type FollowUpTemplate,
} from "@/utils/followupTemplates";
import {
  useCustomFollowUps, newCustomFollowUpId, type CustomFollowUp,
} from "@/utils/customFollowUps";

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
      setCFDone(r.id, true);
    }
    toast.success("Follow-up concluído");
  };
  const reopen = async (r: Row) => {
    if (r.kind === "order") {
      await setFollowUp.mutateAsync({ id: r.id, done: false });
    } else {
      setCFDone(r.id, false);
    }
  };

  return (
    <div className="space-y-6 text-[#A7ADB5]">
      <div className="toolbar-rail">
        <div className="grid flex-1 gap-3 sm:grid-cols-4">
          <MiniStat label="Atrasados" value={buckets.overdue.length} tone="danger" />
          <MiniStat label="Para hoje" value={buckets.due.length} tone="warn" />
          <MiniStat label="Próximos" value={buckets.upcoming.length} tone="brand" />
          <MiniStat label="Concluídos" value={buckets.done.length} tone="leaf" />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-[#F1F3F5]">Gestão de Contatos</h2>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setManageOpen(true)} className="h-9 border border-[#282D33] bg-[#0D0F12] text-[#A7ADB5] hover:bg-[#191D22] hover:text-[#F1F3F5] rounded-md">
            <Settings2 className="mr-1.5 h-4 w-4" /> Modelos
          </Button>
          <Button size="sm" onClick={() => { setEditingFu(null); setNewFuOpen(true); }} className="h-9 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-4 rounded-md shadow-lg shadow-blue-500/10 transition-all">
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
          onDeleteCustom={(id) => { removeCF(id); toast.success("Follow-up removido"); }}
          emptyLabel="Nenhum follow-up pendente 🎉"
        />
        <Section
          title="Próximos follow-ups" items={buckets.upcoming} templates={templates}
          onDone={markDone} onReopen={reopen}
          onEditCustom={(c) => { setEditingFu(c); setNewFuOpen(true); }}
          onDeleteCustom={(id) => { removeCF(id); toast.success("Follow-up removido"); }}
          emptyLabel="Nada agendado por enquanto."
        />
        <Section
          title="Concluídos" items={buckets.done} templates={templates}
          onDone={markDone} onReopen={reopen}
          onEditCustom={(c) => { setEditingFu(c); setNewFuOpen(true); }}
          onDeleteCustom={(id) => { removeCF(id); toast.success("Follow-up removido"); }}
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
        onSave={(f) => {
          saveCF(f);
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
      <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#A7ADB5]">{title}</h3>
      {items.length === 0 ? (
        <div className="surface p-12 text-center text-sm text-[#A7ADB5] border border-dashed border-[#282D33] !bg-[#121519] rounded-lg">{emptyLabel}</div>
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
    <li className={`surface surface-hover !bg-[#15181C] !border-[#282D33] p-4 ${muted ? "opacity-60" : ""}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
              <span className={`status-pill h-6 px-2 text-[10px] font-bold uppercase tracking-wider ${
              status === 'overdue' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
              status === 'due' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
              status === 'done' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
              'bg-[#121519] text-[#A7ADB5] border border-[#282D33]'
            }`}>
              <AlarmClock className="h-3 w-3" /> {label}
            </span>

            <span className="truncate text-sm font-bold text-[#f1f3f5]">{name}</span>
            {!isOrder && (
              <span className="rounded-md bg-[#121519] border border-[#282D33] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#A7ADB5]">
                manual
              </span>
            )}
          </div>
          {isOrder ? (
            <>
              <div className="num mt-1.5 text-[11px] text-[#8b9198]">
                Pedido {formatDate(row.o.createdAt)} · fim {formatDate(orderEnd(row.o))} · <span className="font-bold text-[#f1f3f5]">{brl(row.o.total)}</span>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {row.o.items.map((it, idx) => (
                  <li key={it.id ?? idx} className="rounded-md border border-[#282D33] bg-[#121519] px-2 py-0.5 text-[10px] text-[#A7ADB5]">
                    <span className="num font-bold text-[#f1f3f5]">{it.quantity}×</span> {it.name}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <div className="num mt-1.5 text-[11px] text-[#8b9198]">
                Agendado para {formatDate(row.c.dueAt)} · {maskPhone(row.c.clientPhone)}
              </div>
              {row.c.note && (
                <p className="mt-2 text-[12px] text-[#8b9198] leading-relaxed">{row.c.note}</p>
              )}
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {waDisabled ? (
            <span
              title="Cliente sem WhatsApp válido"
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8b9198]"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Sem WhatsApp
            </span>
          ) : (
            <div className="flex overflow-hidden rounded-md shadow-lg border border-[#282D33]">
              <a
                href={primaryHref ?? emptyHref!} target="_blank" rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 bg-[#3B82F6] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[#3B82F6]/90 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="Escolher modelo"
                    className="inline-flex h-9 items-center border-l border-white/10 bg-white/5 px-2 text-white hover:bg-white/10 transition-colors"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 border border-[#282D33] bg-[#191D22] rounded-md p-1">
                  <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-widest text-white/40 px-2 py-1.5">Enviar com modelo</DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-white/10 mx-1" />
                  {templates.map((t) => {
                    const href = waLink(phoneRaw, renderTemplate(t.message, vars));
                    if (!href) return null;
                    return (
                      <DropdownMenuItem key={t.id} asChild className="focus:bg-white/10 focus:text-white rounded-lg text-xs cursor-pointer">
                        <a href={href} target="_blank" rel="noopener noreferrer" className="w-full">
                          {t.name}
                        </a>
                      </DropdownMenuItem>
                    );
                  })}
                  <DropdownMenuSeparator className="bg-white/10 mx-1" />
                  <DropdownMenuItem asChild className="focus:bg-white/10 focus:text-white rounded-lg text-xs cursor-pointer">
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
              className="h-9 rounded-md border border-[#282D33] bg-[#121519] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A7ADB5] transition hover:border-[#3B82F6]/50 hover:bg-[#191D22] hover:text-[#F1F3F5]">
              Reabrir
            </button>
          ) : (
            <button onClick={() => onDone(row)}
              className="h-9 flex items-center gap-1.5 rounded-md border border-[#282D33] bg-[#121519] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A7ADB5] hover:bg-[#191D22] hover:text-[#F1F3F5] transition-colors">
              <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
            </button>
          )}

          {!isOrder && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="Mais opções"
                  className="h-9 w-9 flex items-center justify-center rounded-md border border-[#282D33] bg-[#121519] text-[#A7ADB5] hover:bg-[#191D22] hover:text-[#F1F3F5]"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="border border-[#282D33] bg-[#191D22] rounded-md p-1 shadow-2xl">
                <DropdownMenuItem onClick={() => onEditCustom(row.c)} className="focus:bg-[#20252B] focus:text-[#F1F3F5] rounded-md text-xs cursor-pointer text-[#A7ADB5]">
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
    brand: "text-[#1683f7]", 
    leaf: "text-emerald-500" 
  }[tone];
  
  return (
    <div className="surface p-4 flex flex-col items-center justify-center text-center">
      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/30">{label}</div>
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
      <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl max-w-lg p-0 overflow-hidden">
        <DialogHeader className="p-6 border-b border-[#282D33] bg-[#0D0F12]">
          <DialogTitle className="text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-[#3B82F6]" />
            Modelos de mensagem
          </DialogTitle>
        </DialogHeader>
        <div className="p-6 space-y-3 bg-[#0D0F12] max-h-[60vh] overflow-y-auto">
          {templates.map((t) => (
            <div key={t.id} className="surface flex items-start justify-between gap-3 p-4 !bg-[#15181C] !border-[#282D33] !rounded-md hover:!bg-[#191D22] transition-colors">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#F1F3F5]">{t.name}</div>
                <div className="mt-1 line-clamp-2 text-[11px] text-[#A7ADB5] leading-relaxed">{t.message}</div>
              </div>
              <div className="flex shrink-0 gap-1.5 ml-2">
                <Button size="icon" variant="ghost" onClick={() => onEdit(t)} className="h-8 w-8 text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22] rounded-md border border-[#282D33]">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon" variant="ghost"
                  className="h-8 w-8 text-rose-500/60 hover:text-rose-500 hover:bg-rose-500/10 rounded-md border border-rose-500/20"
                  onClick={() => onDelete(t.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <DialogFooter className="bg-[#0D0F12] border-t border-[#282D33] p-6 flex justify-between items-center">
          <Button variant="ghost" size="sm" onClick={onReset} className="text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22] rounded-md">Restaurar padrões</Button>
          <Button size="sm" onClick={onNew} className="bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold px-6 h-10 rounded-md transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20">
            <Plus className="mr-1.5 h-4 w-4" /> Novo modelo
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
      <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl max-w-lg p-0 overflow-hidden">
        <DialogHeader className="p-6 border-b border-[#282D33] bg-[#0D0F12]">
          <DialogTitle className="text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <Pencil className="h-5 w-5 text-[#3B82F6]" />
            {template && templateIsExisting(template) ? "Editar modelo" : "Novo modelo"}
          </DialogTitle>
        </DialogHeader>
        <div className="p-6 space-y-5 bg-[#0D0F12]">
          <div className="space-y-1.5">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Reposição de tratamento" className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519]" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Mensagem</Label>
            <Textarea rows={6} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder="Olá {primeiro_nome}, ..." className="border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519] text-sm leading-relaxed" />
            <p className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-[#737A84]">
              Use variáveis entre chaves. Clique para inserir:
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {TEMPLATE_VARS.map((v) => (
                <button
                  key={v.key} type="button" onClick={() => insertVar(v.key)}
                  className="rounded-md border border-[#282D33] bg-[#191D22] px-2.5 py-1 text-[10px] font-bold text-[#A7ADB5] hover:border-[#3B82F6]/50 hover:text-[#F1F3F5] transition-all"
                  title={v.label}
                >
                  {`{${v.key}}`}
                </button>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter className="bg-[#0D0F12] border-t border-[#282D33] p-6 flex justify-between items-center gap-3">
          <Button variant="ghost" onClick={onClose} className="h-10 rounded-md text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22]">Cancelar</Button>
          <Button onClick={() => template && onSave({ ...template, name, message })} className="h-10 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md px-10 transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20">Salvar modelo</Button>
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
      <DialogContent className="admin-shell-content bg-[#0D0F12] border border-[#282D33] rounded-lg shadow-2xl max-w-lg p-0 overflow-hidden">
        <DialogHeader className="p-6 border-b border-[#282D33] bg-[#0D0F12]">
          <DialogTitle className="text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <AlarmClock className="h-5 w-5 text-[#3B82F6]" />
            {initial ? "Editar follow-up" : "Novo follow-up"}
          </DialogTitle>
        </DialogHeader>
        <div className="p-6 space-y-5 bg-[#0D0F12]">
          <div>
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Cliente existente</Label>
            <select
              value={clientId}
              onChange={(e) => pickClient(e.target.value)}
              className="h-10 w-full rounded-md border border-[#282D33] bg-[#121519] px-3 text-sm text-[#F1F3F5] focus:outline-none transition-all"
            >
              <option value="">— Novo contato —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#191D22] text-[#F1F3F5]">{c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519]" />
            </div>
            <div>
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">WhatsApp</Label>
              <Input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519]" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Data do contato</Label>
              <Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="h-10 border-[#282D33] bg-[#121519] text-[#F1F3F5] rounded-md focus:bg-[#121519] [color-scheme:dark]" />
            </div>
            <div>
              <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Modelo padrão</Label>
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="h-10 w-full rounded-md border border-[#282D33] bg-[#121519] px-3 text-sm text-[#F1F3F5] focus:outline-none transition-all"
              >
                <option value="">— Primeiro modelo —</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <Label className="text-[10px] font-bold uppercase tracking-wider text-[#A7ADB5]">Observação</Label>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="border-[#282D33] bg-[#121519] text-[#F1F3F5] placeholder:text-[#737A84] rounded-md focus:bg-[#121519]" />
          </div>
        </div>
        <DialogFooter className="bg-[#0D0F12] border-t border-[#282D33] p-6 flex justify-between items-center gap-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-10 rounded-md text-[#A7ADB5] hover:text-[#F1F3F5] hover:bg-[#191D22]">
            Cancelar
          </Button>
          <Button onClick={handleSave} className="h-10 bg-[#3B82F6] hover:bg-[#3B82F6]/90 text-white font-bold rounded-md px-10 transition-all shadow-lg shadow-blue-500/10 border border-blue-400/20">
            Salvar follow-up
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
