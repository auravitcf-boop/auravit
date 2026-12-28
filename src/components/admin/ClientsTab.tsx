import { useMemo, useState } from "react";
import { KeyRound, Pencil, Plus, Search, Trash2, User, MoreHorizontal, MessageCircle, Contact, ShoppingCart } from "lucide-react";
import { cn } from "@/lib/utils";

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
import { ResetCodeDialog } from "./ResetCodeDialog";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "@tanstack/react-router";

/** Situação do cliente a partir do último pedido (não cancelado). Usada nos Follow-ups. */
export type Situation = { label: string; color: string };
const DAY = 86400000;
export const SITUATIONS: Situation[] = [
  { label: "Comprou este mês", color: "#4ade9c" },
  { label: "Comprou há pouco", color: "#4fd8c6" },
  { label: "Hora da recompra", color: "#f7bd5a" },
  { label: "Sumido 90+ dias", color: "#ff8585" },
  { label: "Nunca comprou", color: "#a3adb8" },
];
export function clientSituation(last: number | undefined, monthStart: number): Situation {
  if (!last) return SITUATIONS[4];
  const age = Date.now() - last;
  if (last >= monthStart) return SITUATIONS[0];
  if (age < 30 * DAY) return SITUATIONS[1];
  if (age < 90 * DAY) return SITUATIONS[2];
  return SITUATIONS[3];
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
  const navigate = useNavigate();
  const newOrder = (c: Client) => void navigate({ to: "/admin/pedidos", search: { novo: c.id } as never });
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
  const [resetOf, setResetOf] = useState<Client | null>(null);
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
  type SortKey = "last" | "name" | "total";
  const [sort, setSort] = useState<SortKey>("last");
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
  const shown = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        if (sort === "name") return (a.name || "").localeCompare(b.name || "", "pt-BR");
        const x = stats.get(a.id);
        const y = stats.get(b.id);
        return sort === "total" ? (y?.total ?? 0) - (x?.total ?? 0) : (y?.last ?? 0) - (x?.last ?? 0);
      }),
    [filtered, stats, sort],
  );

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
    <div className="space-y-4">
      <DuplicateClientsDialog open={dupOpen} onClose={() => setDupOpen(false)} groups={dupGroups} />
      <div className="flex items-center gap-2.5">
        <h1 className="min-w-0 truncate font-display text-2xl font-extrabold tracking-tight text-foreground">
          Clientes
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {dupGroups.length > 0 && (
            <button
              onClick={() => setDupOpen(true)}
              title="Clientes duplicados"
              aria-label="Ver clientes duplicados"
              className="relative flex h-11 w-11 items-center justify-center rounded-[10px] bg-warning/15 text-warning hover:bg-warning/25"
            >
              <AlertTriangle className="h-5 w-5" />
              <span className="num absolute -right-1.5 -top-1.5 rounded-full bg-warning px-1.5 text-[10px] font-extrabold text-black">
                {dupGroups.length}
              </span>
            </button>
          )}
          <Button onClick={openNew} className="h-11 rounded-[10px] px-4 font-extrabold">
            <Plus className="mr-1.5 h-4 w-4" /> Novo cliente
          </Button>
        </div>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por nome, WhatsApp ou cidade"
          className="h-[46px] rounded-full border-border bg-card pl-11 pr-4 text-sm text-foreground shadow-none"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="num text-sm text-muted-foreground">
          {shown.length} {shown.length === 1 ? "cliente" : "clientes"}
        </p>
        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger
            aria-label="Ordenar clientes"
            className="tap h-10 w-auto gap-2 rounded-[10px] border-border bg-card px-3 text-[13px] font-bold text-foreground"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="last">Último pedido</SelectItem>
            <SelectItem value="name">Nome</SelectItem>
            <SelectItem value="total">Maior total</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground sm:p-12">
          {clients.length === 0 ? "Nenhum cliente cadastrado ainda." : "Nenhum cliente corresponde à busca."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(0,1fr)_170px_120px_80px_120px_124px] gap-4 border-b border-border px-4 py-3 text-xs font-bold text-muted-foreground lg:grid">
            <span>Cliente</span>
            <span>Cidade</span>
            <span>Último pedido</span>
            <span className="text-right">Pedidos</span>
            <span className="text-right">Total</span>
            <span />
          </div>
          {shown.map((c) => {
            const st = stats.get(c.id) ?? { count: 0, total: 0, last: 0 };
            const city = (c as any).city ? `${(c as any).city}${(c as any).state ? ` - ${(c as any).state}` : ""}` : "";
            const initials = (c.name || "?")
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? "")
              .join("");
            const wa = waLink(c.whatsapp);
            const lastText = st.last ? new Date(st.last).toLocaleDateString("pt-BR") : "Nunca";
            const iconBtn =
              "tap grid h-9 w-9 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground";
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                aria-label={`Abrir ${c.name}`}
                onClick={() => setHistoryOf(c)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setHistoryOf(c);
                  }
                }}
                className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-[#222931] px-4 py-3 transition first:border-t-0 hover:bg-white/[0.025] lg:grid-cols-[minmax(0,1fr)_170px_120px_80px_120px_124px] lg:gap-4 lg:[&:nth-child(2)]:border-t-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-[#15304a] text-sm font-extrabold text-[#6db5f7]">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-foreground">{c.name}</p>
                    <p className="num truncate text-[13px] text-muted-foreground">
                      {maskPhone(c.whatsapp || "") || "—"}
                      {city && <span className="lg:hidden"> · {(c as any).city}</span>}
                    </p>
                    <p className="num truncate text-[13px] text-muted-foreground lg:hidden">
                      {st.count > 0
                        ? `${brl(st.total)} · ${st.count} ${st.count === 1 ? "pedido" : "pedidos"} · ${lastText}`
                        : "Sem pedidos"}
                    </p>
                  </div>
                </div>
                <span className="hidden truncate text-sm text-muted-foreground lg:block">{city || "—"}</span>
                <span className="num hidden text-sm text-muted-foreground lg:block">{lastText}</span>
                <span className="num hidden text-right text-sm text-foreground lg:block">{st.count}</span>
                <span className="num hidden text-right text-sm font-bold text-foreground lg:block">
                  {brl(st.total)}
                </span>
                <div className="-mr-2 flex items-center justify-end lg:mr-0" onClick={(e) => e.stopPropagation()}>
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="WhatsApp"
                      title="WhatsApp"
                      className={cn(iconBtn, "text-success hover:bg-success/15 hover:text-success")}
                    >
                      <MessageCircle className="h-[18px] w-[18px]" />
                    </a>
                  )}
                  <button
                    type="button"
                    aria-label="Novo pedido"
                    title="Novo pedido"
                    onClick={() => newOrder(c)}
                    className={cn(iconBtn, "hidden sm:grid")}
                  >
                    <ShoppingCart className="h-[18px] w-[18px]" />
                  </button>
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <button type="button" aria-label="Mais ações" className={iconBtn}>
                        <MoreHorizontal className="h-[18px] w-[18px]" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56 rounded-[10px] border-border bg-popover p-1.5">
                      <DropdownMenuItem onClick={() => setHistoryOf(c)} className="gap-2.5 py-2 font-semibold">
                        <User className="h-4 w-4" /> Ver perfil
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => newOrder(c)} className="gap-2.5 py-2 font-semibold">
                        <ShoppingCart className="h-4 w-4" /> Novo pedido
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => openEdit(c)} className="gap-2.5 py-2 font-semibold">
                        <Pencil className="h-4 w-4" /> Editar cliente
                      </DropdownMenuItem>
                      {c.userId && (
                        <DropdownMenuItem onClick={() => setResetOf(c)} className="gap-2.5 py-2 font-semibold">
                          <KeyRound className="h-4 w-4" /> Gerar código de acesso
                        </DropdownMenuItem>
                      )}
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
              </div>
            );
          })}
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
        onResetCode={(c) => {
          setHistoryOf(null);
          setResetOf(c);
        }}
      />
      <ResetCodeDialog client={resetOf} onClose={() => setResetOf(null)} />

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
