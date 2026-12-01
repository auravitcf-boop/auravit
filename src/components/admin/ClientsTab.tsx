import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useMemo, useState } from "react";
import {
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Check,
  MapPin,
  Building,
  Mail,
  Phone,
  User,
  MoreHorizontal,
  MessageCircle,
  Contact,
  Users,
  ShoppingCart,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";

function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="border-b border-border/40 pb-4">
        <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted-foreground/60">{description}</p>}
      </div>
      <div className="space-y-5">{children}</div>
    </div>
  );
}

import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { brl, digitsOnly, maskPhone, waLink } from "@/utils/format";
import type { Client } from "@/types";
import { ClientHistoryDialog } from "./ClientHistoryDialog";
import { ClientEditDialog } from "./ClientEditDialog";
import { useClients, useClientMutations, useDuplicateIgnores, useOrders } from "@/hooks/useDb";
import { DuplicateClientsDialog, findDuplicateGroups } from "./DuplicateClientsDialog";
import { AlertTriangle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, Pencil as PencilIcon } from "lucide-react";

/** Situação do cliente a partir do último pedido (não cancelado). */
type Situation = { label: string; color: string };
const DAY = 86400000;
function clientSituation(last: number | undefined, monthStart: number): Situation {
  if (!last) return { label: "Nunca comprou", color: "#6f7780" };
  const age = Date.now() - last;
  if (last >= monthStart) return { label: "Comprou este mês", color: "#36d98b" };
  if (age < 30 * DAY) return { label: "Comprou há pouco", color: "#36d98b" };
  if (age < 90 * DAY) return { label: "Hora da recompra", color: "#f5b544" };
  return { label: "Sumido 90+ dias", color: "#ff6464" };
}

function SituationTag({ s }: { s: Situation }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold"
      style={{ color: s.color }}
    >
      <span className="h-[7px] w-[7px] shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
      {s.label}
    </span>
  );
}

const schema = z.object({
  name: z.string().trim().min(2, "Nome muito curto").max(80),
  whatsapp: z.string().refine((v) => digitsOnly(v).length >= 10, "WhatsApp inválido"),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  cpf: z.string().optional().or(z.literal("")),
  cep: z.string().optional().or(z.literal("")),
  street: z.string().optional().or(z.literal("")),
  number: z.string().optional().or(z.literal("")),
  complement: z.string().optional().or(z.literal("")),
  reference: z.string().optional().or(z.literal("")),
  neighborhood: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  state: z.string().optional().or(z.literal("")),
});

