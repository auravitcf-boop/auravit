import { useEffect, useMemo, useState } from "react";
import {
  AlarmClock,
  CheckCircle2,
  ChevronDown,
  MessageCircle,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  UserRound,
  Search,
  CalendarClock,
  CalendarDays,
  Clock,
  Users,
  ArrowLeft,
  Package,
  ShoppingCart,
  History,
  MapPin,
  Phone,
  StickyNote,
  Check,
  MoreHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useWhatsappSend } from "@/hooks/useWhatsappSend";

import { brl, digitsOnly, formatDate, maskPhone, waLink } from "@/utils/format";
import type { Order, OrderItem } from "@/types";
import { daysUntil, followUpStatus, itemDurationDays, orderFollowUpAt } from "@/utils/followup";
import {
  useOrders,
  useOrderMutations,
  useClients,
  useCustomFollowUps,
  useInternalNotes,
  useProducts,
} from "@/hooks/useDb";
import {
  useFollowUpTemplates,
  renderTemplate,
  newTemplateId,
  TEMPLATE_VARS,
  type FollowUpTemplate,
} from "@/utils/followupTemplates";
import {
  newCustomFollowUpId,
  noteDueLabel,
  noteStatus,
  todayISO,
  type CustomFollowUp,
  type InternalNote,
  type NoteStatus,
} from "@/utils/customFollowUps";
import { ClientSearchResults } from "./ClientSearchResults";
import { SITUATIONS, clientSituation } from "./ClientsTab";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const DAY = 24 * 60 * 60 * 1000;

