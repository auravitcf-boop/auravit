import { useMemo } from "react";
import { AlarmClock, CheckCircle2, MessageCircle } from "lucide-react";
import { toast } from "sonner";

import { storage } from "@/services/storage";
import { useLocalValue } from "@/hooks/useLocalState";
import { brl, digitsOnly, formatDate } from "@/utils/format";
import {
  daysUntil,
  followUpStatus,
  itemDurationDays,
  orderFollowUpAt,
} from "@/utils/followup";

export function FollowUpsTab() {
  const orders = useLocalValue("auravit:orders", storage.getOrders);

  const rows = useMemo(() => {
    return orders
      .map((o) => ({ o, status: followUpStatus(o), at: orderFollowUpAt(o) }))
      .filter((r) => r.status && r.at != null)
      .sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  }, [orders]);

  const buckets = {
    due: rows.filter((r) => r.status === "due"),
    overdue: rows.filter((r) => r.status === "overdue"),
    upcoming: rows.filter((r) => r.status === "upcoming"),
    done: rows.filter((r) => r.status === "done"),
  };

  const markDone = (id: string) => {
    storage.setOrders(
      storage.getOrders().map((o) =>
        o.id === id ? { ...o, followUpDone: true } : o,
      ),
    );
    toast.success("Follow-up concluído");
  };

  const reopen = (id: string) => {
    storage.setOrders(
      storage.getOrders().map((o) =>
        o.id === id ? { ...o, followUpDone: false } : o,
      ),
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        <MiniStat label="Atrasados" value={buckets.overdue.length} tone="danger" />
        <MiniStat label="Para hoje" value={buckets.due.length} tone="warn" />
        <MiniStat label="Próximos" value={buckets.upcoming.length} tone="brand" />
        <MiniStat label="Concluídos" value={buckets.done.length} tone="leaf" />
      </div>

      <Section title="Precisam de contato agora" items={[...buckets.overdue, ...buckets.due]} onDone={markDone} onReopen={reopen} emptyLabel="Nenhum follow-up pendente 🎉" />
      <Section title="Próximos follow-ups" items={buckets.upcoming} onDone={markDone} onReopen={reopen} emptyLabel="Nada agendado por enquanto." />
      <Section title="Concluídos" items={buckets.done} onDone={markDone} onReopen={reopen} emptyLabel="—" muted />
    </div>
  );
}

type Row = { o: ReturnType<typeof storage.getOrders>[number]; status: string | null; at: number | null };

function Section({
  title, items, onDone, onReopen, emptyLabel, muted,
}: {
  title: string;
  items: Row[];
  onDone: (id: string) => void;
  onReopen: (id: string) => void;
  emptyLabel: string;
  muted?: boolean;
}) {
  return (
    <div className="space-y-3">
      <h3 className="font-display text-lg">{title}</h3>
      {items.length === 0 ? (
        <div className="glass rounded-2xl p-8 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map(({ o, status, at }) => {
            const maxDur = Math.max(...o.items.map(itemDurationDays));
            const endsAt = o.createdAt + maxDur * 24 * 3600 * 1000;
            const d = at ? daysUntil(at) : 0;
            const wa = digitsOnly(o.clientPhone);
            const label =
              status === "overdue" ? "Atrasado" :
              status === "due" ? "Hoje" :
              status === "done" ? "Concluído" :
              d === 1 ? "Amanhã" : `Em ${d} dias`;
            const tone =
              status === "overdue" ? "bg-red-100 text-red-700" :
              status === "due" ? "bg-amber-100 text-amber-700" :
              status === "done" ? "bg-leaf-soft text-leaf" :
              "bg-secondary text-primary";

            const waMsg = encodeURIComponent(
              `Olá ${o.clientName.split(" ")[0]}, aqui é da Auravit! Seu tratamento (${o.items.map((it) => it.name).join(", ")}) está próximo do fim. Podemos preparar sua próxima remessa?`,
            );

            return (
              <li key={o.id} className={`glass rounded-2xl p-4 ${muted ? "opacity-70" : ""}`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${tone}`}>
                        <AlarmClock className="h-3 w-3" /> {label}
                      </span>
                      <span className="truncate font-medium">{o.clientName}</span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Pedido {formatDate(o.createdAt)} · fim previsto {formatDate(endsAt)} · {brl(o.total)}
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-1 text-[11px] text-muted-foreground">
                      {o.items.map((it) => (
                        <li key={it.productId} className="rounded-full bg-secondary/60 px-2 py-0.5">
                          {it.quantity}× {it.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={`https://wa.me/${wa}?text=${waMsg}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full gradient-brand px-3 py-1.5 text-xs font-medium text-primary-foreground shadow"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                    {status === "done" ? (
                      <button
                        onClick={() => onReopen(o.id)}
                        className="rounded-full glass px-3 py-1.5 text-xs font-medium hover:bg-white"
                      >
                        Reabrir
                      </button>
                    ) : (
                      <button
                        onClick={() => onDone(o.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-leaf-soft px-3 py-1.5 text-xs font-medium text-leaf"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function MiniStat({
  label, value, tone,
}: { label: string; value: number; tone: "danger" | "warn" | "brand" | "leaf" }) {
  const cls = {
    danger: "text-red-700",
    warn: "text-amber-700",
    brand: "text-primary",
    leaf: "text-leaf",
  }[tone];
  return (
    <div className="glass rounded-2xl p-4">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-1 font-mono text-2xl font-semibold ${cls}`}>{value}</div>
    </div>
  );
}