export function ClientsTab() {
  const qc = useQueryClient();
  const { data: clients = [] } = useClients();
  const { upsert, remove } = useClientMutations();
  const { data: ignoredDups = [] } = useDuplicateIgnores();
  const dupGroups = useMemo(() => findDuplicateGroups(clients, ignoredDups), [clients, ignoredDups]);
  const [dupOpen, setDupOpen] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [toDelete, setToDelete] = useState<Client | null>(null);
  const [historyOf, setHistoryOf] = useState<Client | null>(null);
  const [form, setForm] = useState({
    name: "",
    whatsapp: "",
    email: "",
    cpf: "",
    cep: "",
    street: "",
    number: "",
    complement: "",
    reference: "",
    neighborhood: "",
    city: "",
    state: "",
  });

  const filtered = useMemo(() => {
    if (!q.trim()) return clients;
    const term = q.trim().toLowerCase();
    const termDigits = digitsOnly(term);
    return clients.filter((c) => {
      const hay = `${c.name} ${c.whatsapp} ${(c as any).city || ""}`.toLowerCase();
      const phoneDigits = digitsOnly(c.whatsapp || "");
      return hay.includes(term) || (termDigits.length > 0 && phoneDigits.includes(termDigits));
    });
  }, [clients, q]);

  const { data: orders = [] } = useOrders();
  const [filter, setFilter] = useState<"all" | "with" | "without" | "inactive">("all");
  type SortKey = "default" | "name" | "count" | "total" | "last";
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "default", dir: -1 });
  const stats = useMemo(() => {
    const byPhone = new Map(clients.map((c) => [digitsOnly(c.whatsapp || "").slice(-9), c.id]));
    const m = new Map<string, { count: number; total: number; last: number }>();
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      const id = o.clientId ?? byPhone.get(digitsOnly(o.clientPhone || "").slice(-9));
      if (!id) continue;
      const s = m.get(id) ?? { count: 0, total: 0, last: 0 };
      s.count++;
      s.total += o.total;
      s.last = Math.max(s.last, o.createdAt);
      m.set(id, s);
    }
    return m;
  }, [orders, clients]);
  const kpis = useMemo(() => {
    const now = new Date();
    const ms = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const cutoff = Date.now() - 90 * 86400000;
    let withCount = 0,
      boughtMonth = 0,
      inactive = 0;
    for (const c of clients) {
      const s = stats.get(c.id);
      if (s) {
        withCount++;
        if (s.last >= ms) boughtMonth++;
        if (s.last < cutoff) inactive++;
      }
    }
    const newMonth = clients.filter((c) => (c as any).createdAt >= ms).length;
    return { withCount, boughtMonth, inactive, newMonth };
  }, [clients, stats]);
  const cutoff90 = Date.now() - 90 * 86400000;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const shown = useMemo(() => {
    const list = filtered.filter((c) => {
      const s = stats.get(c.id);
      if (filter === "with") return !!s;
      if (filter === "without") return !s;
      if (filter === "inactive") return !!s && s.last < cutoff90;
      return true;
    });
    if (sort.key === "default") return list;
    const val = (c: Client) => {
      const s = stats.get(c.id);
      if (sort.key === "name") return (c.name || "").toLowerCase();
      if (sort.key === "count") return s?.count ?? 0;
      if (sort.key === "total") return s?.total ?? 0;
      return s?.last ?? 0;
    };
    return [...list].sort((a, b) => {
      const x = val(a),
        y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [filtered, stats, filter, sort, cutoff90]);
  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "name" ? 1 : -1 }));

  const openNew = () => {
    setEditing(null);
    setForm({
      name: "",
      whatsapp: "",
      email: "",
      cpf: "",
      cep: "",
      street: "",
      number: "",
      complement: "",
      reference: "",
      neighborhood: "",
      city: "",
      state: "",
    });
    setOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setForm({
      name: c.name || "",
      whatsapp: c.whatsapp || "",
      email: (c as any).email || "",
      cpf: (c as any).cpf || "",
      cep: (c as any).cep || "",
      street: (c as any).street || "",
      number: (c as any).number || "",
      complement: (c as any).complement || "",
      reference: (c as any).reference || "",
      neighborhood: (c as any).neighborhood || "",
      city: (c as any).city || "",
      state: (c as any).state || "",
    });
    setOpen(true);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Cliente excluído");
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <DuplicateClientsDialog open={dupOpen} onClose={() => setDupOpen(false)} groups={dupGroups} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome, WhatsApp ou cidade..."
            className="h-[38px] rounded-[10px] border-border bg-card pl-10 text-sm text-foreground placeholder:text-muted-foreground/50"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "Todos", clients.length],
              ["with", "Compraram", kpis.withCount],
              ["without", "Nunca compraram", clients.length - kpis.withCount],
              ["inactive", "Sumidos 90+ dias", kpis.inactive],
            ] as const
          ).map(([id, label, n]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={cn(
                "h-[34px] rounded-lg border px-3 text-[13px] font-semibold transition",
                filter === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {label} <span className="num ml-1 opacity-70">{n}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 lg:ml-auto">
          {dupGroups.length > 0 && (
            <button
              onClick={() => setDupOpen(true)}
              title="Clientes duplicados"
              aria-label="Ver clientes duplicados"
              className="relative flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-amber-500/40 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20"
            >
              <AlertTriangle className="h-5 w-5" />
              <span className="absolute -right-1.5 -top-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-black">
                {dupGroups.length}
              </span>
            </button>
          )}
          <Button onClick={openNew} className="h-[38px] rounded-[10px] px-4 font-bold">
            <Plus className="mr-2 h-4 w-4" /> Novo cliente
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground sm:p-12">
          {clients.length === 0 ? "Nenhum cliente cadastrado ainda." : "Nenhum cliente corresponde à busca."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold text-muted-foreground">
                {(
                  [
                    ["name", "Cliente", "pl-3 sm:pl-4"],
                    ["city", "Cidade", "hidden xl:table-cell"],
                    ["count", "Pedidos", "hidden text-right sm:table-cell"],
                    ["total", "Gasto", "hidden text-right sm:table-cell"],
                    ["last", "Último pedido", "hidden md:table-cell whitespace-nowrap"],
                  ] as const
                ).map(([key, label, cls]) => (
                  <th key={key} className={cn("px-4 py-3", cls)}>
                    {key === "city" ? (
                      label
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleSort(key)}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        {label}
                        {sort.key === key && <span aria-hidden>{sort.dir === 1 ? "▲" : "▼"}</span>}
                      </button>
                    )}
                  </th>
                ))}
                <th className="hidden px-4 py-3 lg:table-cell">Situação</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => {
                const st = stats.get(c.id) ?? { count: 0, total: 0, last: 0 };
                const city = (c as any).city
                  ? `${(c as any).city}${(c as any).state ? ` - ${(c as any).state}` : ""}`
                  : "—";
                const initials = (c.name || "?")
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? "")
                  .join("");
                const wa = waLink(c.whatsapp);
                const sit = clientSituation(st.last || undefined, monthStart);
                return (
                  <tr
                    key={c.id}
                    onClick={() => setHistoryOf(c)}
                    className="cursor-pointer border-b border-border/50 transition last:border-b-0 hover:bg-secondary/40"
                  >
                    <td className="py-2.5 pl-3 pr-2 sm:px-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1d2a38] text-xs font-extrabold text-[#9cc9f5]">
                          {initials}
                        </span>
                        <div className="min-w-0 max-w-[180px] sm:max-w-[220px] xl:max-w-[260px]">
                          <p className="truncate font-semibold text-foreground">{c.name}</p>
                          <p className="num truncate text-xs text-muted-foreground">
                            {maskPhone(c.whatsapp || "") || "—"}
                            {city !== "—" && <span className="xl:hidden"> · {(c as any).city}</span>}
                          </p>
                          <p className="mt-0.5 flex items-center gap-2 lg:hidden">
                            <SituationTag s={sit} />
                            {st.count > 0 && (
                              <span className="num text-xs font-semibold text-muted-foreground sm:hidden">
                                {brl(st.total)}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-2.5 text-muted-foreground xl:table-cell">
                      <span className="block max-w-[170px] truncate">{city}</span>
                    </td>
                    <td className="num hidden px-4 py-2.5 text-right text-foreground sm:table-cell">{st.count}</td>
                    <td className="num hidden whitespace-nowrap px-4 py-2.5 text-right font-semibold text-foreground sm:table-cell">
                      {brl(st.total)}
                    </td>
                    <td
                      className={cn(
                        "num hidden whitespace-nowrap px-4 py-2.5 md:table-cell",
                        st.last ? "text-muted-foreground" : "text-muted-foreground/50",
                      )}
                    >
                      {st.last ? new Date(st.last).toLocaleDateString("pt-BR") : "Nunca"}
                    </td>
                    <td className="hidden px-4 py-2.5 lg:table-cell">
                      <SituationTag s={sit} />
                    </td>
                    <td className="px-2 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="WhatsApp"
                            title="WhatsApp"
                            className="grid h-8 w-8 place-items-center rounded-[10px] bg-success/15 text-success transition hover:bg-success/25"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label="Mais ações"
                              className="grid h-8 w-8 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56 rounded-[10px] border-border bg-card p-1.5">
                            <DropdownMenuItem onClick={() => setHistoryOf(c)} className="gap-2.5 py-2 font-semibold">
                              <User className="h-4 w-4" /> Ver perfil
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEdit(c)} className="gap-2.5 py-2 font-semibold">
                              <Pencil className="h-4 w-4" /> Editar cliente
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={!c.googleContactId}
                              onClick={() =>
                                c.googleContactId &&
                                window.open(
                                  `https://contacts.google.com/person/${encodeURIComponent(c.googleContactId.replace(/^people\//, ""))}`,
                                  "_blank",
                                  "noopener,noreferrer",
                                )
                              }
                              className="gap-2.5 py-2 font-semibold"
                            >
                              <Contact className="h-4 w-4" />
                              {c.googleContactId ? "Abrir no Google Contatos" : "Google Contatos: sincronizando"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setToDelete(c)}
                              className="gap-2.5 py-2 font-semibold text-destructive focus:bg-destructive/10 focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" /> Excluir cliente
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ClientEditDialog open={open} onOpenChange={setOpen} client={editing} />

      <ClientHistoryDialog
        client={historyOf}
        onClose={() => setHistoryOf(null)}
        onEdit={(c) => {
          setHistoryOf(null);
          openEdit(c);
        }}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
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

function ClientKpi({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: typeof Users;
  tone: string;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
      <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-primary-foreground", tone)}>
        <Icon className="h-6 w-6" />
      </span>
      <div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="num text-3xl font-bold leading-tight text-foreground">{value}</div>
      </div>
    </div>
  );
}