type StatusKind = "upcoming" | "due" | "overdue" | "done";
const GROUPS = [
  {
    id: "overdue" as const,
    label: "Atrasados",
    text: "text-destructive",
    pill: "bg-destructive/15 text-destructive",
    Icon: Clock,
  },
  { id: "due" as const, label: "Hoje", text: "text-warning", pill: "bg-warning/15 text-warning", Icon: Clock },
  {
    id: "upcoming" as const,
    label: "Próximos",
    text: "text-primary",
    pill: "bg-primary/15 text-primary",
    Icon: CalendarDays,
  },
  {
    id: "done" as const,
    label: "Concluídos",
    text: "text-success",
    pill: "bg-success/15 text-success",
    Icon: CheckCircle2,
  },
];
const initialsOf = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";
const TABS: { id: StatusKind; label: string }[] = [
  { id: "overdue", label: "Atrasados" },
  { id: "due", label: "Hoje" },
  { id: "upcoming", label: "Próximos" },
  { id: "done", label: "Concluídos" },
];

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
  const { notes } = useInternalNotes();

  const [view, setView] = useState<"clients" | "notes">("clients");
  const [manageOpen, setManageOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<FollowUpTemplate | null>(null);
  const [newFuOpen, setNewFuOpen] = useState(false);
  const [editingFu, setEditingFu] = useState<CustomFollowUp | null>(null);
  const [tab, setTab] = useState<StatusKind>("overdue");
  const [q, setQ] = useState("");
  /** Situação escolhida nos filtros ("" = agenda normal). */
  const [situation, setSituation] = useState("");
  const { data: clients = [] } = useClients();
  const situations = useMemo(() => {
    const byPhone = new Map(clients.map((c) => [digitsOnly(c.whatsapp || "").slice(-9), c.id]));
    const last = new Map<string, number>();
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      const id = o.clientId ?? byPhone.get(digitsOnly(o.clientPhone || "").slice(-9));
      if (id) last.set(id, Math.max(last.get(id) ?? 0, o.createdAt));
    }
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return clients
      .map((c) => ({ c, last: last.get(c.id) ?? 0, s: clientSituation(last.get(c.id), monthStart) }))
      .sort((a, b) => b.last - a.last || a.c.name.localeCompare(b.c.name, "pt-BR"));
  }, [clients, orders]);
  const situationList = situations.filter(({ c, s }) => {
    if (s.label !== situation) return false;
    const t = q.trim().toLowerCase();
    if (!t) return true;
    const digits = digitsOnly(t);
    return c.name.toLowerCase().includes(t) || (!!digits && digitsOnly(c.whatsapp || "").includes(digits));
  });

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

  const { data: products = [] } = useProducts();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const matchQ = (r: Row) => {
    const t = q.trim().toLowerCase();
    if (!t) return true;
    const n = r.kind === "order" ? r.o.clientName : r.c.clientName;
    const ph = r.kind === "order" ? r.o.clientPhone : r.c.clientPhone;
    return n.toLowerCase().includes(t) || (ph ?? "").includes(t);
  };
  // Agenda do dia (layout A, escolhido em 21/11/2026): Atrasados, Hoje, Próximos 7 dias, Depois, Concluídos.
  const selected = rows.find((r) => `${r.kind}-${r.id}` === selectedKey) ?? null;
  const weekEnd = Date.now() + 7 * DAY;
  const agenda = [
    { id: "overdue", label: "Atrasados", dot: "bg-destructive", items: buckets.overdue, open: true },
    { id: "due", label: "Hoje", dot: "bg-warning", items: buckets.due, open: true },
    {
      id: "week",
      label: "Próximos 7 dias",
      dot: "bg-primary",
      items: buckets.upcoming.filter((r) => r.at <= weekEnd),
      open: true,
    },
    {
      id: "later",
      label: "Depois",
      dot: "bg-muted-foreground",
      items: buckets.upcoming.filter((r) => r.at > weekEnd),
      open: false,
    },
    {
      id: "done",
      label: "Concluídos",
      dot: "bg-success",
      items: [...buckets.done].sort((x, y) => y.at - x.at),
      open: false,
    },
  ] as const;
  const markDone = async (r: Row) => {
    if (r.kind === "order") {
      await setFollowUp.mutateAsync({ id: r.id, done: true });
    } else {
      await setCFDone.mutateAsync({ id: r.id, done: true });
    }
    toast.success("Lembrete concluído");
  };
  const reopen = async (r: Row) => {
    if (r.kind === "order") {
      await setFollowUp.mutateAsync({ id: r.id, done: false });
    } else {
      await setCFDone.mutateAsync({ id: r.id, done: false });
    }
  };

  const viewTabs = (
    <div className="inline-flex max-w-full shrink-0 self-start rounded-full border border-border bg-card p-1">
      {(
        [
          { id: "clients", label: "Clientes", count: rows.filter((r) => r.status !== "done").length },
          { id: "notes", label: "Anotações", count: notes.filter((n) => !n.done).length },
        ] as const
      ).map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={view === t.id}
          onClick={() => setView(t.id)}
          className={`flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition ${
            view === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {t.label}
          <span className="num text-[11px] opacity-70">{t.count}</span>
        </button>
      ))}
    </div>
  );

  const header = (withActions: boolean) => (
    <div className="flex min-w-0 items-center gap-2.5">
      <h1 className="min-w-0 truncate font-display text-2xl font-extrabold tracking-tight text-foreground">
        Lembretes
      </h1>
      {withActions && (
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setManageOpen(true)}
            aria-label="Modelos"
            className="h-11 rounded-[10px] border-border bg-transparent px-3 font-bold sm:px-3.5"
          >
            <MessageCircle className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Modelos</span>
          </Button>
          <Button
            onClick={() => {
              setEditingFu(null);
              setNewFuOpen(true);
            }}
            className="h-11 rounded-[10px] px-4 font-bold"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Novo lembrete
          </Button>
        </div>
      )}
    </div>
  );

  if (view === "notes") {
    return (
      <div className="space-y-5 text-muted-foreground">
        {header(false)}
        {viewTabs}
        <InternalNotesTab />
      </div>
    );
  }

  const openDetail = (r: Row) => setSelectedKey(`${r.kind}-${r.id}`);
  const anyMatch = rows.some((r) => r.status !== "done" && matchQ(r));

  return (
    <div className="space-y-5 text-muted-foreground">
      {header(true)}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TABS.map((t) => (
          <div key={t.id} className="min-w-0 rounded-xl border border-border bg-card px-4 py-3.5 sm:px-5">
            <p className="truncate text-[13px] text-muted-foreground">{t.label}</p>
            <p
              className={`num mt-1 text-2xl font-extrabold ${
                t.id === "overdue" && buckets.overdue.length > 0 ? "text-destructive" : "text-foreground"
              }`}
            >
              {buckets[t.id].length}
            </p>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {viewTabs}
        <div className="relative w-full sm:flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar cliente ou telefone"
            className="h-[46px] rounded-full border-border bg-card pl-11 pr-4 text-sm text-foreground shadow-none"
          />
        </div>
      </div>
      <div>
      <div className="-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {[
          { id: "", label: "Todos", n: clients.length, color: "" },
          ...SITUATIONS.map((s) => ({
            id: s.label,
            label: s.label,
            n: situations.filter((x) => x.s.label === s.label).length,
            color: s.color,
          })),
        ].map((c) => (
          <button
            key={c.id || "all"}
            type="button"
            aria-pressed={situation === c.id}
            onClick={() => setSituation(c.id)}
            className={`tap inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-bold transition ${
              situation === c.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {c.color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />}
            {c.label} <span className="num text-[11px] opacity-70">{c.n}</span>
          </button>
        ))}
      </div>
      </div>

      {situation && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {situationList.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum cliente nesta situação.</p>
          ) : (
            <ul className="divide-y divide-[#222931]">
              {(expanded.situation ? situationList : situationList.slice(0, 30)).map(({ c, s, last }) => {
                const wa = waLink(c.whatsapp);
                return (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7]">
                      {initialsOf(c.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold text-foreground">{c.name}</span>
                      <span className="num block truncate text-[13px] text-muted-foreground">
                        <span className="font-bold" style={{ color: s.color }}>
                          {s.label}
                        </span>
                        {last > 0 && ` · última compra ${new Date(last).toLocaleDateString("pt-BR")}`}
                      </span>
                    </span>
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp de ${c.name}`}
                        className="tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] bg-success/15 px-3 text-[13px] font-bold text-success transition hover:bg-success/25"
                      >
                        <MessageCircle className="h-4 w-4" /> <span className="hidden sm:inline">WhatsApp</span>
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {situationList.length > 30 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => ({ ...e, situation: !e.situation }))}
              className="w-full border-t border-[#222931] py-3 text-[13px] font-bold text-[#6db5f7]"
            >
              {expanded.situation ? "Ver menos" : `Ver mais ${situationList.length - 30}`}
            </button>
          )}
        </div>
      )}

      {!situation && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {agenda.map((g) => {
            const list = g.items.filter(matchQ);
            const renderRow = (r: Row) => (
              <AgendaRow
                key={`${r.kind}-${r.id}`}
                row={r}
                templates={templates}
                onOpen={openDetail}
                onDone={markDone}
                onReopen={reopen}
                onEditCustom={(cf) => {
                  setEditingFu(cf);
                  setNewFuOpen(true);
                }}
                onDeleteCustom={(id) => removeCF.mutate(id, { onSuccess: () => toast.success("Lembrete removido") })}
              />
            );
            const limit = g.id === "later" ? 3 : 8;
            const showAll = !!expanded[g.id];
            const isDone = g.id === "done";
            const isOpen = !isDone || !!expanded["open-done"];
            // "Hoje" aparece sempre (mesmo vazio); os outros grupos só quando têm contato
            if (list.length === 0 && !(g.id === "due" && !q.trim())) return null;
            const band =
              "flex w-full items-center gap-2 bg-[#12161b] px-4 py-2.5 text-left text-[13px] font-extrabold text-foreground";
            const bandText = (
              <>
                <span className={`h-2 w-2 rounded-full ${g.dot}`} />
                {g.label}
                <span className="num text-xs font-bold text-muted-foreground">{list.length}</span>
              </>
            );
            return (
              <section key={g.id} className="border-t border-border first:border-t-0">
                {isDone ? (
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => ({ ...e, "open-done": !isOpen }))}
                    aria-expanded={isOpen}
                    className={band}
                  >
                    {bandText}
                    <ChevronDown
                      className={`ml-auto h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                ) : (
                  <h2 className={band}>{bandText}</h2>
                )}
                {isOpen &&
                  (list.length === 0 ? (
                    <p className="px-4 py-4 text-[13px] text-muted-foreground">Nenhum contato para hoje.</p>
                  ) : (
                    <ul className="divide-y divide-[#222931]">
                      {(showAll ? list : list.slice(0, limit)).map(renderRow)}
                    </ul>
                  ))}
                {isOpen && list.length > limit && (
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => ({ ...e, [g.id]: !showAll }))}
                    className="flex w-full items-center justify-center gap-1 border-t border-[#222931] py-3 text-[13px] font-bold text-[#6db5f7]"
                  >
                    {showAll ? "Ver menos" : `Ver mais ${list.length - limit}`}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
      {!situation && q.trim() && !anyMatch && (
        <p className="py-10 text-center text-sm text-muted-foreground">Nenhum lembrete encontrado.</p>
      )}

      <Dialog open={!!selected} onOpenChange={(v) => !v && setSelectedKey(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto border-0 bg-transparent p-0 shadow-none">
          <DialogHeader className="sr-only">
            <DialogTitle>Lembrete</DialogTitle>
          </DialogHeader>
          {selected && (
            <FollowUpDetail
              key={selectedKey!}
              row={selected}
              templates={templates}
              orders={orders}
              products={products}
              onBack={() => setSelectedKey(null)}
              onDone={markDone}
              onReopen={reopen}
              onEditCustom={(c) => {
                setEditingFu(c);
                setNewFuOpen(true);
              }}
              onDeleteCustom={(id) => {
                removeCF.mutate(id, {
                  onSuccess: () => {
                    toast.success("Lembrete removido");
                    setSelectedKey(null);
                  },
                });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <ManageTemplatesDialog
        open={manageOpen}
        onOpenChange={setManageOpen}
        templates={templates}
        onEdit={(t) => setEditingTpl(t)}
        onNew={() => setEditingTpl({ id: newTemplateId(), name: "", message: "" })}
        onDelete={(id) => {
          removeTpl(id);
          toast.success("Modelo removido");
        }}
        onReset={() => {
          resetTpl();
          toast.success("Modelos restaurados");
        }}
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
        onOpenChange={(v) => {
          setNewFuOpen(v);
          if (!v) setEditingFu(null);
        }}
        initial={editingFu}
        templates={templates}
        onSave={async (f) => {
          try {
            await saveCF.mutateAsync(f);
          } catch (err: any) {
            toast.error(
              err?.message
                ? `Não foi possível salvar o lembrete: ${err.message}`
                : "Não foi possível salvar o lembrete",
            );
            return;
          }
          setNewFuOpen(false);
          setEditingFu(null);
          toast.success(editingFu ? "Lembrete atualizado" : "Lembrete criado");
        }}
      />
    </div>
  );
}

/** Linha da agenda: nome (abre o detalhe), quando falar, WhatsApp e Feito. */
function AgendaRow({
  row,
  templates,
  onOpen,
  onDone,
  onReopen,
  onEditCustom,
  onDeleteCustom,
}: {
  row: Row;
  templates: FollowUpTemplate[];
  onOpen: (r: Row) => void;
  onDone: (r: Row) => void;
  onReopen: (r: Row) => void;
  onEditCustom: (c: CustomFollowUp) => void;
  onDeleteCustom: (id: string) => void;
}) {
  const isOrder = row.kind === "order";
  const name = isOrder ? row.o.clientName : row.c.clientName;
  const phone = isOrder ? row.o.clientPhone : row.c.clientPhone;
  const d = daysUntil(row.at);
  const status = row.status;
  const when =
    status === "overdue"
      ? `atrasado há ${Math.abs(d)} dia${Math.abs(d) === 1 ? "" : "s"}`
      : status === "due"
        ? "hoje"
        : status === "done"
          ? "feito"
          : d === 1
            ? "amanhã"
            : `em ${d} dias`;
  const since = isOrder ? Math.max(0, Math.floor((Date.now() - row.o.createdAt) / DAY)) : null;
  const what = isOrder
    ? `Último pedido há ${since} dia${since === 1 ? "" : "s"} · ${row.o.items[0]?.name ?? ""}`
    : row.c.note || "Lembrete manual";

  const vars = buildVars(row);
  const preferredTplId = isOrder ? undefined : row.c.templateId;
  const primaryTpl = templates.find((t) => t.id === preferredTplId) ?? templates[0];
  const emptyHref = waLink(phone);
  const waSend = useWhatsappSend();
  const sendApi = async (text: string) => {
    const ok = await waSend(phone, text, "followup", row.id);
    if (ok && status !== "done") onDone(row);
  };
  const whenColor =
    status === "overdue"
      ? "#ff8585"
      : status === "due"
        ? "#f7bd5a"
        : status === "done"
          ? "#4ade9c"
          : row.at <= Date.now() + 7 * DAY
            ? "#6db5f7"
            : "#9aa4ae";

  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2.5 px-4 py-3 transition hover:bg-secondary/30 sm:grid-cols-[minmax(0,1fr)_110px_auto] sm:gap-3.5 ${status === "done" ? "opacity-70" : ""}`}
    >
      <button type="button" onClick={() => onOpen(row)} className="flex min-w-0 items-center gap-3 text-left">
        <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7]">
          {initialsOf(name)}
        </span>
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[15px] font-bold text-foreground">{name}</span>
            <span className="shrink-0 rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
              {isOrder ? "Recompra" : "Manual"}
            </span>
          </span>
          <span className="block truncate text-[13px] text-muted-foreground">{what}</span>
        </span>
      </button>
      <span className="whitespace-nowrap text-right text-xs font-bold sm:text-left" style={{ color: whenColor }}>
        {when}
      </span>
      <div className="col-span-2 flex items-center gap-1.5 sm:col-span-1">
        {!emptyHref ? (
          <span
            title="Cliente sem WhatsApp válido"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-border px-3 text-[13px] font-bold opacity-40 sm:flex-none"
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </span>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="tap inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-success/15 px-3 text-[13px] font-bold text-success transition hover:bg-success/25 sm:flex-none">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-[10px] p-1.5">
              <DropdownMenuLabel className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                Enviar com modelo
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {primaryTpl && (
                <DropdownMenuItem
                  onClick={() => sendApi(renderTemplate(primaryTpl.message, vars))}
                  className="cursor-pointer text-xs font-semibold"
                >
                  Enviar agora · {primaryTpl.name}
                </DropdownMenuItem>
              )}
              {templates.map((t) => {
                const href = waLink(phone, renderTemplate(t.message, vars));
                if (!href) return null;
                return (
                  <DropdownMenuItem key={t.id} asChild className="cursor-pointer text-xs">
                    <a href={href} target="_blank" rel="noopener noreferrer">
                      Abrir no WhatsApp · {t.name}
                    </a>
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onOpen(row)} className="cursor-pointer text-xs">
                Escrever mensagem…
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="cursor-pointer text-xs">
                <a href={emptyHref} target="_blank" rel="noopener noreferrer">
                  Sem modelo (vazia)
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {status === "done" ? (
          <button
            type="button"
            onClick={() => onReopen(row)}
            className="tap inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-border px-3 text-[13px] font-bold text-foreground transition hover:bg-secondary sm:flex-none"
          >
            <AlarmClock className="h-4 w-4" /> Reabrir
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onDone(row)}
            className="tap inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-border px-3 text-[13px] font-bold text-foreground transition hover:bg-secondary sm:flex-none"
          >
            <Check className="h-4 w-4" /> Feito
          </button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="Mais opções"
              className="tap grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl p-1">
            <DropdownMenuItem onClick={() => onOpen(row)} className="cursor-pointer text-xs">
              <UserRound className="mr-2 h-3.5 w-3.5" /> Ver detalhes
            </DropdownMenuItem>
            {!isOrder && (
              <>
                <DropdownMenuItem onClick={() => onEditCustom(row.c)} className="cursor-pointer text-xs">
                  <Pencil className="mr-2 h-3.5 w-3.5" /> Editar
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onDeleteCustom(row.c.id)}
                  className="cursor-pointer text-xs text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" /> Excluir
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

function Section({
  items,
  templates,
  onDone,
  onReopen,
  onEditCustom,
  onDeleteCustom,
  emptyLabel,
  muted,
}: {
  items: Row[];
  templates: FollowUpTemplate[];
  onDone: (r: Row) => void;
  onReopen: (r: Row) => void;
  onEditCustom: (c: CustomFollowUp) => void;
  onDeleteCustom: (id: string) => void;
  emptyLabel: string;
  muted?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="hidden grid-cols-[minmax(0,2fr)_1fr_minmax(0,1.4fr)_1fr_1fr_auto] gap-4 border-b border-border px-5 py-3 text-xs font-medium text-muted-foreground lg:grid">
        <span>Cliente</span>
        <span>Último pedido</span>
        <span>Produto</span>
        <span>Valor</span>
        <span>Prazo</span>
        <span className="w-[148px] text-right">Ações</span>
      </div>
      {items.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground">{emptyLabel}</div>
      ) : (
        <ul className="divide-y divide-border/60">
          {items.map((r) => (
            <RowItem
              key={`${r.kind}-${r.id}`}
              row={r}
              templates={templates}
              onDone={onDone}
              onReopen={onReopen}
              onEditCustom={onEditCustom}
              onDeleteCustom={onDeleteCustom}
              muted={muted}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RowItem({
  row,
  templates,
  onDone,
  onReopen,
  onEditCustom,
  onDeleteCustom,
  muted,
}: {
  row: Row;
  templates: FollowUpTemplate[];
  onDone: (r: Row) => void;
  onReopen: (r: Row) => void;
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
    status === "overdue"
      ? "Atrasado"
      : status === "due"
        ? "Hoje"
        : status === "done"
          ? "Concluído"
          : d === 1
            ? "Amanhã"
            : `Em ${d} dias`;
  const tone = status === "overdue" ? "danger" : status === "due" ? "warn" : status === "done" ? "success" : "brand";

  const vars = buildVars(row);
  const preferredTplId = isOrder ? undefined : row.c.templateId;
  const primaryTpl = templates.find((t) => t.id === preferredTplId) ?? templates[0];
  const primaryHref = primaryTpl ? waLink(phoneRaw, renderTemplate(primaryTpl.message, vars)) : waLink(phoneRaw);
  const emptyHref = waLink(phoneRaw);
  const waDisabled = !emptyHref;
  const waSend = useWhatsappSend();
  const sendApi = async (text: string) => {
    const ok = await waSend(phoneRaw, text, "followup", row.id);
    if (ok && status !== "done") onDone(row);
  };

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?";
  const pill =
    status === "overdue"
      ? "bg-destructive/15 text-destructive"
      : status === "due"
        ? "bg-warning/15 text-warning"
        : status === "done"
          ? "bg-success/15 text-success"
          : "bg-primary/15 text-primary";
  const prazo = status === "overdue" ? `há ${Math.abs(d)} dia${Math.abs(d) === 1 ? "" : "s"}` : label;
  const iconBtn =
    "tap grid h-9 w-9 place-items-center rounded-xl border border-border bg-secondary/50 text-muted-foreground transition hover:bg-secondary hover:text-foreground";

  return (
    <li
      className={`grid grid-cols-1 items-center gap-3 px-5 py-3.5 transition hover:bg-secondary/30 lg:grid-cols-[minmax(0,2fr)_1fr_minmax(0,1.4fr)_1fr_1fr_auto] lg:gap-4 ${muted ? "opacity-60" : ""}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
          {initials}
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{name}</span>
            {!isOrder && (
              <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase text-muted-foreground">
                manual
              </span>
            )}
          </span>
          <span className="num block truncate text-xs text-muted-foreground">{maskPhone(phone)}</span>
        </span>
      </div>
      <span className="num text-sm text-foreground">{isOrder ? formatDate(row.o.createdAt).split(",")[0] : "—"}</span>
      <span className="flex min-w-0 flex-wrap gap-1.5">
        {isOrder ? (
          row.o.items.slice(0, 2).map((it, idx) => (
            <span key={it.id ?? idx} className="truncate rounded-lg bg-secondary px-2 py-1 text-[11px] text-foreground">
              <span className="num font-bold">{it.quantity}×</span> {it.name}
            </span>
          ))
        ) : (
          <span className="truncate text-xs text-muted-foreground">{row.c.note || "Lembrete manual"}</span>
        )}
      </span>
      <span className="num text-sm font-semibold text-foreground">{isOrder ? brl(row.o.total) : "—"}</span>
      <span>
        <span className={`inline-flex whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${pill}`}>
          {prazo}
        </span>
      </span>
      <div className="flex w-[148px] items-center justify-end gap-1.5">
        {waDisabled ? (
          <span title="Cliente sem WhatsApp válido" className={iconBtn + " opacity-40"}>
            <MessageCircle className="h-4 w-4" />
          </span>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="Enviar WhatsApp"
                className="tap grid h-9 w-9 place-items-center rounded-xl bg-success text-primary-foreground transition hover:opacity-90"
              >
                <MessageCircle className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-xl p-1">
              <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Enviar com modelo
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {primaryHref && primaryTpl && (
                <DropdownMenuItem
                  onClick={() => sendApi(renderTemplate(primaryTpl.message, vars))}
                  className="cursor-pointer text-xs font-semibold"
                >
                  Enviar agora · {primaryTpl.name}
                </DropdownMenuItem>
              )}
              {primaryHref && primaryTpl && (
                <DropdownMenuItem asChild className="cursor-pointer text-xs">
                  <a href={primaryHref} target="_blank" rel="noopener noreferrer">
                    Abrir no WhatsApp · {primaryTpl.name}
                  </a>
                </DropdownMenuItem>
              )}
              {templates
                .filter((t) => t.id !== primaryTpl?.id)
                .map((t) => {
                  const href = waLink(phoneRaw, renderTemplate(t.message, vars));
                  if (!href) return null;
                  return (
                    <DropdownMenuItem key={t.id} asChild className="cursor-pointer text-xs">
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {t.name}
                      </a>
                    </DropdownMenuItem>
                  );
                })}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="cursor-pointer text-xs">
                <a href={emptyHref!} target="_blank" rel="noopener noreferrer">
                  Sem modelo (vazia)
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {status === "done" ? (
          <button onClick={() => onReopen(row)} title="Reabrir" className={iconBtn}>
            <AlarmClock className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={() => onDone(row)} title="Concluir" className={iconBtn}>
            <CheckCircle2 className="h-4 w-4" />
          </button>
        )}
        {!isOrder && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button aria-label="Mais opções" className={iconBtn}>
                <ChevronDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl p-1">
              <DropdownMenuItem onClick={() => onEditCustom(row.c)} className="cursor-pointer text-xs">
                <Pencil className="mr-2 h-3.5 w-3.5" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDeleteCustom(row.c.id)}
                className="cursor-pointer text-xs text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" /> Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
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
      data_pedido: new Date(o.createdAt).toLocaleDateString("pt-BR"),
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

function MiniStat({
  label,
  hint,
  value,
  tone,
}: {
  label: string;
  hint: string;
  value: number;
  tone: "danger" | "warn" | "brand" | "leaf";
}) {
  const cfg = {
    danger: { cls: "bg-destructive text-destructive-foreground", Icon: Clock },
    warn: { cls: "bg-warning text-primary-foreground", Icon: CalendarClock },
    brand: { cls: "bg-primary text-primary-foreground", Icon: CalendarDays },
    leaf: { cls: "bg-success text-primary-foreground", Icon: CheckCircle2 },
  }[tone];
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
      <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${cfg.cls}`}>
        <cfg.Icon className="h-6 w-6" />
      </span>
      <div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="num text-3xl font-bold leading-tight text-foreground">{value}</div>
        <div className="text-xs text-muted-foreground">{hint}</div>
      </div>
    </div>
  );
}

/* ---------------- Dialogs ---------------- */

function ManageTemplatesDialog({
  open,
  onOpenChange,
  templates,
  onEdit,
  onNew,
  onDelete,
  onReset,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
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
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{t.message}</p>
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
  template,
  onClose,
  onSave,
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
    <Dialog
      open={!!template}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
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
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground/60">
                Identificação do Modelo
              </Label>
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
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground/60">
                  Corpo da Mensagem
                </Label>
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
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
                Variáveis Disponíveis
              </p>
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
  open,
  onOpenChange,
  initial,
  templates,
  onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: CustomFollowUp | null;
  templates: FollowUpTemplate[];
  onSave: (f: CustomFollowUp) => void;
}) {
  const { data: clients = [] } = useClients();
  const [clientId, setClientId] = useState<string>("");
  const [clientQ, setClientQ] = useState("");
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
      setClientId("");
      setName("");
      setPhone("");
      setDueAt(toDateInput(Date.now() + DAY));
      setNote("");
      setTemplateId("");
    }
  }, [initial?.id, open]);

  const pickClient = (id: string) => {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    if (c) {
      setName(c.name);
      setPhone(c.whatsapp);
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Informe o nome do contato");
      return;
    }
    if (digitsOnly(phone).length < 10) {
      toast.error("Informe um WhatsApp válido");
      return;
    }
    const ts = fromDateInput(dueAt);
    if (!ts) {
      toast.error("Informe uma data válida");
      return;
    }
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
            {initial ? "Editar lembrete" : "Novo lembrete"}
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
                  <Label className="text-xs font-bold text-muted-foreground/80">Buscar cliente</Label>
                  {clientId ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-foreground">{name}</div>
                        <div className="text-xs text-muted-foreground">{maskPhone(phone)}</div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setClientId("");
                          setName("");
                          setPhone("");
                        }}
                        className="shrink-0 rounded-lg border-border"
                      >
                        Trocar cliente
                      </Button>
                    </div>
                  ) : (
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/40" />
                      <Input
                        value={clientQ}
                        onChange={(e) => setClientQ(e.target.value)}
                        placeholder="Buscar cliente por nome ou WhatsApp..."
                        className="h-10 rounded-lg border-border bg-muted/20 pl-9 text-foreground focus:border-primary"
                      />
                      {clientQ.trim().length > 0 && (
                        <ClientSearchResults
                          clients={clients}
                          q={clientQ}
                          onPick={(c) => {
                            pickClient(c.id);
                            setClientQ("");
                          }}
                        />
                      )}
                    </div>
                  )}
                  {!clientId && (
                    <p className="text-[11px] text-muted-foreground">
                      Ou preencha nome e WhatsApp abaixo para um contato manual.
                    </p>
                  )}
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
                  <Label className="text-xs font-bold text-muted-foreground/80">Data do lembrete</Label>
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
                    <option value="" className="bg-popover">
                      — Sem modelo padrão —
                    </option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id} className="bg-popover">
                        {t.name}
                      </option>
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
            {initial ? "Atualizar Agendamento" : "Criar lembrete"}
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

function FollowUpDetail({
  row,
  templates,
  orders,
  products,
  onBack,
  onDone,
  onReopen,
  onEditCustom,
  onDeleteCustom,
}: {
  row: Row;
  templates: FollowUpTemplate[];
  orders: Order[];
  products: import("@/types").Product[];
  onBack: () => void;
  onDone: (r: Row) => void;
  onReopen: (r: Row) => void;
  onEditCustom: (c: CustomFollowUp) => void;
  onDeleteCustom: (id: string) => void;
}) {
  const isOrder = row.kind === "order";
  const name = isOrder ? row.o.clientName : row.c.clientName;
  const phone = isOrder ? row.o.clientPhone : row.c.clientPhone;
  const city = isOrder ? [row.o.deliveryCity, row.o.deliveryState].filter(Boolean).join(" - ") : "";
  const digits = digitsOnly(phone || "").slice(-9);
  const clientId = isOrder ? row.o.clientId : row.c.clientId;
  const history = orders
    .filter(
      (o) =>
        o.status !== "cancelled" &&
        ((clientId && o.clientId === clientId) || (digits && digitsOnly(o.clientPhone || "").slice(-9) === digits)),
    )
    .sort((a, b) => b.createdAt - a.createdAt);
  const total = history.reduce((s, o) => s + o.total, 0);
  const first = history.length ? history[history.length - 1].createdAt : null;
  const last = isOrder ? row.o : history[0];
  const firstItem = last?.items[0];
  const prod = firstItem ? products.find((p) => p.id === firstItem.productId) : undefined;

  const vars = buildVars(row);
  const defaultTpl = templates.find((t) => t.id === (isOrder ? undefined : row.c.templateId)) ?? templates[0];
  const [tplId, setTplId] = useState(defaultTpl?.id ?? "");
  const [msg, setMsg] = useState(defaultTpl ? renderTemplate(defaultTpl.message, vars) : "");
  const href = waLink(phone, msg);
  const done = row.status === "done";
  const waSend = useWhatsappSend();
  const [sending, setSending] = useState(false);

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-sm text-primary lg:hidden">
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-primary/15 text-lg font-bold text-primary">
          {initialsOf(name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-xl font-bold text-foreground">{name}</h3>
            <span
              className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${history.length ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground"}`}
            >
              {history.length ? "Cliente ativo" : "Sem pedidos"}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="num flex items-center gap-1.5">
              <Phone className="h-4 w-4" /> {maskPhone(phone || "") || "—"}
            </span>
            {city && (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" /> {city}
              </span>
            )}
          </div>
        </div>
        {!isOrder && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onEditCustom(row.c)} className="rounded-xl">
              <Pencil className="mr-1.5 h-4 w-4" /> Editar
            </Button>
            <Button variant="outline" onClick={() => onDeleteCustom(row.c.id)} className="rounded-xl text-destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-border bg-secondary/30 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <Package className="h-4 w-4" /> Último pedido
          </div>
          {last && firstItem ? (
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-background">
                {prod?.image ? (
                  <img src={prod.image} alt="" className="h-full w-full object-contain" />
                ) : (
                  <Package className="h-6 w-6 text-muted-foreground" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-foreground">
                  {last.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}
                </div>
                <div className="num mt-1 text-lg font-bold text-foreground">{brl(last.total)}</div>
                <div className="num text-xs text-muted-foreground">
                  Pedido em {formatDate(last.createdAt).split(",")[0]}
                  {isOrder ? ` · fim ${formatDate(orderEnd(row.o)).split(",")[0]}` : ""}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {!isOrder && row.c.note ? row.c.note : "Sem pedidos registrados."}
            </p>
          )}
        </div>
        <div className="space-y-3 rounded-2xl border border-border bg-secondary/30 p-4">
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-5 w-5 text-muted-foreground" />
            <div>
              <div className="text-xs text-muted-foreground">Total em compras</div>
              <div className="num text-lg font-bold text-foreground">{brl(total)}</div>
              <div className="text-xs text-muted-foreground">
                em {history.length} pedido{history.length === 1 ? "" : "s"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 border-t border-border pt-3">
            <CalendarDays className="h-5 w-5 text-muted-foreground" />
            <div>
              <div className="text-xs text-muted-foreground">Cliente desde</div>
              <div className="num font-bold text-foreground">
                {first ? new Date(first).toLocaleDateString("pt-BR") : "—"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <MessageCircle className="h-4 w-4" /> Mensagem para WhatsApp
          </div>
          <select
            value={tplId}
            onChange={(e) => {
              setTplId(e.target.value);
              const t = templates.find((x) => x.id === e.target.value);
              setMsg(t ? renderTemplate(t.message, vars) : "");
            }}
            className="h-9 rounded-xl border border-border bg-secondary px-3 text-sm text-foreground"
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value="">Sem modelo</option>
          </select>
        </div>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_160px]">
          <Textarea
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            className="min-h-32 rounded-xl bg-secondary/40"
          />
          <div className="space-y-1.5">
            <div className="text-xs text-muted-foreground">Variáveis disponíveis:</div>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_VARS.map((v) => (
                <span
                  key={v.key}
                  className="rounded-lg bg-primary/15 px-2 py-0.5 text-[11px] text-primary"
                >{`{${v.key}}`}</span>
              ))}
            </div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {href ? (
            <button
              type="button"
              disabled={sending || !msg.trim()}
              onClick={async () => {
                setSending(true);
                const ok = await waSend(phone, msg, "followup", row.id);
                setSending(false);
                if (ok && !done) onDone(row);
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-success font-bold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              <MessageCircle className="h-5 w-5" /> {sending ? "Enviando…" : "Enviar agora"}
            </button>
          ) : (
            <span className="flex h-12 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
              Cliente sem WhatsApp válido
            </span>
          )}
          <Button
            variant="outline"
            onClick={() => (done ? onReopen(row) : onDone(row))}
            className="h-12 rounded-xl font-semibold"
          >
            {done ? (
              <>
                <AlarmClock className="mr-2 h-4 w-4" /> Reabrir
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-2 h-4 w-4" /> Marcar como concluído
              </>
            )}
          </Button>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
          <History className="h-4 w-4" /> Histórico de compras
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma compra registrada.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {history.slice(0, 8).map((o) => (
              <li key={o.id} className="grid grid-cols-[90px_minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm">
                <span className="num flex items-center gap-2 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  {new Date(o.createdAt).toLocaleDateString("pt-BR")}
                </span>
                <span className="truncate text-foreground">
                  {o.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}
                </span>
                <span className="num font-semibold text-foreground">{brl(o.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// ======== Anotações internas (aba "Anotações") ========

const NOTE_GROUPS: {
  id: NoteStatus;
  label: string;
  Icon: typeof Clock;
  text: string;
  border: string;
  pill: string;
}[] = [
  {
    id: "overdue",
    label: "Atrasadas",
    Icon: Clock,
    text: "text-destructive",
    border: "border-t-destructive",
    pill: "bg-destructive/15 text-destructive",
  },
  {
    id: "today",
    label: "Hoje",
    Icon: Clock,
    text: "text-warning",
    border: "border-t-warning",
    pill: "bg-warning/15 text-warning",
  },
  {
    id: "upcoming",
    label: "Próximas",
    Icon: CalendarDays,
    text: "text-primary",
    border: "border-t-primary",
    pill: "bg-primary/15 text-primary",
  },
  {
    id: "nodate",
    label: "Sem data",
    Icon: StickyNote,
    text: "text-amber-300",
    border: "border-t-amber-300",
    pill: "bg-amber-300/15 text-amber-300",
  },
  {
    id: "done",
    label: "Concluídas",
    Icon: CheckCircle2,
    text: "text-success",
    border: "border-t-success",
    pill: "bg-success/15 text-success",
  },
];

type NoteFilter = "all" | "client" | "nodate" | "done";
const NOTE_FILTERS: { id: NoteFilter; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "client", label: "Com cliente" },
  { id: "nodate", label: "Sem data" },
  { id: "done", label: "Concluídas" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function InternalNotesTab() {
  const { notes, isLoading, isError, save, remove, setDone } = useInternalNotes();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<NoteFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InternalNote | null>(null);
  const [toDelete, setToDelete] = useState<InternalNote | null>(null);

  const today = todayISO();
  const needNow = notes.filter((n) => ["overdue", "today"].includes(noteStatus(n, today))).length;

  const visible = useMemo(() => {
    const t = norm(q.trim());
    const digits = q.replace(/\D/g, "");
    return notes.filter((n) => {
      if (filter === "done" ? !n.done : n.done) return false;
      if (filter === "client" && !n.clientName) return false;
      if (filter === "nodate" && n.dueDate) return false;
      if (!t) return true;
      return (
        norm(n.body).includes(t) ||
        norm(n.clientName ?? "").includes(t) ||
        (digits.length > 0 && (n.clientPhone ?? "").includes(digits))
      );
    });
  }, [notes, q, filter]);

  const toggleDone = (n: InternalNote) =>
    setDone.mutate(
      { id: n.id, done: !n.done },
      {
        onSuccess: () => toast.success(n.done ? "Anotação reaberta" : "Anotação concluída"),
        onError: () => toast.error("Não foi possível salvar"),
      },
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 text-foreground sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] bg-warning/15 text-warning sm:h-14 sm:w-14">
            <StickyNote className="h-6 w-6 sm:h-7 sm:w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-tight sm:text-xl">
              {needNow} anotaç{needNow === 1 ? "ão pede" : "ões pedem"} atenção hoje
            </h2>
            <p className="text-sm text-muted-foreground">Lembretes internos da equipe. O cliente não vê nada disso.</p>
          </div>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="h-11 rounded-[10px] px-4 font-extrabold"
        >
          <Plus className="mr-1.5 h-4 w-4" /> Nova anotação
        </Button>
      </div>

      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar anotação ou cliente..."
            className="h-11 rounded-xl pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {NOTE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`h-9 rounded-full border px-3.5 text-[13px] font-bold transition ${
                filter === f.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isError ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Não foi possível carregar as anotações.
        </p>
      ) : isLoading ? (
        <p className="p-10 text-center text-sm text-muted-foreground">Carregando anotações…</p>
      ) : visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Nenhuma anotação encontrada.
        </p>
      ) : (
        NOTE_GROUPS.map((g) => {
          const list = visible
            .filter((n) => noteStatus(n, today) === g.id)
            .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
          if (list.length === 0) return null;
          return (
            <section key={g.id}>
              <h3 className={`mb-2.5 mt-5 flex items-center gap-2 px-0.5 text-sm font-bold ${g.text}`}>
                <g.Icon className="h-4 w-4" /> {g.label} ({list.length})
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((n) => (
                  <NoteCard
                    key={n.id}
                    note={n}
                    border={g.border}
                    pill={g.pill}
                    today={today}
                    onToggleDone={() => toggleDone(n)}
                    onEdit={() => {
                      setEditing(n);
                      setFormOpen(true);
                    }}
                    onDelete={() => setToDelete(n)}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}

      <NoteFormDialog
        open={formOpen}
        onOpenChange={(v) => {
          setFormOpen(v);
          if (!v) setEditing(null);
        }}
        initial={editing}
        saving={save.isPending}
        onSave={async (n) => {
          try {
            await save.mutateAsync(n);
          } catch {
            toast.error("Não foi possível salvar a anotação");
            return;
          }
          setFormOpen(false);
          setEditing(null);
          toast.success(editing ? "Anotação atualizada" : "Anotação criada");
        }}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir anotação?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!toDelete) return;
                remove.mutate(toDelete.id, {
                  onSuccess: () => toast.success("Anotação excluída"),
                  onError: () => toast.error("Não foi possível excluir"),
                });
                setToDelete(null);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NoteCard({
  note,
  border,
  pill,
  today,
  onToggleDone,
  onEdit,
  onDelete,
}: {
  note: InternalNote;
  border: string;
  pill: string;
  today: string;
  onToggleDone: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const href = note.clientPhone ? waLink(note.clientPhone) : null;
  const iconBtn =
    "tap grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border text-foreground transition hover:bg-secondary";
  return (
    <article
      className={`flex min-h-40 flex-col rounded-2xl border border-t-[3px] border-border bg-card p-3.5 ${border}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={`num rounded-lg px-2 py-1 text-[11px] font-bold ${pill}`}>
          {noteDueLabel(note.dueDate, today)}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Mais opções"
              className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl p-1">
            <DropdownMenuItem onClick={onEdit} className="cursor-pointer text-xs">
              <Pencil className="mr-2 h-3.5 w-3.5" /> Editar
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onDelete}
              className="cursor-pointer text-xs text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" /> Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p className="flex-1 whitespace-pre-wrap break-words text-sm font-semibold leading-relaxed text-foreground">
        {note.body}
      </p>
      <div className="mt-3 flex items-center gap-2 border-t border-border pt-2.5">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-xs font-semibold text-muted-foreground">
          {note.clientName ? (
            <>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-secondary text-[9px] font-bold text-foreground">
                {initialsOf(note.clientName)}
              </span>
              <span className="truncate">{note.clientName}</span>
            </>
          ) : (
            <>
              <StickyNote className="h-3.5 w-3.5 shrink-0" /> Lembrete geral
            </>
          )}
        </span>
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir conversa no WhatsApp"
            className="tap grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-success text-primary-foreground transition hover:opacity-90"
          >
            <MessageCircle className="h-4 w-4" />
          </a>
        )}
        <button
          type="button"
          onClick={onToggleDone}
          aria-label={note.done ? "Reabrir anotação" : "Marcar como concluída"}
          title={note.done ? "Reabrir" : "Concluir"}
          className={iconBtn}
        >
          {note.done ? <AlarmClock className="h-4 w-4" /> : <Check className="h-4 w-4" />}
        </button>
      </div>
    </article>
  );
}

function NoteFormDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: InternalNote | null;
  saving: boolean;
  onSave: (n: InternalNote) => void;
}) {
  const { data: clients = [] } = useClients();
  const [body, setBody] = useState("");
  const [client, setClient] = useState<{ id: string | null; name: string; phone: string } | null>(null);
  const [clientQ, setClientQ] = useState("");
  const [withDate, setWithDate] = useState(true);
  const [dueDate, setDueDate] = useState(todayISO());

  useEffect(() => {
    if (!open) return;
    setBody(initial?.body ?? "");
    setClient(
      initial?.clientName
        ? { id: initial.clientId ?? null, name: initial.clientName, phone: initial.clientPhone ?? "" }
        : null,
    );
    setClientQ("");
    setWithDate(initial ? !!initial.dueDate : true);
    setDueDate(initial?.dueDate ?? todayISO());
  }, [open, initial]);

  const handleSave = () => {
    if (!body.trim()) {
      toast.error("Escreva a anotação");
      return;
    }
    if (withDate && !dueDate) {
      toast.error("Informe a data ou escolha Sem data");
      return;
    }
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      body,
      clientId: client?.id ?? null,
      clientName: client?.name ?? null,
      clientPhone: client?.phone ? digitsOnly(client.phone) : null,
      dueDate: withDate ? dueDate : null,
      done: initial?.done ?? false,
      createdAt: initial?.createdAt ?? Date.now(),
    });
  };

  const segment = (active: boolean) =>
    `flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-bold transition ${
      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="admin-shell-content grid max-h-[92svh] max-w-lg grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden border border-border bg-background p-0 shadow-2xl">
        <DialogHeader className="border-b border-border bg-background p-5 pr-14 sm:p-6">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-300/15 text-amber-300">
              <StickyNote className="h-5 w-5" />
            </div>
            {initial ? "Editar anotação" : "Nova anotação"}
          </DialogTitle>
        </DialogHeader>

        <div className="min-h-0 space-y-5 overflow-y-auto p-5 scrollbar-none sm:p-6">
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-muted-foreground/80">O que você precisa lembrar?</Label>
            <Textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Ex.: avisar o cliente que a nova remessa chegou"
              className="min-h-[96px] resize-none rounded-lg border-border bg-muted/20 text-foreground focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-muted-foreground/80">
              Cliente <span className="font-medium text-muted-foreground">(opcional)</span>
            </Label>
            {client ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2">
                <span className="flex min-w-0 items-center gap-2.5">
                  <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-foreground">{client.name}</span>
                    {client.phone && (
                      <span className="num block text-xs text-muted-foreground">{maskPhone(client.phone)}</span>
                    )}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="Remover cliente"
                  onClick={() => setClient(null)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/40" />
                  <Input
                    value={clientQ}
                    onChange={(e) => setClientQ(e.target.value)}
                    placeholder="Buscar cliente por nome ou WhatsApp..."
                    className="h-10 rounded-lg border-border bg-muted/20 pl-9 text-foreground focus:border-primary"
                  />
                </div>
                {/* A lista fica no fluxo do formulário para não ser cortada pela rolagem do diálogo. */}
                {clientQ.trim().length > 0 && (
                  <div className="[&>div]:static">
                    <ClientSearchResults
                      clients={clients}
                      q={clientQ}
                      onPick={(c) => {
                        setClient({ id: c.id, name: c.name, phone: c.whatsapp });
                        setClientQ("");
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-bold text-muted-foreground/80">Quando lembrar?</Label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/20 p-1">
              <button
                type="button"
                aria-pressed={withDate}
                onClick={() => setWithDate(true)}
                className={segment(withDate)}
              >
                <CalendarDays className="h-4 w-4" /> Em uma data
              </button>
              <button
                type="button"
                aria-pressed={!withDate}
                onClick={() => setWithDate(false)}
                className={segment(!withDate)}
              >
                <StickyNote className="h-4 w-4" /> Sem data
              </button>
            </div>
            {withDate && (
              <Input
                type="date"
                aria-label="Data do lembrete"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 rounded-lg border-border bg-muted/20 text-foreground focus:border-primary [color-scheme:dark]"
              />
            )}
          </div>
        </div>

        <DialogFooter className="flex flex-row items-center justify-between gap-3 border-t border-border bg-background p-4 sm:space-x-0 sm:p-6">
          <Button
            variant="ghost"
            className="h-11 flex-1 rounded-xl border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            disabled={saving}
            onClick={handleSave}
            className="h-11 flex-[2] rounded-xl border-none bg-primary font-bold text-white hover:bg-primary/90"
          >
            {initial ? "Atualizar anotação" : "Salvar anotação"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
